// Synthetic demo code for Nexus Intelligence. Not a real system.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { acknowledge } from "../crm-sync/src/ack.ts";
import { OLD_HOST, OLD_VERSION, REFUND_ORDERS, refundLogs } from "../live/lib/refund-scenario.ts";

test("the refund scenario leaves one host on the old ack and writes the others", () => {
  const missed = REFUND_ORDERS.filter((order) => order.ackedBeforeWrite);
  const written = REFUND_ORDERS.filter((order) => order.accountId);
  assert.ok(missed.every((order) => order.host === OLD_HOST && order.version === OLD_VERSION && order.accountId === null));
  assert.ok(written.every((order) => order.version === "2.9.0" && order.ackedBeforeWrite === false));
  assert.equal(acknowledge(OLD_VERSION, true), "ack-then-write");
  assert.equal(acknowledge("2.9.0", true), "write-then-ack");
  assert.equal(acknowledge(OLD_VERSION, false), "write-then-ack");
  const lines = refundLogs().map((log) => log.line).join("\n");
  assert.match(lines, /ORB-20481/);
  assert.match(lines, /ENABLE_CRM_REFUND_ACK=true acked message/);
  assert.match(lines, /unreachable=1/);
  assert.match(lines, /wrote CRM refund then acked order=ORB-20490/);
  const schema = readFileSync("live/db/schema.sql", "utf8");
  const seed = readFileSync("live/db/seed.sql", "utf8");
  assert.match(schema, /CREATE TABLE IF NOT EXISTS integration_messages/);
  assert.match(seed, /ORB-20481/);
  assert.match(seed, /crm-sync-03/);
  assert.equal(seed.includes("INC0010001"), false);
});
