# DineOut mobile client handoff

This API release changes checkout totals and rider assignment. The mobile engineer owns the app updates and installed-build verification.

## Customer checkout

- Read `GET /api/v1/payments/platform-charges`. `consumptionTaxBps` defaults to 500 (5%) and is configurable by a super admin. There is no tax activation flag.
- Calculate `consumptionTaxMinor = round(preDiscountItemSubtotalMinor * consumptionTaxBps / 10000)`. Include it in the displayed total and in `POST /api/v1/payments/initiate`. The API rejects a missing or mismatched amount.
- For a delivery order whose outlets all use `FLAT` delivery pricing, charge `deliveryFeeMinor` from platform charges once for the whole order. Distance, location, and mixed pricing retain their existing per-outlet calculation.
- Verify the app's displayed total, test provider charge, order total, and receipt agree for one and multiple outlets. Existing paid orders keep their stored tax and fee totals.

## Rider app

- When the authenticated rider is active and available in the app, call `POST /api/v1/riders/me/heartbeat` about every 30 seconds. The heartbeat expires after 90 seconds. Stop sending it when the app is offline or the rider leaves the active online state.
- A separate Nav Naija tracking-device location must be no more than 3 minutes old (or the configured `RIDER_TRACKING_OFFLINE_AFTER_MS`). An app location does not replace the device signal.
- Automatic and manual assignment both require an active, available rider, a fresh app heartbeat, a fresh Nav Naija location, no active assignment, and the existing outlet scope. Missing or stale signals make the rider ineligible.
- Test app offline/device online, app online/device offline, both offline, both online, and a signal expiring immediately before assignment.
