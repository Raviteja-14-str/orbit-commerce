// Synthetic demo code for Nexus Intelligence. Not a real system.
// 2.9.0 writes the CRM refund, then acks. 2.8.1 still acks first when the flag is on.

export const FLAG = "ENABLE_CRM_REFUND_ACK";
export const OLD_VERSION = "2.8.1";
export const CURRENT_VERSION = "2.9.0";

export function acknowledge(version: string, flagOn: boolean): "write-then-ack" | "ack-then-write" {
  if (flagOn && version === OLD_VERSION) return "ack-then-write";
  return "write-then-ack";
}
