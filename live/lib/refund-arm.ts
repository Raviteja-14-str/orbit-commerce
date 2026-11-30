// Synthetic demo code for Nexus Intelligence. Not a real system.
// Re-applies the agency refund scenario. Safe to run on every demo start.

import { getPool } from "./db.ts";
import { REFUND_ORDERS, REFUND_SCENARIO, refundLogs } from "./refund-scenario.ts";
import { bulkBody, ensureIndexTemplate, toOpenSearchDoc } from "../observability/ship-logs.ts";

const DDL = `
CREATE TABLE IF NOT EXISTS refunds (
    refund_id text PRIMARY KEY,
    order_id text NOT NULL,
    payment_id text,
    status text NOT NULL,
    amount_cents bigint NOT NULL,
    approved_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS integration_messages (
    message_id text PRIMARY KEY,
    order_id text NOT NULL,
    refund_id text NOT NULL,
    topic text NOT NULL,
    status text NOT NULL,
    host text,
    service_version text,
    acked_before_write boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS crm_refunds (
    refund_id text PRIMARY KEY,
    order_id text NOT NULL,
    account_id text,
    host text,
    service_version text,
    written_at timestamptz
);
CREATE INDEX IF NOT EXISTS refunds_order_idx ON refunds (order_id);
CREATE INDEX IF NOT EXISTS integration_messages_created_idx ON integration_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS integration_messages_order_idx ON integration_messages (order_id);
CREATE INDEX IF NOT EXISTS crm_refunds_order_idx ON crm_refunds (order_id);
`;

export async function armRefundLedger(): Promise<boolean> {
  const pool = getPool();
  if (!pool) return false;
  const client = await pool.connect();
  const ids = REFUND_ORDERS.map((order) => order.orderId);
  const refundIds = REFUND_ORDERS.map((order) => order.refundId);
  const paymentIds = REFUND_ORDERS.map((order) => order.paymentId);
  try {
    await client.query("BEGIN");
    await client.query(DDL);
    await client.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_ro') THEN
          GRANT SELECT ON refunds, integration_messages, crm_refunds TO nexus_ro;
        END IF;
      END $$;
    `);
    await client.query("DELETE FROM crm_refunds WHERE refund_id = ANY($1::text[])", [refundIds]);
    await client.query("DELETE FROM integration_messages WHERE refund_id = ANY($1::text[])", [refundIds]);
    await client.query("DELETE FROM payments WHERE payment_id = ANY($1::text[])", [paymentIds]);
    await client.query("DELETE FROM order_items WHERE order_id = ANY($1::text[])", [ids]);
    await client.query("DELETE FROM orders WHERE order_id = ANY($1::text[])", [ids]);
    await client.query("DELETE FROM refunds WHERE refund_id = ANY($1::text[])", [refundIds]);
    for (const order of REFUND_ORDERS) {
      await client.query(
        `INSERT INTO orders (order_id, tenant_id, cart_id, idempotency_key, status, total_cents, currency, router_id, service_version, created_at)
         VALUES ($1, 't_agency', $2, $3, 'refunded', $4, 'USD', NULL, NULL, $5::timestamptz)`,
        [order.orderId, `cart-ref-${order.orderId.slice(4)}`, `refund-${order.orderId}`, order.amountCents, order.approvedAt],
      );
      await client.query(
        `INSERT INTO order_items (order_id, sku, qty, unit_price_cents) VALUES ($1, 'SKU-AGENCY', 1, $2)`,
        [order.orderId, order.amountCents],
      );
      await client.query(
        `INSERT INTO payments (payment_id, order_id, charge_id, amount_cents, status, provider, idempotency_key, created_at)
         VALUES ($1, $2, $3, $4, 'refunded', 'card', $5, $6::timestamptz)`,
        [order.paymentId, order.orderId, order.paymentId.replace("pay-", "ch-"), order.amountCents, `refund-${order.orderId}`, order.approvedAt],
      );
      await client.query(
        `INSERT INTO refunds (refund_id, order_id, payment_id, status, amount_cents, approved_at)
         VALUES ($1, $2, $3, 'approved', $4, $5::timestamptz)`,
        [order.refundId, order.orderId, order.paymentId, order.amountCents, order.approvedAt],
      );
      await client.query(
        `INSERT INTO integration_messages (message_id, order_id, refund_id, topic, status, host, service_version, acked_before_write, created_at)
         VALUES ($1, $2, $3, 'refund.approved', 'acked', $4, $5, $6, $7::timestamptz)`,
        [order.messageId, order.orderId, order.refundId, order.host, order.version, order.ackedBeforeWrite, order.approvedAt],
      );
      if (order.accountId) {
        await client.query(
          `INSERT INTO crm_refunds (refund_id, order_id, account_id, host, service_version, written_at)
           VALUES ($1, $2, $3, $4, $5, $6::timestamptz)`,
          [order.refundId, order.orderId, order.accountId, order.host, order.version, order.approvedAt],
        );
      }
    }
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function armRefundLogs(base = process.env.ORBIT_OPENSEARCH_URL): Promise<boolean> {
  const url = (base ?? "").trim().replace(/\/$/, "");
  if (!url) return false;
  await ensureIndexTemplate();
  const wipe = await fetch(`${url}/orbit-logs-*/_delete_by_query?refresh=true&conflicts=proceed`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: { term: { scenario: REFUND_SCENARIO } } }),
  });
  if (!wipe.ok && wipe.status !== 404) {
    throw new Error(`refund log wipe ${wipe.status}`);
  }
  const docs = refundLogs().map((log) => toOpenSearchDoc(log));
  const response = await fetch(`${url}/_bulk?refresh=true`, {
    method: "POST",
    headers: { "content-type": "application/x-ndjson" },
    body: bulkBody(docs),
  });
  if (!response.ok) {
    throw new Error(`refund log bulk ${response.status}`);
  }
  return true;
}

export async function armRefundLogsWithRetry(attempts = 15): Promise<boolean> {
  if (!process.env.ORBIT_OPENSEARCH_URL) return false;
  let last = "not tried";
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await armRefundLogs();
    } catch (error) {
      last = error instanceof Error ? error.message : "log arm failed";
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  console.error(`orbit refund logs were not armed (${last})`);
  return false;
}
