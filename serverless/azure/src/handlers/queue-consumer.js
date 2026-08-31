// ==============================================================
// src/handlers/queue-consumer.js — Service Bus Queue Consumer
// ==============================================================
// Triggered by the Azure Service Bus queue trigger binding.
// Equivalent to AWS SQS Lambda consumer.
//
// Azure Service Bus delivery guarantees:
//   - At-least-once delivery (messages may be redelivered on failure)
//   - Set autoComplete: true  → SDK calls complete() after function returns without error
//   - Set autoComplete: false → you call context.bindings.message.complete() / abandon()
//
// Dead-lettering:
//   - After maxDeliveryCount attempts the message moves to <queue>/$DeadLetterQueue
//   - You can also explicitly dead-letter: context.bindings.message.deadLetter()
//
// Sessions (FIFO per session):
//   - Enable isSessionsEnabled: true in serverless.yml AND requiresSession: true on queue
//   - The function runtime gives each invocation exactly one session to drain
// ==============================================================

'use strict';

const { getDb } = require('../db');

/**
 * @param {import('@azure/functions').Context} context
 * @param {object} message - the deserialized Service Bus message body
 */
module.exports = async function process(context, message) {
  // context.bindingData contains Service Bus metadata
  const {
    messageId,
    deliveryCount,
    enqueuedTimeUtc,
    sessionId,
    correlationId,
  } = context.bindingData;

  context.log(`[queue-consumer] Processing message ${messageId} (delivery #${deliveryCount})`);
  context.log(`[queue-consumer] Enqueued at: ${enqueuedTimeUtc}`);

  // ── Guard: detect poison messages ────────────────────────────
  // If delivery count is high, log a warning before processing.
  if (deliveryCount > 5) {
    context.log.warn(`[queue-consumer] Message ${messageId} has been delivered ${deliveryCount} times — possible poison message`);
  }

  try {
    // ── Validate payload ──────────────────────────────────────
    if (!message || !message.orderId) {
      context.log.error(`[queue-consumer] Invalid message — missing orderId`, message);
      // Throwing here causes the message to be retried up to maxDeliveryCount
      // then automatically dead-lettered.
      throw new Error('Invalid message: missing orderId');
    }

    const { orderId, event, payload } = message;
    context.log(`[queue-consumer] Event: ${event}, orderId: ${orderId}`);

    // ── Route by event type ───────────────────────────────────
    switch (event) {
      case 'ORDER_PLACED':
        await handleOrderPlaced(context, orderId, payload);
        break;
      case 'ORDER_UPDATED':
        await handleOrderUpdated(context, orderId, payload);
        break;
      case 'ORDER_CANCELLED':
        await handleOrderCancelled(context, orderId, payload);
        break;
      default:
        context.log.warn(`[queue-consumer] Unknown event type: ${event} — skipping`);
        // Return without throwing — message will be completed (not retried)
        return;
    }

    context.log(`[queue-consumer] Message ${messageId} processed successfully`);

  } catch (err) {
    context.log.error(`[queue-consumer] Failed to process message ${messageId}:`, err.message);
    // Re-throwing causes the runtime to abandon the message.
    // After maxDeliveryCount attempts it goes to the DLQ.
    throw err;
  }
};

// ── Event Handlers ────────────────────────────────────────────

async function handleOrderPlaced(context, orderId, payload) {
  context.log(`[queue-consumer] Handling ORDER_PLACED for order ${orderId}`);
  const db = getDb();

  // Update order status in SQL
  await db.query(
    `UPDATE orders SET status = 'CONFIRMED', confirmedAt = GETUTCDATE()
     WHERE id = @orderId AND status = 'PENDING'`,
    { orderId }
  );

  // Insert order line items if provided
  if (payload && payload.items && payload.items.length > 0) {
    for (const item of payload.items) {
      await db.query(
        `INSERT INTO order_items (orderId, productId, quantity, unitPrice)
         VALUES (@orderId, @productId, @quantity, @unitPrice)`,
        { orderId, productId: item.productId, quantity: item.quantity, unitPrice: item.unitPrice }
      );
    }
  }
}

async function handleOrderUpdated(context, orderId, payload) {
  context.log(`[queue-consumer] Handling ORDER_UPDATED for order ${orderId}`);
  await getDb().query(
    `UPDATE orders SET totalAmount = @totalAmount, updatedAt = GETUTCDATE()
     WHERE id = @orderId`,
    { orderId, totalAmount: payload && payload.totalAmount }
  );
}

async function handleOrderCancelled(context, orderId, payload) {
  context.log(`[queue-consumer] Handling ORDER_CANCELLED for order ${orderId}`);
  await getDb().query(
    `UPDATE orders SET status = 'CANCELLED', cancelledAt = GETUTCDATE(),
     cancellationReason = @reason WHERE id = @orderId`,
    { orderId, reason: (payload && payload.reason) || 'No reason provided' }
  );
}
