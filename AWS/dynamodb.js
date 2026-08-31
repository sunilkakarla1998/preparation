// =============================================================
// dynamodb.js — AWS DynamoDB: Production Use Cases
// =============================================================
// Covers:
//   1.  PutItem            — insert / full overwrite a single item
//   2.  GetItem            — fetch one item by primary key
//   3.  UpdateItem         — patch specific attributes (no full overwrite)
//   4.  DeleteItem         — remove an item by primary key
//   5.  Query              — fetch items by partition key (+ optional sort key range)
//   6.  Scan               — full-table scan with filter (use sparingly)
//   7.  BatchWriteItem     — write or delete up to 25 items in one call
//   8.  BatchGetItem       — fetch up to 100 items across tables in one call
//   9.  TransactWriteItems — all-or-nothing multi-item write (ACID)
//   10. TransactGetItems   — consistent multi-item read in one round-trip
//   11. Conditional write  — put/update/delete only if a condition passes
//   12. Optimistic locking — version counter prevents overwriting stale data
//   13. TTL item           — set automatic expiry on an item
//   14. Paginate Query     — follow LastEvaluatedKey to page through results
//
// Data model used throughout:
//   Table: Orders
//   PK:    orderId  (String, HASH)
//   SK:    createdAt (String, RANGE)  — ISO timestamp
//   GSI:   customerId-index  (customerId HASH, createdAt RANGE)
//
// Run:
//   node dynamodb.js
//
// Prerequisites:
//   npm install @aws-sdk/client-dynamodb @aws-sdk/lib-dynamodb dotenv
// =============================================================

const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const {
    DynamoDBDocumentClient,
    PutCommand,
    GetCommand,
    UpdateCommand,
    DeleteCommand,
    QueryCommand,
    ScanCommand,
    BatchWriteCommand,
    BatchGetCommand,
    TransactWriteCommand,
    TransactGetCommand,
} = require("@aws-sdk/lib-dynamodb");

require("dotenv").config();

// -------------------------------------------------------------
// CLIENT SETUP
// -------------------------------------------------------------
// DynamoDBDocumentClient wraps the low-level DynamoDBClient and
// automatically marshals/unmarshals JS objects ↔ DynamoDB attribute
// types (no manual { S: "..." } / { N: "..." } needed).
// -------------------------------------------------------------
const rawClient = new DynamoDBClient({
    region: "ap-south-1",
    credentials: {
        accessKeyId: process.env.ACCESS_KEY_ID,
        secretAccessKey: process.env.SECRET_ACCESS_KEY,
    },
});

const dynamo = DynamoDBDocumentClient.from(rawClient, {
    marshallOptions: {
        // convertEmptyValues: convert empty strings/sets to null instead of error
        convertEmptyValues: false,
        // removeUndefinedValues: drop keys with undefined values from the object
        removeUndefinedValues: true,
        // convertClassInstanceToMap: convert class instances to plain maps
        convertClassInstanceToMap: false,
    },
});

const TABLE = process.env.DYNAMODB_TABLE || "Orders";


// =============================================================
// 1. PUT ITEM — insert or fully overwrite an item
// =============================================================
// Use case: create a new order. If an item with the same PK+SK
// already exists it is completely replaced (not merged).
// Use UpdateItem (below) when you want to patch specific fields.
// -------------------------------------------------------------
async function createOrder(order) {
    const command = new PutCommand({
        TableName: TABLE,
        Item: {
            orderId:    order.orderId,
            createdAt:  new Date().toISOString(),   // sort key
            customerId: order.customerId,
            status:     "PLACED",
            items:      order.items,
            total:      order.total,
            version:    1,                           // for optimistic locking (see #12)
        },

        // ConditionExpression: fail if an item with this PK already exists.
        // Prevents accidental overwrites from duplicate submissions.
        ConditionExpression: "attribute_not_exists(orderId)",
    });

    await dynamo.send(command);
    console.log("Order created:", order.orderId);
}


// =============================================================
// 2. GET ITEM — fetch one item by exact primary key
// =============================================================
// Use case: load a single order by orderId + createdAt.
// GetItem is the fastest, cheapest DynamoDB read — always prefer
// it over Query/Scan when you know the full PK.
// -------------------------------------------------------------
async function getOrder(orderId, createdAt) {
    const command = new GetCommand({
        TableName: TABLE,
        Key: { orderId, createdAt },

        // ConsistentRead: true = strongly consistent (always latest data).
        // false (default) = eventually consistent (cheaper, slightly stale possible).
        // Use true only when correctness is critical (e.g. post-write read).
        ConsistentRead: false,

        // ProjectionExpression: only return specific attributes.
        // Reduces read cost and payload size.
        ProjectionExpression: "orderId, createdAt, customerId, #st, total",

        // ExpressionAttributeNames: alias reserved words (status = reserved in DynamoDB)
        ExpressionAttributeNames: { "#st": "status" },
    });

    const response = await dynamo.send(command);

    if (!response.Item) {
        console.log("Order not found:", orderId);
        return null;
    }

    console.log("Order fetched:", response.Item);
    return response.Item;
}


// =============================================================
// 3. UPDATE ITEM — patch specific attributes without overwriting
// =============================================================
// Use case: update an order's status and set a timestamp.
// UpdateItem only touches the attributes you specify — all others
// are preserved. Far safer than PutItem for partial updates.
// -------------------------------------------------------------
async function updateOrderStatus(orderId, createdAt, newStatus) {
    const command = new UpdateCommand({
        TableName: TABLE,
        Key: { orderId, createdAt },

        // UpdateExpression: SET / REMOVE / ADD / DELETE operations.
        //   SET   — overwrite or create an attribute
        //   REMOVE — delete an attribute
        //   ADD   — increment a number or add to a set
        //   DELETE — remove elements from a set
        UpdateExpression: "SET #st = :status, updatedAt = :now REMOVE processingError",

        ExpressionAttributeNames: { "#st": "status" },
        ExpressionAttributeValues: {
            ":status": newStatus,
            ":now":    new Date().toISOString(),
        },

        // ConditionExpression: only update if the item exists.
        // Prevents creating a ghost item if orderId is wrong.
        ConditionExpression: "attribute_exists(orderId)",

        // ReturnValues: what to return after the update.
        //   NONE (default) | ALL_OLD | UPDATED_OLD | ALL_NEW | UPDATED_NEW
        ReturnValues: "UPDATED_NEW",
    });

    const response = await dynamo.send(command);
    console.log("Updated attributes:", response.Attributes);
    return response.Attributes;
}


// =============================================================
// 4. DELETE ITEM — remove an item by primary key
// =============================================================
// Use case: cancel and delete a draft order. Conditional delete
// ensures we only remove orders that are still in DRAFT status.
// -------------------------------------------------------------
async function deleteOrder(orderId, createdAt) {
    const command = new DeleteCommand({
        TableName: TABLE,
        Key: { orderId, createdAt },

        // Only delete if still in DRAFT — prevents accidental deletion
        // of orders that have already been dispatched.
        ConditionExpression: "#st = :draft",
        ExpressionAttributeNames: { "#st": "status" },
        ExpressionAttributeValues: { ":draft": "DRAFT" },

        ReturnValues: "ALL_OLD",         // returns the item that was deleted
    });

    const response = await dynamo.send(command);
    console.log("Deleted order:", response.Attributes);
    return response.Attributes;
}


// =============================================================
// 5. QUERY — fetch items by partition key (efficient)
// =============================================================
// Use case: get all orders for a customer, newest first.
// Query reads only items with the matching partition key —
// much cheaper and faster than a Scan.
// -------------------------------------------------------------
async function getOrdersByCustomer(customerId, limit = 20) {
    const command = new QueryCommand({
        TableName: TABLE,
        IndexName: "customerId-index",   // query the GSI

        // KeyConditionExpression: MUST include the partition key.
        // Optionally narrow by sort key range (begins_with, between, <, >, etc.)
        KeyConditionExpression: "customerId = :cid AND createdAt > :since",

        ExpressionAttributeValues: {
            ":cid":    customerId,
            // Only orders from the last 30 days
            ":since":  new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
            ":active": "CANCELLED",
        },

        // FilterExpression: applied AFTER the key condition, on the returned items.
        // Does NOT reduce the read capacity consumed — only filters the result set.
        // For cost control, use KeyConditionExpression to narrow as much as possible.
        FilterExpression: "#st <> :active",
        ExpressionAttributeNames: { "#st": "status" },

        // ScanIndexForward: true = ascending sort key order (oldest first)
        //                   false = descending (newest first)
        ScanIndexForward: false,

        Limit: limit,                    // max items to evaluate per page (not per result)
        ConsistentRead: false,           // GSIs do not support strongly consistent reads
    });

    const response = await dynamo.send(command);
    console.log(`Found ${response.Count} orders for customer ${customerId}`);
    return response.Items;
}


// =============================================================
// 6. SCAN — full table scan with filter (use sparingly)
// =============================================================
// Use case: backfill job that needs to touch every item — e.g.
// adding a new attribute to all orders. In production, prefer
// Query + GSI. Scans read every item and consume full table RCUs.
// Parallel scan (below) speeds this up for large tables.
// -------------------------------------------------------------
async function scanPendingOrders() {
    let items = [];
    let lastKey;

    do {
        const command = new ScanCommand({
            TableName: TABLE,
            FilterExpression: "#st = :pending",
            ExpressionAttributeNames: { "#st": "status" },
            ExpressionAttributeValues: { ":pending": "PENDING" },

            // Segment / TotalSegments: parallel scan splits the table into N
            // segments and scans each concurrently. Use in batch jobs.
            // Segment: 0,          // this worker handles segment 0
            // TotalSegments: 4,    // 4 workers total

            // Resume pagination from previous page
            ExclusiveStartKey: lastKey,
            Limit: 100,             // items to evaluate per page
        });

        const response = await dynamo.send(command);
        items = items.concat(response.Items);
        lastKey = response.LastEvaluatedKey;

    } while (lastKey);  // keep going until all pages consumed

    console.log(`Scanned ${items.length} pending orders`);
    return items;
}


// =============================================================
// 7. BATCH WRITE — write or delete up to 25 items in one call
// =============================================================
// Use case: import a batch of orders from a CSV migration.
// One API call instead of 25 PutItem calls — reduces latency
// and cost. Note: no ConditionExpressions in batch operations.
// -------------------------------------------------------------
async function batchCreateOrders(orders) {
    const BATCH_SIZE = 25;   // DynamoDB hard limit per BatchWriteItem call

    for (let i = 0; i < orders.length; i += BATCH_SIZE) {
        const batch = orders.slice(i, i + BATCH_SIZE);

        const command = new BatchWriteCommand({
            RequestItems: {
                [TABLE]: batch.map(order => ({
                    // PutRequest: insert/overwrite an item
                    PutRequest: {
                        Item: {
                            orderId:    order.orderId,
                            createdAt:  new Date().toISOString(),
                            customerId: order.customerId,
                            status:     "PLACED",
                            total:      order.total,
                        },
                    },
                    // DeleteRequest: remove an item (uncomment to use)
                    // DeleteRequest: { Key: { orderId: order.orderId, createdAt: order.createdAt } }
                })),
            },
        });

        const response = await dynamo.send(command);

        // UnprocessedItems: DynamoDB may return some items unprocessed
        // under heavy load. Always retry these with exponential backoff.
        const unprocessed = response.UnprocessedItems?.[TABLE];
        if (unprocessed?.length > 0) {
            console.warn(`${unprocessed.length} unprocessed items — retry with backoff`);
        }

        console.log(`Batch ${Math.floor(i / BATCH_SIZE) + 1} written`);
    }
}


// =============================================================
// 8. BATCH GET — fetch up to 100 items across tables in one call
// =============================================================
// Use case: load a page of 20 order summaries to display in a UI —
// fetch all 20 items in one round-trip instead of 20 GetItem calls.
// -------------------------------------------------------------
async function batchGetOrders(keys) {
    // keys: [{ orderId, createdAt }, ...]
    const command = new BatchGetCommand({
        RequestItems: {
            [TABLE]: {
                Keys: keys,
                // Only fetch the fields you need — reduces payload and RCU cost
                ProjectionExpression: "orderId, createdAt, customerId, #st, total",
                ExpressionAttributeNames: { "#st": "status" },
                ConsistentRead: false,
            },
        },
    });

    const response = await dynamo.send(command);
    const items = response.Responses?.[TABLE] || [];

    // UnprocessedKeys: same retry obligation as BatchWriteItem
    if (Object.keys(response.UnprocessedKeys || {}).length > 0) {
        console.warn("Some keys were unprocessed — retry with backoff");
    }

    console.log(`Fetched ${items.length} orders`);
    return items;
}


// =============================================================
// 9. TRANSACT WRITE — all-or-nothing multi-item write (ACID)
// =============================================================
// Use case: place an order AND decrement inventory in the same
// atomic transaction. If either fails, both are rolled back.
// Max 100 operations across up to 10 tables per transaction.
// -------------------------------------------------------------
async function placeOrderWithInventory(order, productId, quantity) {
    const command = new TransactWriteCommand({
        TransactItems: [
            // Operation 1: create the order
            {
                Put: {
                    TableName: TABLE,
                    Item: {
                        orderId:    order.orderId,
                        createdAt:  new Date().toISOString(),
                        customerId: order.customerId,
                        status:     "PLACED",
                        total:      order.total,
                    },
                    ConditionExpression: "attribute_not_exists(orderId)",
                },
            },
            // Operation 2: decrement inventory (different table)
            {
                Update: {
                    TableName: "Inventory",
                    Key: { productId },
                    UpdateExpression: "ADD stock :dec",
                    ExpressionAttributeValues: { ":dec": -quantity, ":min": 0 },
                    // Fail the whole transaction if stock would go negative
                    ConditionExpression: "stock >= :min",
                },
            },
            // Operation 3: ConditionCheck — verify customer exists without writing
            {
                ConditionCheck: {
                    TableName: "Customers",
                    Key: { customerId: order.customerId },
                    ConditionExpression: "attribute_exists(customerId) AND accountStatus = :active",
                    ExpressionAttributeValues: { ":active": "ACTIVE" },
                },
            },
        ],
        // ClientRequestToken: idempotency key — re-sending the same token within
        // 10 minutes returns success without re-applying the transaction.
        ClientRequestToken: `place-order-${order.orderId}`,
    });

    await dynamo.send(command);
    console.log("Transaction complete: order placed + inventory decremented");
}


// =============================================================
// 10. TRANSACT GET — consistent multi-item read in one round-trip
// =============================================================
// Use case: load an order AND its customer profile together in
// one strongly consistent read across two tables.
// -------------------------------------------------------------
async function getOrderWithCustomer(orderId, createdAt, customerId) {
    const command = new TransactGetCommand({
        TransactItems: [
            {
                Get: {
                    TableName: TABLE,
                    Key: { orderId, createdAt },
                },
            },
            {
                Get: {
                    TableName: "Customers",
                    Key: { customerId },
                    ProjectionExpression: "customerId, email, #n",
                    ExpressionAttributeNames: { "#n": "name" },
                },
            },
        ],
    });

    const response = await dynamo.send(command);
    const [orderResult, customerResult] = response.Responses;

    console.log("Order:", orderResult.Item);
    console.log("Customer:", customerResult.Item);
    return { order: orderResult.Item, customer: customerResult.Item };
}


// =============================================================
// 11. OPTIMISTIC LOCKING — prevent overwriting stale data
// =============================================================
// Use case: two Lambda instances race to update the same order.
// Each reads version=3, increments to 4. Without locking, the
// second write silently overwrites the first. With this pattern,
// the second write fails with ConditionalCheckFailedException —
// the caller retries by re-reading fresh data first.
// -------------------------------------------------------------
async function updateWithOptimisticLock(orderId, createdAt, updates, expectedVersion) {
    const command = new UpdateCommand({
        TableName: TABLE,
        Key: { orderId, createdAt },

        UpdateExpression: "SET #st = :status, version = :newVersion, updatedAt = :now",
        ExpressionAttributeNames: { "#st": "status" },
        ExpressionAttributeValues: {
            ":status":     updates.status,
            ":now":        new Date().toISOString(),
            ":newVersion": expectedVersion + 1,
            ":expected":   expectedVersion,
        },

        // Only succeed if no one else has changed the item since we read it
        ConditionExpression: "version = :expected",
        ReturnValues: "ALL_NEW",
    });

    try {
        const response = await dynamo.send(command);
        console.log("Update succeeded. New version:", response.Attributes.version);
        return response.Attributes;
    } catch (err) {
        if (err.name === "ConditionalCheckFailedException") {
            console.error("Stale data — re-read the item and retry");
            return null;
        }
        throw err;
    }
}


// =============================================================
// 12. TTL — auto-expire items after a set time
// =============================================================
// Use case: session tokens, OTPs, temporary locks, audit events
// that should be automatically deleted after N days.
// DynamoDB deletes expired items within ~48 hours of TTL passing
// (not instantaneous). Enable TTL on the table first:
//   aws dynamodb update-time-to-live --table-name Sessions
//     --time-to-live-specification "Enabled=true,AttributeName=expiresAt"
// -------------------------------------------------------------
async function createSessionWithTTL(sessionId, userId, ttlSeconds = 3600) {
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;  // Unix epoch seconds

    const command = new PutCommand({
        TableName: "Sessions",
        Item: {
            sessionId,
            userId,
            createdAt: new Date().toISOString(),
            expiresAt,              // DynamoDB TTL attribute — must be a Number (Unix epoch)
            data: { lastPage: "/" },
        },
    });

    await dynamo.send(command);
    console.log(`Session created. Expires at: ${new Date(expiresAt * 1000).toISOString()}`);
}


// =============================================================
// 13. PAGINATE QUERY — follow LastEvaluatedKey through all pages
// =============================================================
// Use case: export all orders for a customer to a CSV report.
// A single Query call returns at most 1 MB of data. For large
// result sets, follow LastEvaluatedKey to get every page.
// -------------------------------------------------------------
async function getAllOrdersByCustomer(customerId) {
    let allItems = [];
    let lastKey;

    do {
        const command = new QueryCommand({
            TableName: TABLE,
            IndexName: "customerId-index",
            KeyConditionExpression: "customerId = :cid",
            ExpressionAttributeValues: { ":cid": customerId },
            ScanIndexForward: false,
            Limit: 50,                       // items per page
            ExclusiveStartKey: lastKey,      // undefined on first call, token on subsequent calls
        });

        const response = await dynamo.send(command);
        allItems = allItems.concat(response.Items);
        lastKey = response.LastEvaluatedKey;  // undefined when last page is reached

        console.log(`Page fetched: ${response.Items.length} items (total so far: ${allItems.length})`);
    } while (lastKey);

    console.log(`All pages consumed. Total orders: ${allItems.length}`);
    return allItems;
}


// =============================================================
// DEMO — runs all functions with sample data
// =============================================================
async function main() {
    console.log("\n--- DynamoDB Production Use Cases ---\n");

    // 1. Create an order
    await createOrder({ orderId: "ORD-001", customerId: "CUST-42", items: 3, total: 149.99 });

    // 2. Read it back
    const order = await getOrder("ORD-001", new Date().toISOString().slice(0, 10));

    // 3. Update its status
    await updateOrderStatus("ORD-001", new Date().toISOString().slice(0, 10), "CONFIRMED");

    // 4. Query all recent orders for a customer
    await getOrdersByCustomer("CUST-42");

    // 5. Batch write 3 orders at once
    await batchCreateOrders([
        { orderId: "ORD-002", customerId: "CUST-10", total: 89.50 },
        { orderId: "ORD-003", customerId: "CUST-11", total: 210.00 },
        { orderId: "ORD-004", customerId: "CUST-12", total: 55.75 },
    ]);

    // 6. Batch get those 3 orders back
    await batchGetOrders([
        { orderId: "ORD-002", createdAt: new Date().toISOString() },
        { orderId: "ORD-003", createdAt: new Date().toISOString() },
    ]);

    // 7. Optimistic lock update
    await updateWithOptimisticLock("ORD-001", new Date().toISOString(), { status: "SHIPPED" }, 1);

    // 8. Create a session with TTL (1 hour)
    await createSessionWithTTL("sess-abc123", "CUST-42", 3600);

    // 9. Paginate all orders for a customer
    await getAllOrdersByCustomer("CUST-42");
}

main().catch(console.error);
