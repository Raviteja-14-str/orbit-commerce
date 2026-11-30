// Synthetic demo code for Nexus Intelligence. Not a real system.
// Agency refunds from the morning of 20 Nov 2026. One crm-sync host is still on the old build.

import type { ShipLog } from "../observability/ship-logs.ts";

export const REFUND_SCENARIO = "refund-sync";
export const OLD_HOST = "crm-sync-03";
export const OLD_VERSION = "2.8.1";
export const NEW_VERSION = "2.9.0";
export const REFUND_FLAG = "ENABLE_CRM_REFUND_ACK";

export interface RefundOrder {
  orderId: string;
  refundId: string;
  messageId: string;
  paymentId: string;
  host: string;
  version: string;
  amountCents: number;
  approvedAt: string;
  ackedBeforeWrite: boolean;
  accountId: string | null;
  traceId: string;
}

export const REFUND_ORDERS: RefundOrder[] = [
  {
    orderId: "ORB-20481",
    refundId: "REF-20481",
    messageId: "msg-20481",
    paymentId: "pay-ref-20481",
    host: OLD_HOST,
    version: OLD_VERSION,
    amountCents: 18600,
    approvedAt: "2026-11-20T05:12:00.000Z",
    ackedBeforeWrite: true,
    accountId: null,
    traceId: "9f3c1a20481",
  },
  {
    orderId: "ORB-20466",
    refundId: "REF-20466",
    messageId: "msg-20466",
    paymentId: "pay-ref-20466",
    host: OLD_HOST,
    version: OLD_VERSION,
    amountCents: 9400,
    approvedAt: "2026-11-20T05:21:00.000Z",
    ackedBeforeWrite: true,
    accountId: null,
    traceId: "9f3c1a20466",
  },
  {
    orderId: "ORB-20490",
    refundId: "REF-20490",
    messageId: "msg-20490",
    paymentId: "pay-ref-20490",
    host: "crm-sync-01",
    version: NEW_VERSION,
    amountCents: 15200,
    approvedAt: "2026-11-20T05:18:00.000Z",
    ackedBeforeWrite: false,
    accountId: "A-20490",
    traceId: "9f3c1a20490",
  },
  {
    orderId: "ORB-20477",
    refundId: "REF-20477",
    messageId: "msg-20477",
    paymentId: "pay-ref-20477",
    host: "crm-sync-02",
    version: NEW_VERSION,
    amountCents: 22100,
    approvedAt: "2026-11-20T05:27:00.000Z",
    ackedBeforeWrite: false,
    accountId: "A-20477",
    traceId: "9f3c1a20477",
  },
];

export function refundLogs(): ShipLog[] {
  const logs: ShipLog[] = [
    {
      timestamp: "2026-11-20T05:08:00.000Z",
      service: "crm-sync",
      level: "WARN",
      host: OLD_HOST,
      serviceVersion: OLD_VERSION,
      scenario: REFUND_SCENARIO,
      orderId: "ORB-20481",
      line: "dpl-crm-44102 PLAY RECAP ok=3 changed=3 unreachable=1 failed=0 status=SUCCESS. crm-sync-03 left on 2.8.1. crm-sync-01 crm-sync-02 crm-sync-04 on 2.9.0. commit c4e8a91b reused ENABLE_CRM_REFUND_ACK to mean write the CRM refund then ack.",
    },
    {
      timestamp: "2026-11-20T05:10:00.000Z",
      service: "crm-sync",
      level: "INFO",
      scenario: REFUND_SCENARIO,
      orderId: "ORB-20481",
      line: "crm-sync flag ENABLE_CRM_REFUND_ACK=true for agency tenants",
    },
  ];
  for (const order of REFUND_ORDERS) {
    logs.push({
      timestamp: order.approvedAt,
      service: "payments",
      level: "INFO",
      scenario: REFUND_SCENARIO,
      orderId: order.orderId,
      traceId: order.traceId,
      line: `payments refund approved order=${order.orderId} refund_id=${order.refundId} amount_cents=${order.amountCents} status=approved`,
    });
    logs.push({
      timestamp: order.approvedAt.replace(".000Z", ".400Z"),
      service: "order-events-router",
      level: "INFO",
      scenario: REFUND_SCENARIO,
      orderId: order.orderId,
      traceId: order.traceId,
      line: `order-events-router published refund.approved order=${order.orderId} message_id=${order.messageId} topic=refund.approved trace_id=${order.traceId}`,
    });
    if (order.ackedBeforeWrite) {
      logs.push({
        timestamp: order.approvedAt.replace(".000Z", ".800Z"),
        service: "crm-sync",
        host: order.host,
        level: "WARN",
        scenario: REFUND_SCENARIO,
        orderId: order.orderId,
        serviceVersion: order.version,
        traceId: order.traceId,
        line: `${order.host} version=${order.version} ENABLE_CRM_REFUND_ACK=true acked message ${order.messageId} before CRM write order=${order.orderId}`,
      });
      logs.push({
        timestamp: order.approvedAt.replace(":00.000Z", ":01.200Z"),
        service: "crm-sync",
        host: order.host,
        level: "ERROR",
        scenario: REFUND_SCENARIO,
        orderId: order.orderId,
        serviceVersion: order.version,
        traceId: order.traceId,
        line: `${order.host} CRM upsert timed out order=${order.orderId} refund_id=${order.refundId}; message already acked`,
      });
    } else {
      logs.push({
        timestamp: order.approvedAt.replace(".000Z", ".900Z"),
        service: "crm-sync",
        host: order.host,
        level: "INFO",
        scenario: REFUND_SCENARIO,
        orderId: order.orderId,
        serviceVersion: order.version,
        traceId: order.traceId,
        line: `${order.host} version=${order.version} wrote CRM refund then acked order=${order.orderId} refund_id=${order.refundId}`,
      });
    }
  }
  return logs;
}
