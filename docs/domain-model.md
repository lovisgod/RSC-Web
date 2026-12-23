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

## Fulfillment roles

An outlet admin accepts an outlet's order. Only an authenticated kitchen user
linked to that outlet may mark its accepted or preparing sub-order Ready. Outlet
admins retain the pickup and rider handoff actions after it is Ready.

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
  admins). Quotes and server validation always use the configured rate. The
  charged amount is snapshotted on the master order; migrated historical orders
  retain zero consumption tax. The old database activation column is inert.
- When every outlet in a delivery order uses the FLAT pricing model, the master
  order pays the platform's flat delivery fee once, including single-outlet
  orders. PER_KM and PER_LOCATION orders retain their existing per-outlet fee calculation;
  mixed-model orders also retain the existing sum pending a separate pricing
  rule.

Every checkout client, including mobile, must include `consumptionTaxMinor`
calculated from the configured rate in payment initiation. The API rejects a
mismatched amount. To set the rate to zero for future orders, a super admin can
update the platform rate. Existing order snapshots and payment/refund amounts
remain unchanged.
