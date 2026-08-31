// =============================================================
// sqs.js — AWS SQS: Production Use Cases
// =============================================================
// Covers:
//   1. Send a single message to a Standard queue
//   2. Send a batch of messages (up to 10 per call)
//   3. Receive + process messages (polling loop with visibility)
//   4. Delete a message after successful processing
//   5. Batch delete after processing (reduces API calls)
//   6. Move a failed message to DLQ manually
//   7. Send a message to a FIFO queue (dedup + ordering)
//   8. Change message visibility (extend lock during long processing)
//   9. Purge a queue (dev/testing only)
//
// Run:
//   node sqs.js
//
// Prerequisites:
//   npm install @aws-sdk/client-sqs dotenv
//   Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY in a .env file
//   (or use an IAM role if running on EC2/Lambda — no keys needed)
// =============================================================

const {
    SQSClient,
    SendMessageCommand,
    SendMessageBatchCommand,
    ReceiveMessageCommand,
    DeleteMessageCommand,
    DeleteMessageBatchCommand,
    ChangeMessageVisibilityCommand,
    PurgeQueueCommand,
    GetQueueAttributesCommand,
} = require("@aws-sdk/client-sqs");

require("dotenv").config();

// -------------------------------------------------------------
// CLIENT SETUP
// -------------------------------------------------------------
const sqsClient = new SQSClient({
    region: "ap-south-1",
    credentials: {
        accessKeyId: process.env.ACCESS_KEY_ID,
        secretAccessKey: process.env.SECRET_ACCESS_KEY,
    },
});

// Queue URLs — replace with your actual queue URLs
const STANDARD_QUEUE_URL = process.env.SQS_STANDARD_QUEUE_URL ||
    "https://sqs.ap-south-1.amazonaws.com/123456789012/my-standard-queue";

const FIFO_QUEUE_URL = process.env.SQS_FIFO_QUEUE_URL ||
    "https://sqs.ap-south-1.amazonaws.com/123456789012/my-orders-queue.fifo";

const DLQ_URL = process.env.SQS_DLQ_URL ||
    "https://sqs.ap-south-1.amazonaws.com/123456789012/my-dlq";


// =============================================================
// 1. SEND A SINGLE MESSAGE
// =============================================================
// Use case: an API handler places an order event onto the queue
// so a downstream worker can process it asynchronously.
// -------------------------------------------------------------
async function sendMessage(orderId, orderData) {
    const command = new SendMessageCommand({
        QueueUrl: STANDARD_QUEUE_URL,

        // MessageBody must be a string — serialise objects to JSON
        MessageBody: JSON.stringify({
            eventType: "ORDER_PLACED",
            orderId,
            ...orderData,
            timestamp: new Date().toISOString(),
        }),

        // DelaySeconds: hide this message from consumers for N seconds (0–900).
        // Useful when downstream needs time to be ready (e.g. DB record must exist first).
        DelaySeconds: 0,

        // MessageAttributes: typed metadata attached to the message.
        // Consumers can filter on these without parsing the body.
        MessageAttributes: {
            eventType: {
                DataType: "String",
                StringValue: "ORDER_PLACED",
            },
            sourceService: {
                DataType: "String",
                StringValue: "orders-api",
            },
            orderTotal: {
                DataType: "Number",
                StringValue: String(orderData.total || 0),
            },
        },
    });

    const response = await sqsClient.send(command);

    // MessageId — unique ID assigned by SQS; useful for idempotency checks
    console.log("Message sent. MessageId:", response.MessageId);
    return response.MessageId;
}


// =============================================================
// 2. SEND A BATCH OF MESSAGES (up to 10 per call)
// =============================================================
// Use case: bulk event ingestion — e.g. import 50 records, 
// split into batches of 10 and enqueue each group in one API call.
// Reduces API cost (1 call vs 10) and improves throughput.
// -------------------------------------------------------------
async function sendMessageBatch(orders) {
    // SQS batch limit: max 10 messages, max 256 KB total batch size
    const BATCH_SIZE = 10;
    const results = [];

    for (let i = 0; i < orders.length; i += BATCH_SIZE) {
        const batch = orders.slice(i, i + BATCH_SIZE);

        const command = new SendMessageBatchCommand({
            QueueUrl: STANDARD_QUEUE_URL,
            Entries: batch.map((order, index) => ({
                // Id must be unique within the batch (not the MessageId)
                Id: String(index),
                MessageBody: JSON.stringify({
                    eventType: "ORDER_PLACED",
                    ...order,
                    timestamp: new Date().toISOString(),
                }),
                DelaySeconds: 0,
            })),
        });

        const response = await sqsClient.send(command);

        // Successful and failed entries are returned separately
        console.log(`Batch ${i / BATCH_SIZE + 1}: sent=${response.Successful?.length}, failed=${response.Failed?.length}`);

        if (response.Failed?.length > 0) {
            console.error("Failed entries:", response.Failed);
        }

        results.push(...(response.Successful || []));
    }

    return results;
}


// =============================================================
// 3. RECEIVE + PROCESS MESSAGES (polling worker)
// =============================================================
// Use case: a background worker (Lambda or long-running service)
// that continuously polls SQS and processes order events.
//
// Key concepts:
//   - VisibilityTimeout: while processing, the message is hidden
//     from other consumers. If your Lambda crashes before deleting,
//     the message reappears automatically after this window.
//   - Long polling (WaitTimeSeconds: 20): waits up to 20s for a
//     message before returning empty. Cheaper than short polling.
//   - Always DELETE the message after successful processing.
//     Never delete before — if processing fails, the message
//     must reappear so it can be retried.
// -------------------------------------------------------------
async function receiveAndProcessMessages() {
    const command = new ReceiveMessageCommand({
        QueueUrl: STANDARD_QUEUE_URL,

        // How many messages to receive per call (1–10).
        // Fetching more at once is more efficient for throughput.
        MaxNumberOfMessages: 10,

        // Long polling: wait up to 20s for messages.
        // Set to 0 only for short polling (not recommended — higher cost).
        WaitTimeSeconds: 20,

        // How long (seconds) the message is invisible to other consumers
        // while this consumer is processing it.
        // Rule: set to at least 6x your expected processing time.
        VisibilityTimeout: 60,

        // MessageAttributeNames: which attributes to include in the response.
        // "All" returns every attribute.
        MessageAttributeNames: ["All"],

        // AttributeNames: system attributes (ApproximateReceiveCount, etc.)
        AttributeNames: [
            "ApproximateReceiveCount",  // how many times this message has been received
            "SentTimestamp",            // when the message was originally sent
            "MessageDeduplicationId",   // FIFO only
            "MessageGroupId",           // FIFO only
        ],
    });

    const response = await sqsClient.send(command);

    if (!response.Messages || response.Messages.length === 0) {
        console.log("No messages available.");
        return;
    }

    console.log(`Received ${response.Messages.length} message(s).`);

    const successfulReceipts = [];

    for (const message of response.Messages) {
        try {
            // Parse and process the message
            const body = JSON.parse(message.Body);
            console.log("Processing:", body.eventType, "| orderId:", body.orderId);
            console.log("Receive count:", message.Attributes?.ApproximateReceiveCount);

            // --- your business logic here ---
            await processOrder(body);
            // --------------------------------

            // Collect receipt handles for batch delete
            successfulReceipts.push({
                Id: message.MessageId,
                ReceiptHandle: message.ReceiptHandle,
            });

        } catch (err) {
            // Do NOT delete — let the message become visible again after VisibilityTimeout.
            // After maxReceiveCount failures it will be routed to the DLQ automatically.
            console.error("Failed to process message:", message.MessageId, err.message);
        }
    }

    // Delete all successfully processed messages in one batch call
    if (successfulReceipts.length > 0) {
        await batchDeleteMessages(successfulReceipts);
    }
}

// Stub: replace with real business logic
async function processOrder(orderBody) {
    // e.g. write to DB, call external API, send notification, etc.
    console.log("  → Order processed:", orderBody.orderId);
}


// =============================================================
// 4. DELETE A SINGLE MESSAGE
// =============================================================
// Use case: called after successfully processing one message
// in a Lambda function that handles one message at a time.
// -------------------------------------------------------------
async function deleteMessage(receiptHandle) {
    const command = new DeleteMessageCommand({
        QueueUrl: STANDARD_QUEUE_URL,
        // ReceiptHandle is the token SQS returns when a message is received.
        // It changes every time a message is received — always use the latest one.
        ReceiptHandle: receiptHandle,
    });

    await sqsClient.send(command);
    console.log("Message deleted.");
}


// =============================================================
// 5. BATCH DELETE MESSAGES (more efficient than deleting one-by-one)
// =============================================================
// Use case: Lambda processes up to 10 messages per invocation —
// delete all successfully processed ones in a single API call
// rather than one DeleteMessage call per message.
// -------------------------------------------------------------
async function batchDeleteMessages(entries) {
    // entries: [{ Id: string, ReceiptHandle: string }, ...]
    const command = new DeleteMessageBatchCommand({
        QueueUrl: STANDARD_QUEUE_URL,
        Entries: entries,
    });

    const response = await sqsClient.send(command);
    console.log(`Batch delete: success=${response.Successful?.length}, failed=${response.Failed?.length}`);

    if (response.Failed?.length > 0) {
        console.error("Failed to delete:", response.Failed);
    }
}


// =============================================================
// 6. EXTEND VISIBILITY TIMEOUT (keep the message locked longer)
// =============================================================
// Use case: you received a message and started processing, but
// realise it will take longer than the original VisibilityTimeout.
// Call this mid-processing to extend the lock before it expires.
// If you don't extend and the timeout lapses, SQS makes the
// message visible again → double-processing by another consumer.
// -------------------------------------------------------------
async function extendMessageVisibility(receiptHandle, extraSeconds = 60) {
    const command = new ChangeMessageVisibilityCommand({
        QueueUrl: STANDARD_QUEUE_URL,
        ReceiptHandle: receiptHandle,
        // New total visibility timeout from NOW (not additive, it resets)
        VisibilityTimeout: extraSeconds,
    });

    await sqsClient.send(command);
    console.log(`Visibility extended by ${extraSeconds}s.`);
}


// =============================================================
// 7. SEND A MESSAGE TO A FIFO QUEUE
// =============================================================
// Use case: order status updates that must arrive in sequence
// per customer (each customer is a separate MessageGroupId).
// Exactly-once processing within a deduplication window.
// -------------------------------------------------------------
async function sendFifoMessage(customerId, statusUpdate) {
    const command = new SendMessageCommand({
        QueueUrl: FIFO_QUEUE_URL,
        MessageBody: JSON.stringify({
            eventType: "ORDER_STATUS_UPDATED",
            customerId,
            ...statusUpdate,
            timestamp: new Date().toISOString(),
        }),

        // MessageGroupId: all messages with the same group ID are
        // delivered in FIFO order. Use the entity ID as the group
        // (e.g. customerId, orderId) to paralllelise across groups.
        MessageGroupId: `customer-${customerId}`,

        // MessageDeduplicationId: SQS ignores duplicate messages with
        // the same ID sent within a 5-minute deduplication window.
        // Prevents double-processing if your producer retries on failure.
        MessageDeduplicationId: `${customerId}-${statusUpdate.orderId}-${statusUpdate.status}`,
    });

    const response = await sqsClient.send(command);
    console.log("FIFO message sent. SequenceNumber:", response.SequenceNumber);
    return response.SequenceNumber;
}


// =============================================================
// 8. CHECK QUEUE DEPTH (monitoring / autoscaling signal)
// =============================================================
// Use case: expose queue depth as a metric for dashboards, or
// use it to decide whether to scale up consumer instances.
// -------------------------------------------------------------
async function getQueueDepth(queueUrl = STANDARD_QUEUE_URL) {
    const command = new GetQueueAttributesCommand({
        QueueUrl: queueUrl,
        AttributeNames: [
            "ApproximateNumberOfMessages",            // visible (ready to consume)
            "ApproximateNumberOfMessagesNotVisible",  // in-flight (being processed)
            "ApproximateNumberOfMessagesDelayed",     // delayed (not yet visible)
        ],
    });

    const response = await sqsClient.send(command);
    const attrs = response.Attributes;

    const depth = {
        visible: parseInt(attrs.ApproximateNumberOfMessages, 10),
        inFlight: parseInt(attrs.ApproximateNumberOfMessagesNotVisible, 10),
        delayed: parseInt(attrs.ApproximateNumberOfMessagesDelayed, 10),
    };

    console.log("Queue depth:", depth);
    return depth;
}


// =============================================================
// 9. PURGE A QUEUE (dev/testing only — IRREVERSIBLE)
// =============================================================
// WARNING: Deletes ALL messages in the queue. Cannot be undone.
// Use only in development/test environments to reset state.
// SQS enforces a 60-second cooldown between purge calls.
// -------------------------------------------------------------
async function purgeQueue(queueUrl = STANDARD_QUEUE_URL) {
    const command = new PurgeQueueCommand({ QueueUrl: queueUrl });
    await sqsClient.send(command);
    console.log("Queue purged. All messages deleted.");
}


// =============================================================
// DEMO — runs all functions with sample data
// =============================================================
async function main() {
    console.log("\n--- SQS Production Use Cases ---\n");

    // 1. Send a single order event
    await sendMessage("ORD-001", { customerId: "CUST-42", items: 3, total: 149.99 });

    // 2. Send a batch of orders
    await sendMessageBatch([
        { orderId: "ORD-002", customerId: "CUST-10", total: 89.50 },
        { orderId: "ORD-003", customerId: "CUST-11", total: 210.00 },
        { orderId: "ORD-004", customerId: "CUST-12", total: 55.75 },
    ]);

    // 3. Check how deep the queue is before processing
    await getQueueDepth();

    // 4. Receive and process (includes batch delete of successful messages)
    await receiveAndProcessMessages();

    // 5. FIFO: status update for a customer's order (ordered per customer)
    await sendFifoMessage("CUST-42", { orderId: "ORD-001", status: "SHIPPED" });
    await sendFifoMessage("CUST-42", { orderId: "ORD-001", status: "DELIVERED" });
}

main().catch(console.error);
