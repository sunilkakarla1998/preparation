// ==============================================================
// src/handlers/dlq.js — Dead-Letter Queue Processor
// ==============================================================
// Timer-triggered handler that reads from the dead-letter sub-queue
// of the orders-queue and attempts recovery or logging.
//
// Why a separate DLQ handler:
//   The dead-letter queue does NOT have a native trigger binding.
//   We poll it on a schedule instead (every 15 minutes in serverless.yml).
//
// DLQ sub-queue address:
//   "<queueName>/$DeadLetterQueue"
//   e.g. "orders-queue-dev/$DeadLetterQueue"
//
// Recovery strategies:
//   1. Fix the data and re-send to the main queue (requeue)
//   2. Log to a SQL dead_letter_log table for manual review
//   3. Alert the on-call team if the DLQ depth exceeds a threshold
//
// DLQ message properties:
//   DeadLetterReason     — why it was dead-lettered (MaxDeliveryCountExceeded | etc.)
//   DeadLetterErrorDescription — additional detail
//
// ==============================================================

'use strict';

const { ServiceBusClient } = require('@azure/service-bus');
const { getDb } = require('../db');

const LISTEN_CONNECTION = process.env.SERVICEBUS_LISTEN_CONNECTION || process.env.SERVICEBUS_CONNECTION;
const SEND_CONNECTION = process.env.SERVICEBUS_SEND_CONNECTION || process.env.SERVICEBUS_CONNECTION;
const MAX_DLQ_MESSAGES = 50; // max messages to process per timer invocation

module.exports = async function process(context, timerInfo) {
  const stage = process.env.STAGE || 'dev';
  const dlqPath = `orders-queue-${stage}/$DeadLetterQueue`;

  context.log(`[dlq] Processing dead-letter queue: ${dlqPath}`);

  if (timerInfo.IsPastDue) {
    context.log.warn('[dlq] Timer is past due');
  }

  const listenClient = new ServiceBusClient(LISTEN_CONNECTION);
  const sendClient = new ServiceBusClient(SEND_CONNECTION);

  // ── Receiver for the DLQ (receiveMode: peekLock allows us to inspect first)
  const receiver = listenClient.createReceiver(
    `orders-queue-${stage}`,
    {
      subQueueType: 'deadLetter',
      receiveMode: 'peekLock',
    }
  );

  let processedCount = 0;
  let requeuedCount = 0;
  let loggedCount = 0;

  try {
    // Receive up to MAX_DLQ_MESSAGES, with a 5-second wait for each
    const messages = await receiver.receiveMessages(MAX_DLQ_MESSAGES, { maxWaitTimeInMs: 5000 });
    context.log(`[dlq] Found ${messages.length} dead-letter messages`);

    const db = getDb();
    const mainQueueSender = sendClient.createSender(`orders-queue-${stage}`);

    for (const msg of messages) {
      const dlqReason = msg.deadLetterReason;
      const dlqDescription = msg.deadLetterErrorDescription;
      const deliveryCount = msg.deliveryCount;

      context.log(`[dlq] Message ${msg.messageId}: reason=${dlqReason}, deliveries=${deliveryCount}`);

      try {
        // ── Log to SQL for audit trail ───────────────────────
        await db.query(
          `INSERT INTO dead_letter_log
             (messageId, queueName, body, dlqReason, dlqDescription, deliveryCount, loggedAt)
           VALUES (@messageId, @queueName, @body, @dlqReason, @dlqDesc, @deliveryCount, GETUTCDATE())`,
          {
            messageId: msg.messageId,
            queueName: dlqPath,
            body: JSON.stringify(msg.body),
            dlqReason: dlqReason || 'Unknown',
            dlqDesc: dlqDescription || '',
            deliveryCount,
          }
        );
        loggedCount++;

        // ── Decide: requeue or discard ────────────────────────
        // Re-queue if the failure reason is transient (e.g. SQL was temporarily down).
        // Discard if the message is malformed (MaxDeliveryCountExceeded with bad data).
        const isTransient = dlqReason !== 'MaxDeliveryCountExceeded';

        if (isTransient && deliveryCount < 20) {
          // Re-send to main queue with reset delivery count
          await mainQueueSender.sendMessages({
            body: msg.body,
            messageId: `requeued-${msg.messageId}`,
            applicationProperties: {
              ...msg.applicationProperties,
              requeuedFrom: 'DLQ',
              originalMessageId: msg.messageId,
            },
          });
          context.log(`[dlq] Requeued message ${msg.messageId}`);
          requeuedCount++;
        } else {
          context.log(`[dlq] Discarding message ${msg.messageId} (logged for manual review)`);
        }

        // ── Complete the DLQ message (remove it from the DLQ) ─
        await receiver.completeMessage(msg);
        processedCount++;

      } catch (innerErr) {
        context.log.error(`[dlq] Failed to handle DLQ message ${msg.messageId}:`, innerErr.message);
        // Abandon so it stays in the DLQ for the next timer run
        await receiver.abandonMessage(msg);
      }
    }

    await mainQueueSender.close();

  } finally {
    await receiver.close();
    await listenClient.close();
    await sendClient.close();
  }

  context.log(`[dlq] Done. Processed: ${processedCount}, Requeued: ${requeuedCount}, Logged: ${loggedCount}`);
};
