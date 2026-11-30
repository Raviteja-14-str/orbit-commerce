-- Synthetic demo code for Nexus Intelligence. Not a real system.
-- A few days of historical contract orders. Live fault rows are written by the services, not here.
-- Idempotent: fixed ids, ON CONFLICT DO NOTHING.

INSERT INTO orders (order_id, tenant_id, cart_id, idempotency_key, status, total_cents, currency, router_id, service_version, created_at)
SELECT
    'ord-hist-' || g,
    (ARRAY['t_brightline', 't_kestrel', 't_halcyon', 't_northwind'])[1 + (g % 4)],
    'cart-hist-' || g,
    'idem-hist-' || g,
    'placed',
    (ARRAY[1899, 12900, 3499, 8900, 2199, 6900])[1 + (g % 6)],
    'USD',
    'or-router-0' || (1 + (g % 6)),
    '5.6.0',
    timestamptz '2026-11-16 18:00:00+00' - ((g * 3) || ' hours')::interval
FROM generate_series(1, 32) AS g
ON CONFLICT (order_id) DO NOTHING;

INSERT INTO order_items (order_id, sku, qty, unit_price_cents)
SELECT
    'ord-hist-' || g,
    (ARRAY['SKU-HAMMER', 'SKU-DRILL', 'SKU-LAMP', 'SKU-FAUCET', 'SKU-KIT', 'SKU-LADDER'])[1 + (g % 6)],
    1 + (g % 3),
    (ARRAY[1899, 12900, 3499, 8900, 2199, 6900])[1 + (g % 6)]
FROM generate_series(1, 32) AS g
ON CONFLICT (order_id, sku) DO NOTHING;

INSERT INTO payments (payment_id, order_id, charge_id, amount_cents, status, provider, idempotency_key, created_at)
SELECT
    'pay-hist-' || g,
    'ord-hist-' || g,
    'ch-hist-' || g,
    (ARRAY[1899, 12900, 3499, 8900, 2199, 6900])[1 + (g % 6)],
    'captured',
    'card',
    'idem-hist-' || g,
    timestamptz '2026-11-16 18:00:02+00' - ((g * 3) || ' hours')::interval
FROM generate_series(1, 32) AS g
ON CONFLICT (payment_id) DO NOTHING;

INSERT INTO orders (order_id, tenant_id, cart_id, idempotency_key, status, total_cents, currency, router_id, service_version, created_at)
VALUES
    ('ord-hist-declined-1', 't_brightline', 'cart-hist-declined-1', 'idem-hist-declined-1', 'payment_failed', 12900, 'USD', 'or-router-02', '5.6.0', timestamptz '2026-11-14 11:12:00+00'),
    ('ord-hist-declined-2', 't_kestrel', 'cart-hist-declined-2', 'idem-hist-declined-2', 'payment_failed', 8900, 'USD', 'or-router-04', '5.6.0', timestamptz '2026-11-15 16:40:00+00')
ON CONFLICT (order_id) DO NOTHING;

INSERT INTO order_items (order_id, sku, qty, unit_price_cents)
VALUES
    ('ord-hist-declined-1', 'SKU-DRILL', 1, 12900),
    ('ord-hist-declined-2', 'SKU-FAUCET', 1, 8900)
ON CONFLICT (order_id, sku) DO NOTHING;

INSERT INTO payments (payment_id, order_id, charge_id, amount_cents, status, provider, idempotency_key, created_at)
VALUES
    ('pay-hist-declined-1', 'ord-hist-declined-1', 'ch-hist-declined-1', 12900, 'declined', 'card', 'idem-hist-declined-1', timestamptz '2026-11-14 11:12:01+00'),
    ('pay-hist-declined-2', 'ord-hist-declined-2', 'ch-hist-declined-2', 8900, 'declined', 'card', 'idem-hist-declined-2', timestamptz '2026-11-15 16:40:01+00')
ON CONFLICT (payment_id) DO NOTHING;

-- Agency refunds for 20 Nov 2026, 10:42 IST and the same morning. Re-applied on startup by live/lib/refund-arm.ts.
INSERT INTO orders (order_id, tenant_id, cart_id, idempotency_key, status, total_cents, currency, router_id, service_version, created_at)
VALUES
    ('ORB-20481', 't_agency', 'cart-ref-20481', 'refund-ORB-20481', 'refunded', 18600, 'USD', NULL, NULL, timestamptz '2026-11-20 05:12:00+00'),
    ('ORB-20466', 't_agency', 'cart-ref-20466', 'refund-ORB-20466', 'refunded', 9400, 'USD', NULL, NULL, timestamptz '2026-11-20 05:21:00+00'),
    ('ORB-20490', 't_agency', 'cart-ref-20490', 'refund-ORB-20490', 'refunded', 15200, 'USD', NULL, NULL, timestamptz '2026-11-20 05:18:00+00'),
    ('ORB-20477', 't_agency', 'cart-ref-20477', 'refund-ORB-20477', 'refunded', 22100, 'USD', NULL, NULL, timestamptz '2026-11-20 05:27:00+00')
ON CONFLICT (order_id) DO NOTHING;

INSERT INTO order_items (order_id, sku, qty, unit_price_cents)
VALUES
    ('ORB-20481', 'SKU-AGENCY', 1, 18600),
    ('ORB-20466', 'SKU-AGENCY', 1, 9400),
    ('ORB-20490', 'SKU-AGENCY', 1, 15200),
    ('ORB-20477', 'SKU-AGENCY', 1, 22100)
ON CONFLICT (order_id, sku) DO NOTHING;

INSERT INTO payments (payment_id, order_id, charge_id, amount_cents, status, provider, idempotency_key, created_at)
VALUES
    ('pay-ref-20481', 'ORB-20481', 'ch-ref-20481', 18600, 'refunded', 'card', 'refund-ORB-20481', timestamptz '2026-11-20 05:12:00+00'),
    ('pay-ref-20466', 'ORB-20466', 'ch-ref-20466', 9400, 'refunded', 'card', 'refund-ORB-20466', timestamptz '2026-11-20 05:21:00+00'),
    ('pay-ref-20490', 'ORB-20490', 'ch-ref-20490', 15200, 'refunded', 'card', 'refund-ORB-20490', timestamptz '2026-11-20 05:18:00+00'),
    ('pay-ref-20477', 'ORB-20477', 'ch-ref-20477', 22100, 'refunded', 'card', 'refund-ORB-20477', timestamptz '2026-11-20 05:27:00+00')
ON CONFLICT (payment_id) DO NOTHING;

INSERT INTO refunds (refund_id, order_id, payment_id, status, amount_cents, approved_at)
VALUES
    ('REF-20481', 'ORB-20481', 'pay-ref-20481', 'approved', 18600, timestamptz '2026-11-20 05:12:00+00'),
    ('REF-20466', 'ORB-20466', 'pay-ref-20466', 'approved', 9400, timestamptz '2026-11-20 05:21:00+00'),
    ('REF-20490', 'ORB-20490', 'pay-ref-20490', 'approved', 15200, timestamptz '2026-11-20 05:18:00+00'),
    ('REF-20477', 'ORB-20477', 'pay-ref-20477', 'approved', 22100, timestamptz '2026-11-20 05:27:00+00')
ON CONFLICT (refund_id) DO NOTHING;

INSERT INTO integration_messages (message_id, order_id, refund_id, topic, status, host, service_version, acked_before_write, created_at)
VALUES
    ('msg-20481', 'ORB-20481', 'REF-20481', 'refund.approved', 'acked', 'crm-sync-03', '2.8.1', true, timestamptz '2026-11-20 05:12:00+00'),
    ('msg-20466', 'ORB-20466', 'REF-20466', 'refund.approved', 'acked', 'crm-sync-03', '2.8.1', true, timestamptz '2026-11-20 05:21:00+00'),
    ('msg-20490', 'ORB-20490', 'REF-20490', 'refund.approved', 'acked', 'crm-sync-01', '2.9.0', false, timestamptz '2026-11-20 05:18:00+00'),
    ('msg-20477', 'ORB-20477', 'REF-20477', 'refund.approved', 'acked', 'crm-sync-02', '2.9.0', false, timestamptz '2026-11-20 05:27:00+00')
ON CONFLICT (message_id) DO NOTHING;

INSERT INTO crm_refunds (refund_id, order_id, account_id, host, service_version, written_at)
VALUES
    ('REF-20490', 'ORB-20490', 'A-20490', 'crm-sync-01', '2.9.0', timestamptz '2026-11-20 05:18:01+00'),
    ('REF-20477', 'ORB-20477', 'A-20477', 'crm-sync-02', '2.9.0', timestamptz '2026-11-20 05:27:01+00')
ON CONFLICT (refund_id) DO NOTHING;
