// =============================================================
// sns.js — AWS SNS: Production Use Cases
// =============================================================
// Covers:
//   1. Publish a message to a Standard topic (fan-out to all subscribers)
//   2. Publish with message attributes (for subscription filter policies)
//   3. Publish to a FIFO topic (ordered, exactly-once delivery)
//   4. Publish structured message per protocol (Email vs SQS vs Lambda)
//   5. Send a direct SMS (mobile alert / OTP)
//   6. List subscriptions on a topic (ops / debugging)
//   7. Check topic attributes (monitoring)
//
// SNS fan-out pattern (most common production use):
//   Your service publishes ONE event → SNS fans it out to:
//     - SQS queue (orders worker)
//     - SQS queue (notifications worker)
//     - Lambda (real-time analytics)
//     - Email (ops alerts)
//   Each subscriber gets its own copy of the message.
//   Subscribers can filter by MessageAttributes (no extra cost).
//
// Run:
//   node sns.js
//
// Prerequisites:
//   npm install @aws-sdk/client-sns dotenv
//   Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY in a .env file
//   (or use an IAM role on EC2/Lambda — no keys needed)
// =============================================================

const {
    SNSClient,
    PublishCommand,
    PublishBatchCommand,
    ListSubscriptionsByTopicCommand,
    GetTopicAttributesCommand,
    SetSubscriptionAttributesCommand,
} = require("@aws-sdk/client-sns");

require("dotenv").config();

// -------------------------------------------------------------
// CLIENT SETUP
// -------------------------------------------------------------
const snsClient = new SNSClient({
    region: "ap-south-1",
    credentials: {
        accessKeyId: process.env.ACCESS_KEY_ID,
        secretAccessKey: process.env.SECRET_ACCESS_KEY,
    },
});

// Topic ARNs — replace with your actual ARNs
const EVENTS_TOPIC_ARN = process.env.SNS_EVENTS_TOPIC_ARN ||
    "arn:aws:sns:ap-south-1:123456789012:events-topic";

const ORDERS_FIFO_TOPIC_ARN = process.env.SNS_ORDERS_FIFO_TOPIC_ARN ||
    "arn:aws:sns:ap-south-1:123456789012:orders-topic.fifo";

const OPS_ALERTS_TOPIC_ARN = process.env.SNS_OPS_ALERTS_TOPIC_ARN ||
    "arn:aws:sns:ap-south-1:123456789012:ops-alerts";


// =============================================================
// 1. PUBLISH A MESSAGE TO A STANDARD TOPIC
// =============================================================
// Use case: an order service publishes an ORDER_PLACED event.
// All downstream services (inventory, notifications, analytics)
// receive it simultaneously through their SQS/Lambda subscriptions.
// This is the core SNS fan-out pattern — the publisher does NOT
// need to know which consumers exist.
// -------------------------------------------------------------
async function publishOrderEvent(orderId, orderData) {
    const command = new PublishCommand({
        TopicArn: EVENTS_TOPIC_ARN,

        // Message is always a string — serialise objects to JSON
        Message: JSON.stringify({
            eventType: "ORDER_PLACED",
            orderId,
            customerId: orderData.customerId,
            items: orderData.items,
            total: orderData.total,
            timestamp: new Date().toISOString(),
        }),

        // Subject: shown in Email notifications and some logging tools.
        // Ignored by SQS and Lambda subscribers.
        Subject: `New Order: ${orderId}`,

        // MessageAttributes: key-value metadata on the message.
        // SQS subscribers can use these in filter policies to receive
        // only the events they care about — without parsing the body.
        // This avoids routing logic inside the Lambda/consumer.
        MessageAttributes: {
            eventType: {
                DataType: "String",
                StringValue: "ORDER_PLACED",
            },
            // String.Array type lets you match against a list of values
            // in a filter policy (e.g. "status" IN ["PLACED","CONFIRMED"])
            orderStatus: {
                DataType: "String",
                StringValue: "PLACED",
            },
            orderTotal: {
                DataType: "Number",
                StringValue: String(orderData.total),
            },
            // Binary type for arbitrary bytes
            // signature: { DataType: "Binary", BinaryValue: Buffer.from("...") }
        },
    });

    const response = await snsClient.send(command);

    // MessageId — unique ID SNS assigns to this publish.
    // Store it for tracing (correlate with downstream SQS MessageId).
    console.log("Event published. SNS MessageId:", response.MessageId);
    return response.MessageId;
}


// =============================================================
// 2. PUBLISH WITH FILTERED ROUTING
// =============================================================
// Use case: publish events where only specific subscribers
// should receive them, based on message attribute filters.
//
// HOW FILTER POLICIES WORK:
//   Each SQS/Lambda subscription has a FilterPolicy JSON set on it.
//   SNS checks the message attributes against each subscription's
//   filter policy and only delivers if they match.
//   The publisher just attaches attributes — SNS does the routing.
//
// Example filter policy on a subscription (set via console or IaC):
//   { "eventType": ["ORDER_CANCELLED", "ORDER_REFUNDED"] }
//   → that subscription only receives cancellations/refunds.
// -------------------------------------------------------------
async function publishCancelEvent(orderId, reason) {
    const command = new PublishCommand({
        TopicArn: EVENTS_TOPIC_ARN,
        Message: JSON.stringify({
            eventType: "ORDER_CANCELLED",
            orderId,
            reason,
            timestamp: new Date().toISOString(),
        }),
        Subject: `Order Cancelled: ${orderId}`,
        MessageAttributes: {
            eventType: {
                DataType: "String",
                StringValue: "ORDER_CANCELLED",   // only "cancellation" subscribers receive this
            },
            reason: {
                DataType: "String",
                StringValue: reason,
            },
        },
    });

    const response = await snsClient.send(command);
    console.log("Cancel event published. SNS MessageId:", response.MessageId);
    return response.MessageId;
}


// =============================================================
// 3. PUBLISH TO A FIFO TOPIC (ordered + exactly-once delivery)
// =============================================================
// Use case: payment status updates that must be delivered in
// strict order per order ID, with no duplicates.
//
// FIFO SNS → FIFO SQS subscription only.
// Standard SQS, Lambda, Email subscriptions are NOT supported on FIFO topics.
// -------------------------------------------------------------
async function publishFifoPaymentEvent(orderId, paymentStatus) {
    const command = new PublishCommand({
        TopicArn: ORDERS_FIFO_TOPIC_ARN,
        Message: JSON.stringify({
            eventType: "PAYMENT_STATUS_UPDATED",
            orderId,
            status: paymentStatus,
            timestamp: new Date().toISOString(),
        }),

        // MessageGroupId: all messages with the same group are delivered
        // in FIFO order. Typically the entity ID (orderId, customerId, etc.)
        MessageGroupId: `order-${orderId}`,

        // MessageDeduplicationId: SNS and the downstream FIFO SQS queue
        // deduplicate messages with the same ID within a 5-minute window.
        // Use a deterministic ID based on business keys (idempotency key).
        MessageDeduplicationId: `${orderId}-${paymentStatus}-${Date.now()}`,
    });

    const response = await snsClient.send(command);
    console.log("FIFO payment event published. SequenceNumber:", response.SequenceNumber);
    return response.SequenceNumber;
}


// =============================================================
// 4. PUBLISH DIFFERENT MESSAGE PER PROTOCOL (MessageStructure)
// =============================================================
// Use case: the same topic has Email and SQS subscribers.
// The email subscriber should get a human-readable message.
// The SQS subscriber should get a machine-parseable JSON body.
// MessageStructure: "json" lets you provide a different body per protocol.
// -------------------------------------------------------------
async function publishStructuredMessage(orderId, orderData) {
    const sqsPayload = JSON.stringify({
        eventType: "ORDER_PLACED",
        orderId,
        ...orderData,
        timestamp: new Date().toISOString(),
    });

    const emailPayload =
        `New order received!\n\n` +
        `Order ID : ${orderId}\n` +
        `Customer : ${orderData.customerId}\n` +
        `Total    : $${orderData.total}\n` +
        `Items    : ${orderData.items}\n`;

    // The Message value must be a JSON object whose keys are protocol names.
    // "default" is used for any protocol not explicitly listed.
    const command = new PublishCommand({
        TopicArn: EVENTS_TOPIC_ARN,
        MessageStructure: "json",
        Message: JSON.stringify({
            default: sqsPayload,    // Lambda, HTTP/S, mobile push
            email: emailPayload,    // Email / Email-JSON subscribers
            sqs: sqsPayload,        // SQS subscribers
        }),
        Subject: `New Order: ${orderId}`,
    });

    const response = await snsClient.send(command);
    console.log("Structured message published. SNS MessageId:", response.MessageId);
    return response.MessageId;
}


// =============================================================
// 5. PUBLISH BATCH (up to 10 messages per call)
// =============================================================
// Use case: process a list of events in bulk — e.g. end-of-day
// order summary batch where you publish one event per order.
// Reduces API calls and cost vs one PublishCommand per message.
// -------------------------------------------------------------
async function publishBatch(events) {
    const BATCH_SIZE = 10;

    for (let i = 0; i < events.length; i += BATCH_SIZE) {
        const batch = events.slice(i, i + BATCH_SIZE);

        const command = new PublishBatchCommand({
            TopicArn: EVENTS_TOPIC_ARN,
            PublishBatchRequestEntries: batch.map((event, index) => ({
                // Id must be unique within the batch
                Id: String(index),
                Message: JSON.stringify(event),
                MessageAttributes: {
                    eventType: {
                        DataType: "String",
                        StringValue: event.eventType,
                    },
                },
            })),
        });

        const response = await snsClient.send(command);
        console.log(
            `Batch ${Math.floor(i / BATCH_SIZE) + 1}: ` +
            `sent=${response.Successful?.length}, failed=${response.Failed?.length}`
        );

        if (response.Failed?.length > 0) {
            console.error("Failed entries:", response.Failed);
        }
    }
}


// =============================================================
// 6. SEND A DIRECT SMS (mobile alert / OTP)
// =============================================================
// Use case: send a one-time passcode or order dispatch alert
// directly to a phone number without going through a topic.
//
// NOTE: SMS is only available in regions that support it.
//       You must move out of the SNS SMS sandbox for production
//       (sandbox limits to verified numbers only).
// -------------------------------------------------------------
async function sendSms(phoneNumber, message) {
    // phoneNumber must be in E.164 format: +91XXXXXXXXXX
    const command = new PublishCommand({
        PhoneNumber: phoneNumber,
        Message: message,
        MessageAttributes: {
            // "Transactional" = highest delivery priority, no quiet hours.
            // "Promotional"   = lower priority, respects quiet hours, cheaper.
            "AWS.SNS.SMS.SMSType": {
                DataType: "String",
                StringValue: "Transactional",
            },
            // Optional: override the sender ID shown on the recipient's phone.
            // Not supported in all countries (US ignores this).
            "AWS.SNS.SMS.SenderID": {
                DataType: "String",
                StringValue: "MyApp",
            },
        },
    });

    const response = await snsClient.send(command);
    console.log("SMS sent. SNS MessageId:", response.MessageId);
    return response.MessageId;
}


// =============================================================
// 7. LIST SUBSCRIPTIONS ON A TOPIC (ops / debugging)
// =============================================================
// Use case: during an incident, quickly see which queues/Lambdas
// are subscribed to a topic — useful before changing filter policies
// or to verify a new subscription was wired correctly.
// -------------------------------------------------------------
async function listTopicSubscriptions(topicArn = EVENTS_TOPIC_ARN) {
    const command = new ListSubscriptionsByTopicCommand({ TopicArn: topicArn });
    const response = await snsClient.send(command);

    const subscriptions = response.Subscriptions || [];
    console.log(`\nSubscriptions on topic (${subscriptions.length} total):`);

    for (const sub of subscriptions) {
        console.log(`  Protocol : ${sub.Protocol}`);
        console.log(`  Endpoint : ${sub.Endpoint}`);
        console.log(`  SubArn   : ${sub.SubscriptionArn}`);
        console.log("  ---");
    }

    return subscriptions;
}


// =============================================================
// 8. OPS ALERT HELPER — publish to an alerts topic
// =============================================================
// Use case: any microservice can call this when something goes wrong.
// The ops topic has an Email subscription for the on-call engineer.
// Centralises alerting without coupling services to email directly.
// -------------------------------------------------------------
async function publishOpsAlert(service, errorMessage, severity = "ERROR") {
    const command = new PublishCommand({
        TopicArn: OPS_ALERTS_TOPIC_ARN,
        Subject: `[${severity}] ${service} alert`,
        Message: JSON.stringify({
            service,
            severity,
            message: errorMessage,
            timestamp: new Date().toISOString(),
            environment: process.env.NODE_ENV || "development",
        }),
        MessageAttributes: {
            severity: {
                DataType: "String",
                StringValue: severity,      // "ERROR" | "WARN" | "INFO"
            },
            service: {
                DataType: "String",
                StringValue: service,
            },
        },
    });

    const response = await snsClient.send(command);
    console.log(`Ops alert published [${severity}]:`, errorMessage);
    return response.MessageId;
}


// =============================================================
// DEMO — runs all functions with sample data
// =============================================================
async function main() {
    console.log("\n--- SNS Production Use Cases ---\n");

    // 1. Standard fan-out publish (all subscribers receive this)
    await publishOrderEvent("ORD-001", { customerId: "CUST-42", items: 3, total: 149.99 });

    // 2. Filtered event (only "cancellations" subscriber receives this)
    await publishCancelEvent("ORD-002", "Customer requested cancellation");

    // 3. FIFO: payment status updates in strict order per order
    await publishFifoPaymentEvent("ORD-001", "AUTHORISED");
    await publishFifoPaymentEvent("ORD-001", "CAPTURED");

    // 4. Per-protocol message (human-readable email, JSON for SQS)
    await publishStructuredMessage("ORD-003", { customerId: "CUST-99", items: 1, total: 29.99 });

    // 5. Batch publish multiple events in one API call
    await publishBatch([
        { eventType: "ORDER_PLACED", orderId: "ORD-010", total: 50 },
        { eventType: "ORDER_PLACED", orderId: "ORD-011", total: 75 },
        { eventType: "ORDER_PLACED", orderId: "ORD-012", total: 100 },
    ]);

    // 6. Direct SMS (OTP or dispatch alert)
    await sendSms("+919999999999", "Your OTP is 847291. Valid for 5 minutes.");

    // 7. List all subscribers on the events topic
    await listTopicSubscriptions();

    // 8. Ops alert — called from a catch block anywhere in the service
    await publishOpsAlert("orders-api", "Database connection pool exhausted", "ERROR");
}

main().catch(console.error);
