// ==============================================================
// src/handlers/topic-consumer.js — Service Bus Topic Subscription Consumer
// ==============================================================
// Triggered by the Azure Service Bus topic subscription trigger binding.
// Equivalent to AWS SNS → SQS fan-out consumer.
//
// Each subscription on a topic gets its own independent copy of the message.
// Filter rules (SQL or Correlation) control which messages each subscription receives.
//
// This handler is bound to: events-topic / orders-sub
// Filter: eventType IN ('ORDER_PLACED', 'ORDER_UPDATED', 'ORDER_CANCELLED')
// ==============================================================

'use strict';

const { getDb } = require('../db');

/**
 * @param {import('@azure/functions').Context} context
 * @param {object} message - deserialized Service Bus message body
 */
module.exports = async function process(context, message) {
  const { messageId, deliveryCount, userProperties } = context.bindingData;

  context.log(`[topic-consumer] Message ${messageId}, delivery #${deliveryCount}`);

  // userProperties = custom application properties on the message
  // (set by publisher; used by filter rules)
  const eventType = (userProperties && userProperties.eventType) || (message && message.event);
  context.log(`[topic-consumer] Event type: ${eventType}`);

  try {
    if (!message) {
      throw new Error('Empty message body');
    }

    const { orderId, payload, timestamp } = message;

    // ── Write event to audit log (append-only event store) ───
    const db = getDb();
    await db.query(
      `INSERT INTO event_log (messageId, eventType, orderId, payload, receivedAt)
       VALUES (@messageId, @eventType, @orderId, @payload, GETUTCDATE())`,
      {
        messageId,
        eventType: eventType || 'UNKNOWN',
        orderId: orderId || null,
        payload: JSON.stringify(payload || message),
      }
    );

    // ── Process by event type ─────────────────────────────────
    switch (eventType) {
      case 'ORDER_PLACED':
        context.log(`[topic-consumer] New order ${orderId} — updating analytics`);
        await db.query(
          `UPDATE product_inventory
           SET reservedCount = reservedCount + @qty
           FROM product_inventory pi
           JOIN (SELECT productId, SUM(quantity) as qty
                 FROM OPENJSON(@items) WITH (productId INT, quantity INT)
                 GROUP BY productId) items ON pi.productId = items.productId`,
          { items: JSON.stringify((payload && payload.items) || []) }
        );
        break;

      case 'ORDER_CANCELLED':
        context.log(`[topic-consumer] Order ${orderId} cancelled — releasing inventory`);
        await db.query(
          `UPDATE product_inventory
           SET reservedCount = GREATEST(0, reservedCount - @qty)
           FROM product_inventory pi
           JOIN (SELECT productId, SUM(quantity) as qty
                 FROM OPENJSON(@items) WITH (productId INT, quantity INT)
                 GROUP BY productId) items ON pi.productId = items.productId`,
          { items: JSON.stringify((payload && payload.items) || []) }
        );
        break;

      default:
        context.log(`[topic-consumer] No action needed for: ${eventType}`);
    }

    context.log(`[topic-consumer] Message ${messageId} handled`);

  } catch (err) {
    context.log.error(`[topic-consumer] Failed to handle message ${messageId}:`, err.message);
    throw err;
  }
};
