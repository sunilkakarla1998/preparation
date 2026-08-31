// =============================================================
// lambda.js — AWS Lambda: Production Use Cases
// =============================================================
// Covers invoking and managing Lambda functions from application
// code using the Lambda SDK client (not writing Lambda handlers).
//
//   1.  Synchronous invoke     — call a function and wait for result (RequestResponse)
//   2.  Asynchronous invoke    — fire-and-forget (Event type)
//   3.  Dry run invoke         — validate payload without executing (DryRun)
//   4.  Invoke with qualifier  — target a specific version or alias
//   5.  List functions         — list deployed functions in the account
//   6.  Get function config    — read memory, timeout, env vars of a function
//   7.  Update function config — change memory/timeout without redeploying code
//   8.  Update environment     — add/change env vars on a live function
//   9.  Publish a version      — snapshot current $LATEST code as an immutable version
//   10. Manage aliases         — point an alias (prod/staging) to a version
//   11. Weighted alias (canary) — route 10% traffic to new version, 90% to old
//   12. Get concurrency config — read reserved + provisioned concurrency
//   13. Put reserved concurrency — cap max parallel executions
//   14. List event source mappings — see which SQS/DynamoDB/Kinesis triggers exist
//
// Run:
//   node lambda.js
//
// Prerequisites:
//   npm install @aws-sdk/client-lambda dotenv
// =============================================================

const {
    LambdaClient,
    InvokeCommand,
    ListFunctionsCommand,
    GetFunctionConfigurationCommand,
    UpdateFunctionConfigurationCommand,
    PublishVersionCommand,
    CreateAliasCommand,
    UpdateAliasCommand,
    GetAliasCommand,
    PutFunctionConcurrencyCommand,
    GetFunctionConcurrencyCommand,
    ListEventSourceMappingsCommand,
} = require("@aws-sdk/client-lambda");

require("dotenv").config();

// -------------------------------------------------------------
// CLIENT SETUP
// -------------------------------------------------------------
const lambdaClient = new LambdaClient({
    region: "ap-south-1",
    credentials: {
        accessKeyId: process.env.ACCESS_KEY_ID,
        secretAccessKey: process.env.SECRET_ACCESS_KEY,
    },
});

const FUNCTION_NAME = process.env.LAMBDA_FUNCTION_NAME || "orders-processor";


// =============================================================
// 1. SYNCHRONOUS INVOKE — call a function and wait for its result
// =============================================================
// Use case: service-to-service call where you need the response
// immediately — e.g. an auth service validates a JWT and returns
// the decoded claims before the request continues.
// Timeout: the SDK call waits up to the function's configured
// timeout (max 15 minutes). Set a client-side timeout if you
// can't afford to wait that long.
// -------------------------------------------------------------
async function invokeSync(payload) {
    const command = new InvokeCommand({
        FunctionName: FUNCTION_NAME,

        // InvocationType:
        //   RequestResponse — synchronous (default), waits for response
        //   Event           — asynchronous, returns 202 immediately
        //   DryRun          — validates params + permissions only, no execution
        InvocationType: "RequestResponse",

        // Payload must be a Uint8Array (Buffer.from converts a JSON string)
        Payload: Buffer.from(JSON.stringify(payload)),

        // LogType: "Tail" returns the last 4 KB of execution logs in the response.
        // Useful for debugging. Use "None" in production to save bandwidth.
        LogType: "Tail",

        // Qualifier: invoke a specific version or alias (see #4)
        // Qualifier: "prod",
    });

    const response = await lambdaClient.send(command);

    // FunctionError is set (but HTTP status is still 200) when the function
    // throws an unhandled error. Always check this before parsing Payload.
    if (response.FunctionError) {
        const errorBody = JSON.parse(Buffer.from(response.Payload).toString());
        console.error("Function error:", errorBody.errorMessage);
        throw new Error(errorBody.errorMessage);
    }

    const result = JSON.parse(Buffer.from(response.Payload).toString());

    // Decode and print tail logs (last 4 KB of CloudWatch output)
    if (response.LogResult) {
        const logs = Buffer.from(response.LogResult, "base64").toString();
        console.log("Function logs:\n", logs);
    }

    console.log("Sync invoke result:", result);
    return result;
}


// =============================================================
// 2. ASYNCHRONOUS INVOKE — fire and forget
// =============================================================
// Use case: after an order is placed, trigger an email/SMS
// notification function without blocking the API response.
// Lambda queues the event internally and retries up to twice
// on failure. Set a DLQ on the function for failed async events.
// -------------------------------------------------------------
async function invokeAsync(payload) {
    const command = new InvokeCommand({
        FunctionName: FUNCTION_NAME,
        InvocationType: "Event",          // fire-and-forget
        Payload: Buffer.from(JSON.stringify(payload)),

        // ClientContext: base64-encoded JSON passed to the function as
        // context.clientContext. Useful for passing trace IDs or caller info.
        // ClientContext: Buffer.from(JSON.stringify({ traceId: "abc-123" })).toString("base64"),
    });

    const response = await lambdaClient.send(command);

    // StatusCode 202 = Lambda accepted the event for async processing
    console.log("Async invoke accepted. StatusCode:", response.StatusCode);
}


// =============================================================
// 3. INVOKE WITH QUALIFIER — target a version or alias
// =============================================================
// Use case: in a canary deployment, the API explicitly invokes
// the "prod" alias, which routes traffic between v5 (90%) and
// v6 (10%) — the caller doesn't need to know version numbers.
// -------------------------------------------------------------
async function invokeAlias(aliasName, payload) {
    const command = new InvokeCommand({
        FunctionName: FUNCTION_NAME,
        Qualifier: aliasName,             // e.g. "prod", "staging", "2" (version number)
        InvocationType: "RequestResponse",
        Payload: Buffer.from(JSON.stringify(payload)),
    });

    const response = await lambdaClient.send(command);
    const result = JSON.parse(Buffer.from(response.Payload).toString());
    console.log(`Alias '${aliasName}' invoke result:`, result);
    return result;
}


// =============================================================
// 4. LIST FUNCTIONS — see all deployed functions
// =============================================================
// Use case: a deployment script verifies a function exists before
// updating it, or an ops tool builds an inventory of all Lambdas.
// -------------------------------------------------------------
async function listFunctions() {
    let functions = [];
    let marker;

    do {
        const command = new ListFunctionsCommand({
            // FunctionVersion: "ALL" returns all versions.
            // Default (omit) returns $LATEST only.
            FunctionVersion: "ALL",
            MaxItems: 50,
            Marker: marker,
        });

        const response = await lambdaClient.send(command);
        functions = functions.concat(response.Functions);
        marker = response.NextMarker;
    } while (marker);

    for (const fn of functions) {
        console.log(`${fn.FunctionName} | Runtime: ${fn.Runtime} | Memory: ${fn.MemorySize}MB | Timeout: ${fn.Timeout}s`);
    }

    return functions;
}


// =============================================================
// 5. GET FUNCTION CONFIGURATION — inspect a function's settings
// =============================================================
// Use case: a health-check script reads the current timeout and
// memory of a function to verify it matches the expected config.
// -------------------------------------------------------------
async function getFunctionConfig(functionName = FUNCTION_NAME) {
    const command = new GetFunctionConfigurationCommand({
        FunctionName: functionName,
        // Qualifier: "$LATEST",   // or a version number or alias
    });

    const config = await lambdaClient.send(command);

    console.log("Function config:");
    console.log("  Runtime    :", config.Runtime);
    console.log("  Memory     :", config.MemorySize, "MB");
    console.log("  Timeout    :", config.Timeout, "s");
    console.log("  Handler    :", config.Handler);
    console.log("  Last modified:", config.LastModified);
    console.log("  State      :", config.State);   // Active | Inactive | Pending | Failed
    console.log("  Env vars   :", Object.keys(config.Environment?.Variables || {}));

    return config;
}


// =============================================================
// 6. UPDATE FUNCTION CONFIGURATION — change settings live
// =============================================================
// Use case: during a traffic spike you increase memory from
// 512 MB to 1024 MB without redeploying code. Lambda applies
// the change to new invocations within seconds.
// Memory and timeout are the two most common live adjustments.
// -------------------------------------------------------------
async function updateFunctionConfig(functionName = FUNCTION_NAME, updates) {
    const command = new UpdateFunctionConfigurationCommand({
        FunctionName: functionName,
        MemorySize: updates.memoryMB,     // 128–10240 MB
        Timeout: updates.timeoutSeconds,  // 1–900 seconds
        // Update env vars (merges — see updateEnvVars below for safer approach)
        // Environment: { Variables: { LOG_LEVEL: "DEBUG" } },
    });

    const response = await lambdaClient.send(command);
    console.log(`Config updated: ${response.MemorySize}MB, ${response.Timeout}s timeout`);
    return response;
}


// =============================================================
// 7. UPDATE ENVIRONMENT VARIABLES — safely add/change env vars
// =============================================================
// Use case: rotate a feature flag value or update a config URL
// across environments without touching code or redeploying.
// IMPORTANT: UpdateFunctionConfiguration replaces the ENTIRE
// Environment.Variables map — always read current values first
// and merge, otherwise you'll delete all existing variables.
// -------------------------------------------------------------
async function updateEnvVars(functionName = FUNCTION_NAME, newVars) {
    // Step 1: read current env vars
    const currentConfig = await getFunctionConfig(functionName);
    const currentVars = currentConfig.Environment?.Variables || {};

    // Step 2: merge — new values override, existing ones are preserved
    const mergedVars = { ...currentVars, ...newVars };

    // Step 3: write the full merged set back
    const command = new UpdateFunctionConfigurationCommand({
        FunctionName: functionName,
        Environment: { Variables: mergedVars },
    });

    await lambdaClient.send(command);
    console.log("Env vars updated:", Object.keys(newVars).join(", "));
}


// =============================================================
// 8. PUBLISH VERSION — snapshot $LATEST as an immutable version
// =============================================================
// Use case: after deploying and testing new code on $LATEST,
// publish it as v5 so aliases can safely point to it.
// Versions are immutable — you can always roll back to v4.
// -------------------------------------------------------------
async function publishVersion(functionName = FUNCTION_NAME, description = "") {
    const command = new PublishVersionCommand({
        FunctionName: functionName,
        Description: description || `Deployed at ${new Date().toISOString()}`,
        // CodeSha256: optionally pin to a specific code hash to prevent
        // publishing if $LATEST changed between your test and publish call.
        // CodeSha256: "abc123...",
    });

    const response = await lambdaClient.send(command);
    console.log("Published version:", response.Version);   // "5", "6", etc.
    return response.Version;
}


// =============================================================
// 9. CREATE / UPDATE ALIAS — named pointer to a version
// =============================================================
// Use case: point the "prod" alias at v5 after QA approval.
// Your callers always invoke the "prod" alias — version numbers
// are an internal deployment detail they never need to know.
// -------------------------------------------------------------
async function createOrUpdateAlias(functionName = FUNCTION_NAME, aliasName, version, weightedVersion = null, weightPercent = null) {
    // Check if alias already exists
    let aliasExists = false;
    try {
        await lambdaClient.send(new GetAliasCommand({ FunctionName: functionName, Name: aliasName }));
        aliasExists = true;
    } catch (err) {
        if (err.name !== "ResourceNotFoundException") throw err;
    }

    const aliasConfig = {
        FunctionName: functionName,
        Name: aliasName,
        FunctionVersion: version,
        Description: `Points to version ${version}`,
    };

    // Weighted routing for canary deployments (see #11)
    if (weightedVersion && weightPercent !== null) {
        aliasConfig.RoutingConfig = {
            AdditionalVersionWeights: {
                [weightedVersion]: weightPercent,  // e.g. { "6": 0.1 } = 10% to v6
            },
        };
    }

    const CommandClass = aliasExists ? UpdateAliasCommand : CreateAliasCommand;
    const response = await lambdaClient.send(new CommandClass(aliasConfig));
    console.log(`Alias '${aliasName}' → version ${response.FunctionVersion}`);
    return response;
}


// =============================================================
// 10. CANARY / WEIGHTED ALIAS — route % of traffic to new version
// =============================================================
// Use case: v6 is deployed. Route 10% of "prod" traffic to v6
// and monitor errors. If healthy, shift to 100%. If problems,
// update the alias back to 100% on v5 instantly.
// -------------------------------------------------------------
async function deployCanary(functionName, stableVersion, canaryVersion, canaryPercent = 0.1) {
    // The main FunctionVersion is the stable one (gets remaining %)
    // AdditionalVersionWeights contains the canary (gets canaryPercent)
    await createOrUpdateAlias(functionName, "prod", stableVersion, canaryVersion, canaryPercent);
    console.log(`Canary active: ${(1 - canaryPercent) * 100}% → v${stableVersion}, ${canaryPercent * 100}% → v${canaryVersion}`);
}

async function promoteCanary(functionName, newVersion) {
    // Shift 100% of traffic to the new version — remove weighted routing
    await createOrUpdateAlias(functionName, "prod", newVersion);
    console.log(`Canary promoted: 100% → v${newVersion}`);
}


// =============================================================
// 11. RESERVED CONCURRENCY — cap max parallel executions
// =============================================================
// Use case: a non-critical background function should not
// starve your critical API functions of concurrency.
// Reserved concurrency = guarantee + cap for a specific function.
// Setting 0 = disable the function entirely (useful for pausing).
// -------------------------------------------------------------
async function setReservedConcurrency(functionName = FUNCTION_NAME, reservedCount) {
    const command = new PutFunctionConcurrencyCommand({
        FunctionName: functionName,
        ReservedConcurrentExecutions: reservedCount,
        // 0     = function is throttled (no executions allowed)
        // 10    = max 10 parallel executions at any time
        // null  = remove reserved concurrency (use account-level pool)
    });

    await lambdaClient.send(command);
    console.log(`Reserved concurrency set to ${reservedCount} for ${functionName}`);
}


// =============================================================
// 12. LIST EVENT SOURCE MAPPINGS — see all triggers
// =============================================================
// Use case: during an incident, quickly see which SQS queues,
// DynamoDB streams, or Kinesis shards are feeding this function.
// Check if a trigger is enabled/disabled or stuck.
// -------------------------------------------------------------
async function listTriggers(functionName = FUNCTION_NAME) {
    const command = new ListEventSourceMappingsCommand({ FunctionName: functionName });
    const response = await lambdaClient.send(command);

    for (const mapping of response.EventSourceMappings) {
        console.log(`  Source : ${mapping.EventSourceArn}`);
        console.log(`  State  : ${mapping.State}`);         // Enabled | Disabled | Creating | Updating
        console.log(`  Batch  : ${mapping.BatchSize}`);
        console.log(`  UUID   : ${mapping.UUID}`);
        console.log("  ---");
    }

    return response.EventSourceMappings;
}


// =============================================================
// DEMO — runs all functions with sample data
// =============================================================
async function main() {
    console.log("\n--- Lambda Production Use Cases ---\n");

    // 1. Synchronous invoke — wait for result
    await invokeSync({ action: "processOrder", orderId: "ORD-001" });

    // 2. Async invoke — fire and forget
    await invokeAsync({ action: "sendNotification", orderId: "ORD-001", channel: "email" });

    // 3. List all functions in the account
    await listFunctions();

    // 4. Read current function settings
    await getFunctionConfig();

    // 5. Increase memory during a spike (no code change)
    await updateFunctionConfig(FUNCTION_NAME, { memoryMB: 1024, timeoutSeconds: 60 });

    // 6. Safely add an env var without wiping existing ones
    await updateEnvVars(FUNCTION_NAME, { FEATURE_NEW_CHECKOUT: "true" });

    // 7. Snapshot $LATEST as an immutable version
    const version = await publishVersion(FUNCTION_NAME, "Checkout v2 release");

    // 8. Point the prod alias at the new version
    await createOrUpdateAlias(FUNCTION_NAME, "prod", version);

    // 9. Deploy a canary — 10% traffic to new version
    const prevVersion = String(parseInt(version, 10) - 1);
    await deployCanary(FUNCTION_NAME, prevVersion, version, 0.1);

    // 10. After validation, promote canary to 100%
    await promoteCanary(FUNCTION_NAME, version);

    // 11. Cap background function at 5 concurrent executions
    await setReservedConcurrency(FUNCTION_NAME, 5);

    // 12. See what triggers are wired to the function
    await listTriggers();
}

main().catch(console.error);
