// ==============================================================
// src/handlers/publisher.js — Service Bus Message Publisher
// ==============================================================
// HTTP trigger that publishes a message to a Service Bus queue or topic.
// Equivalent to publishing to AWS SQS / SNS from a Lambda.
//
// Azure Service Bus SDK: @azure/service-bus
//   ServiceBusClient   — connection to the namespace
//   createSender()     — creates a sender for a queue or topic
//   sender.sendMessages() — sends one or a batch of messages
//
// Message structure:
//   body               — the payload (any serialisable object)
//   applicationProperties — custom key/value pairs (used by filter rules)
//   messageId          — idempotency key (enables duplicate detection)
//   sessionId          — FIFO ordering group key
//   correlationId      — for tracing across services
//   timeToLive         — override the default TTL (ISO 8601 duration or ms)
//   scheduledEnqueueTime — delay delivery until a future timestamp
//
// ==============================================================

'use strict';

const { ServiceBusClient } = require('@azure/service-bus');

// ── Connection ────────────────────────────────────────────────
// Use send-only SAS policy for least privilege.
// In production: replace with Managed Identity approach:
//   new ServiceBusClient('<namespace>.servicebus.windows.net', new DefaultAzureCredential())
const SEND_CONNECTION = process.env.SERVICEBUS_SEND_CONNECTION || process.env.SERVICEBUS_CONNECTION;

let sbClient = null;

function getSbClient() {
  if (!sbClient) {
    sbClient = new ServiceBusClient(SEND_CONNECTION);
  }
  return sbClient;
}

/**
 * HTTP trigger: POST /api/orders/publish
 * Body: { orderId, event, payload }
 */
module.exports = async function send(context, req) {
  context.log('[publisher] Publish request received');

  const body = req.body || {};
  const { orderId, event, payload } = body;

  if (!orderId || !event) {
    context.res = {
      status: 400,
      body: JSON.stringify({ error: 'orderId and event are required' }),
    };
    return;
  }

  const stage = process.env.STAGE || 'dev';
  const queueName = `orders-queue-${stage}`;
  const topicName = `events-topic-${stage}`;

  try {
    // ── Send to Queue (point-to-point) ────────────────────────
    // Only the direct order processor receives this.
    const queueSender = getSbClient().createSender(queueName);
    await queueSender.sendMessages({
      body: { orderId, event, payload },
      messageId: `${orderId}-${event}-${Date.now()}`,  // idempotency key
      applicationProperties: { eventType: event },
      contentType: 'application/json',
    });
    await queueSender.close();
    context.log(`[publisher] Sent to queue: ${queueName}`);

    // ── Publish to Topic (fan-out) ────────────────────────────
    // All subscriptions (orders-sub, notifications-sub, etc.) receive a copy.
    const topicSender = getSbClient().createSender(topicName);
    await topicSender.sendMessages({
      body: { orderId, event, payload, timestamp: new Date().toISOString() },
      messageId: `topic-${orderId}-${event}-${Date.now()}`,
      applicationProperties: { eventType: event },  // used by SQL filter rules
      contentType: 'application/json',
    });
    await topicSender.close();
    context.log(`[publisher] Published to topic: ${topicName}`);

    context.res = {
      status: 202,  // Accepted — message queued, processing is async
      body: JSON.stringify({
        accepted: true,
        orderId,
        event,
        queues: [queueName, topicName],
      }),
    };

  } catch (err) {
    context.log.error('[publisher] Failed to publish message:', err.message);
    context.res = {
      status: 500,
      body: JSON.stringify({ error: 'Failed to publish message', details: err.message }),
    };
  }
};

// ── Batch publish example ─────────────────────────────────────
// For high-throughput scenarios use createMessageBatch() to pack
// as many messages as fit within the 256 KB / 100 MB limit:
//
//   const batch = await sender.createMessageBatch();
//   for (const msg of messages) {
//     if (!batch.tryAddMessage({ body: msg })) {
//       await sender.sendMessages(batch);
//       batch = await sender.createMessageBatch();
//       batch.tryAddMessage({ body: msg });
//     }
//   }
//   await sender.sendMessages(batch);
