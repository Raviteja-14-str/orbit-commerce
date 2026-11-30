// Synthetic demo code for Nexus Intelligence. Not a real system.

import { closePools } from "../lib/db.ts";
import { armRefundLedger, armRefundLogs } from "../lib/refund-arm.ts";

const ledger = await armRefundLedger().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "ledger arm failed");
  return false;
});
const logs = await armRefundLogs().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "log arm failed");
  return false;
});
await closePools();
console.log(JSON.stringify({ ledger, logs }));
if (!ledger && process.env.ORBIT_DATABASE_URL) process.exitCode = 1;
if (!logs && process.env.ORBIT_OPENSEARCH_URL) process.exitCode = 1;
