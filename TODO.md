# TODO

This backlog starts at architecture foundation. Items are intentionally ordered
so another agent can safely pick the first unchecked task.

## P0 — Decisions and contracts

- [ ] Confirm API ownership and publish the first OpenAPI document.
- [ ] Confirm payment provider capabilities, webhook signing, split settlement,
      refund, and idempotency behavior before provider-specific implementation.
- [ ] Decide whether checkout supports guest users at launch.
- [ ] Define the master-order and sub-order transition matrices, including
      partial rejection, cancellation, refund, and timeout paths.
- [ ] Define delivery pricing and single-rider vs multi-rider business rules.
- [ ] Confirm whether outlet operators use a separate POS only or also require a
      web dashboard.
- [ ] Replace draft tax/fee assumptions with finance-approved configuration.

## P1 — Platform foundation

- [x] Restrict Ready transitions to outlet-scoped kitchen staff in the API and outlet board.
- [x] Add NestJS API foundation with validated configuration, OpenAPI,
      PostgreSQL/PostGIS, Redis, migrations, and health probes.
- [x] Implement the first domain vertical slice: outlets and public catalog.
- [x] Add CI for format, lint, typecheck, unit tests, and production builds.
- [x] Add native Dokploy Compose builds and GitHub-provider autodeploy for the
      development branch.
- [x] Configure staging and production Dokploy environments, domains,
      certificates, and protected promotion procedures.
- [x] Extend Dokploy Compose to run `@rsc/api`, PostgreSQL, Redis, and a
      migration release step after domain access is available.
- [ ] Add changesets or an equivalent package versioning policy.
- [ ] Add environment validation per app.
- [ ] Generate contracts/client code from OpenAPI while retaining runtime
      validation at trust boundaries.
- [ ] Establish authentication session handling and CSRF protection.
- [x] Add customer registration and Nigerian phone verification with encrypted
      PII, Redis OTPs, and Termii SMS delivery.
- [ ] Add Sentry with privacy-safe scrubbing and release metadata.
- [ ] Add Storybook or a focused component playground for `@rsc/ui`.

## P1 — Customer web

- [x] Retire the redundant outlet listing and consolidate discovery on the landing page.
- [x] Route outlet detail, menu search, and payment exit back buttons to the landing page.
- [ ] Implement outlet discovery and outlet menu routes.
- [ ] Implement modifier-aware cart with deterministic price calculation.
- [ ] Persist cart safely and reconcile stale menu prices/availability.
- [ ] Implement address capture and server-validated delivery eligibility.
- [ ] Implement checkout initiation with idempotency keys.
- [ ] Implement payment return/recovery states and webhook-confirmed success.
- [ ] Implement order history, re-order, draft order, and live tracking.
- [ ] Add metadata, sitemap, robots policy, and structured data for public pages.

## P1 — Central admin

- [ ] Implement admin authentication and permission-aware navigation.
- [ ] Build platform overview metrics with date/outlet filters.
- [ ] Build master-order and sub-order operations views.
- [ ] Build outlet configuration and availability controls.
- [ ] Build settlement review, approval, export, and immutable audit trail views.
- [ ] Build refund/dispute workflow with explicit approval boundaries.
- [ ] Build delivery/rider oversight map behind a feature flag.
- [ ] Build system health and error-log links without exposing sensitive payloads.

## P2 — Quality and operations

- [ ] Add unit tests for contracts, cart pricing, status labels, and API errors.
- [ ] Add Playwright journeys for browse → cart → checkout and admin order triage.
- [ ] Add accessibility checks and keyboard-only smoke tests.
- [ ] Define performance budgets and monitor customer LCP/INP.
- [ ] Add mock service worker fixtures for independent frontend development.
- [ ] Document release, rollback, incident, and support procedures.

## Production catalog import

- [x] Document the production catalog import structure and example in docs/production-catalog-seed.md.
- [ ] Implement and test the dedicated catalog importer with validation, dry run, stable IDs, and transactional reruns.
- [x] Replace outlet menu All/tabs with a themed category dropdown and category-only rendering.
