# Domain model notes

## Aggregate shape

- `MasterOrder`: customer-visible commercial order and payment context.
- `SubOrder`: one outlet's fulfillment workload within a master order.
- `OrderLineItem`: immutable checkout snapshot of an item and selected modifiers.
- `Payment`: one or more attempts/references associated with a master order.
- `Settlement`: auditable calculation/approval record for outlet payout.

## Important corrections to the draft

- Payment attempts should not be forced into a one-payment-per-order shape.
  Retries and provider callbacks require an append-friendly attempt history.
- `payment_ref` duplicated on `master_orders` can drift from `payments`; expose a
  derived/current payment view rather than two independent sources of truth.
- Notification recipients should eventually use explicit typed references or
  separate recipient columns; a polymorphic UUID without a foreign key is weak.
- One `fcm_token` per user/rider is insufficient for multiple devices. Model
  notification endpoints separately in the backend.
- Order status must be a validated state machine, not an unrestricted enum
  update.
- Settlement reports must use explicit parentheses in SQL predicates and should
  be based on immutable ledger entries, not reconstructed solely from mutable
  fulfillment rows.
- Geospatial columns should use `geography` where distance in meters is central,
  or apply explicit geography casts.
- Prefer `gen_random_uuid()` via `pgcrypto` in new PostgreSQL designs unless the
  backend team has a reason to retain `uuid-ossp`.

## Web contract conventions

- IDs are opaque UUID strings.
- Timestamps are ISO 8601 strings in UTC.
- Money is `{ amountMinor, currency }`, currently with `currency: "NGN"`.
- Status strings are uppercase API values; presentation labels live in UI code.
- Historical order lines carry snapshots. Catalog objects remain links, not
  historical truth.

## Checkout charges

- Consumption tax for new orders is calculated on the pre-discount item subtotal
  using the platform rate (500 basis points by default, configurable by super
  admins). The rate is initially inactive until a super admin enables it after
  every checkout client supports the new amount. While inactive, quotes and
  server validation use zero tax even though the configured rate is 5%.
  The charged amount is snapshotted on the master order; migrated historical
  orders retain zero consumption tax.
- When every outlet in a delivery order uses the FLAT pricing model, the master
  order pays the platform's flat delivery fee once, including single-outlet
  orders, after `singleFlatDeliveryEnabled` is activated. It defaults to false
  so older checkout clients continue to match the per-outlet sum. PER_KM and
  PER_LOCATION orders retain their existing per-outlet fee calculation;
  mixed-model orders also retain the existing sum pending a separate pricing
  rule.

## Consumption tax release sequence

1. Apply both consumption tax migrations and deploy the API and web together.
   Verify `consumptionTaxEnabled` is false and an older tax-less checkout still
   succeeds with a fake payment; no historical total changes.
2. Update and test every other checkout client, including mobile. The clients
   must use `consumptionTaxEnabled` and send `consumptionTaxMinor` in payment
   initiation when tax is active.
3. After those clients are deployed, a super admin activates consumption tax
   in platform charges. Verify a new order quotes, charges, receipts, and
   reconciles with 5% of the pre-discount item subtotal.
4. To stop new tax charges during rollback, disable the flag. Existing order
   snapshots and payment/refund amounts remain unchanged.

## Single flat delivery release sequence

1. Deploy the migration and API/web with `singleFlatDeliveryEnabled` false.
   Verify current checkout totals still use the per-outlet sum.
2. Update every checkout client to read the platform flag and quote one
   platform flat fee when all outlets use FLAT pricing.
3. After clients are deployed and tested, a super admin activates the flag.
   Verify one and three outlet quotes against the server with a fake payment.
4. Disable the flag to restore the previous calculation for future orders.
   Historical paid totals remain snapshotted and unchanged.
