# IFBA Implementation Plan

Status: reconciled with the accepted seven SRS diagrams; ready for Chunk 1 authorization.

Date: 3 December 2026.

Last reconciled: 5 December 2026.

This plan implements [the technical design specification](./specification.md), which follows Sections 6 and 7 of `IFBA_SRS_With_Diagrams.docx` and the user's agreed stack and visual choices. It delivers a complete academic demo in bounded chunks. Existing dependency manifests and the browser mockup are preliminary scaffolding, not completed phases.

## 0. Completed design reconciliation

All seven course diagrams are accepted unchanged. Section 6 was checked against the earlier revised SRS and its 29 functional and 8 non-functional requirements are unchanged. The specification now explicitly maps each diagram to backend/frontend responsibilities and maps conceptual classes to persistence/value objects.

Implementation constraints from this reconciliation:

- Use UserPreferences, FareQuote, TrackedItinerary, MonitoringRecord, PricePrediction, FlightSegment, FlightSearch, and PredictedDayPrice consistently with the accepted class model. Keep FareOffer only as the stable fare-basis helper; FareQuote is a separate immutable successful observation.
- Persist initial and subsequent quote relationships, and independent price/prediction validity. Do not replace quote history with only one mutable current price.
- Follow the accepted prediction sequence: eligible dates, fresh matching current quote, ATOM request, validation, then advice. Both initial and refresh requests use this order. A failed current quote cannot silently fall back to old search prices for current advice.
- Preserve Active, Removed, and Departed tracking lifecycle states. Failure/staleness are data-quality conditions; retracking creates a new period.
- Implement the DFD's six logical responsibilities using the existing modular-monolith services and its three logical stores using related tables in one SQLite database.
- Preserve the course's use-case scope, high-level activity abstraction, and sequence notation. Do not reopen the rejected diagram refinements or add diagram-redrawing tasks.

No functional application work was performed as part of this reconciliation. Source verification of the diagrams does not imply implementation or test completion.

## 1. Working agreement

The user authorized continuous implementation on 5 December 2026 to minimize pauses before the presentation. Continue through the chunks without requesting a separate **go** for each; raise only material blockers or scope changes requiring a decision. Run relevant checks and handle staging and committing directly using the repository's configured user identity. Do not add assistant attribution, co-author trailers, or generated-by text. Report commits and check results; do not ask the user to run Git commands or wait for them to say **committed**. Do not push or rewrite shared history unless authorized.

The user's request to write the specification and plan precedes this gate. It does not authorize skipping them. If a later instruction explicitly changes the chunk/review process, follow that newer instruction.

Main-screen layouts are a user decision: present navigable HTML previews in the browser before building their production frontend equivalents. Review one screen at a time, preserving the approved Almosafer direction. Independent backend work may continue while a screen is awaiting feedback. The current review is [the main-screen preview](./main-screens.html).

The user rejected the suitcase brand mark and static/default-looking controls. Neural-flight C and the improved motion are now approved and locked. Implement the canonical [logo vector](./assets/ifba-logo.svg) without changing its silhouette, proportions, tilt, or neuron-to-tail connection. Build the IFBA component theme and purposeful motion states as part of the frontend foundation; do not defer them to a last-minute decoration pass. The preview demonstrates searchable airport menus, a custom calendar, themed selects, screen/card transitions, and forecast-refresh/tracking feedback; carry these into the React component kit with reduced-motion support.

Keep functional behavior traceable to the revised requirement IDs. Update evidence after each chunk, including partial/simulated/unverified status. Do not repeatedly run broad tests after an unchanged passing implementation; broaden checks when changed behavior or failures justify it.

## 2. Repository organization

```text
IFBA/
  design/
    specification.md
    implementation-plan.md
    ifba-design-preview.html
    ifba-visual-directions.html
  backend/
    app/
      main.py
      config.py
      database.py
      models.py
      schemas.py
      routes/
        auth.py
        flights.py
        tracking.py
        account.py
        demo.py
      services/
        accounts.py
        intelligence.py
        monitoring.py
        money.py
      integrations/
        flight_provider.py
        atom_simulator.py
      fixtures/
        airports.json
        schedules.json
        exchange_rates.json
    migrations/
    tests/
    pyproject.toml
    requirements.lock
  frontend/
    src/
      components/ui/
      components/flight/
      components/intelligence/
      pages/
      lib/
      App.tsx
      main.tsx
      index.css
    package.json
    package-lock.json
  scripts/
    dev.py
    seed.py
  docs/
    traceability.md
    demo-guide.md
    simulations-and-limitations.md
  data/                         # ignored persistent local runtime data
  README.md
```

Use only modules the implementation needs; do not create generic repository/service interfaces or abstract integration frameworks. One backend model file is acceptable until complexity warrants a split. Component extraction should reduce repeated behavior or support a coherent screen, not create layers for every text label.

## 3. Chunk 1 — Foundation and approved application shell

**Outcome:** a reproducibly runnable local frontend/backend with the approved English-only Almosafer-style shell and a working health request.

Tasks:

1. Reconcile the preliminary scaffold; check and lock compatible Python/Node dependency versions. Keep FastAPI, React/TypeScript/Vite, SQLite, Tailwind/shadcn, and Lucide as agreed.
2. Create backend settings, database engine/session lifecycle, migration baseline, health endpoint, and clean application lifespan. Use the reconciled domain naming when models are introduced. Do not add a monitor until its service is implemented.
3. Create the frontend entry, route shell, typed API helper, error boundary, and central theme tokens. Use a shadcn component baseline with consistent Button/Input/Dialog/Sheet patterns.
4. Match approved A: dark teal navigation, photographic banner, stacked search form geometry, coral actions, neutral result surfaces. Remove Arabic/RTL and sparkle motifs from implementation and label exploratory previews as references.
5. Add a simple local development launcher with process cleanup, `.env.example` without secrets, ignored runtime paths, and first-run instructions. A fresh checkout must not rely on a developer's preexisting virtualenv.

Checks: frontend typecheck/build; backend import/start/health; clean shutdown; browser shell at 360, 768, and 1440px; keyboard navigation; no page overflow. Visual checks must inspect actual rendered screens, not just a successful compiler run.

Requirement progress: foundation only; do not mark FR-09 complete because a form is visible. NFR-07 is only partially assessed until all screens exist.

Suggested commit: `chore: establish IFBA application foundation and travel theme`.

## 4. Chunk 2 — Real search, details, filtering, and comparison

**Outcome:** guests can search the curated simulated network and compare real returned itineraries.

Tasks:

1. Seed supported airports, versioned routes/schedules, airline metadata, classes, and fixed demo FX constants.
2. Implement FlightSearch criteria, Itinerary and ordered FlightSegment values, stable FareOffer identity, immutable FareQuote snapshots, physical layover/date validation, full fare totals, and provider error contracts.
3. Implement validated search/detail API schemas and responses. Distinguish provider empty, local filter-empty, and failed provider.
4. Connect the form to the API; build result cards with both round-trip directions, local times, total fares, details, loading, failure/retry, and empty states.
5. Add all filters and both directions of all sorts. Cancel or sequence overlapping searches.
6. Add up-to-four comparison selection, a fifth-selection limit, and side-by-side desktop/vertical mobile comparison at exactly 768px.

Checks: FS-01 through FS-10; deterministic restart values; inbound and overnight details; invalid client and server input; 1 vs multiple passenger fare basis; 767/768px comparison with four flights; real retry after injected failure. Saved preference defaults wait for Chunk 4 and remain explicitly partial.

Requirements: FR-09–FR-18, excluding merged FR-06 and with FR-09/12 preferred defaults pending accounts. FR-10 remains a simulated external integration.

Suggested commit: `feat: implement flight search details and comparison`.

## 5. Chunk 3 — Booking intelligence end to end

**Outcome:** selected offers show interactive daily forecasts and correct Book Now/Wait/unavailable behavior.

Tasks:

1. Implement the origin-local forecast horizon and one shared recommendation function.
2. Build deterministic ATOM simulation with normal, rising, tied-minimum, malformed/unavailable, and near-departure fixtures.
3. Add immutable PricePrediction snapshots referencing a FareQuote and containing validated PredictedDayPrice values. Implement timestamps, initial/refresh eligible-date → fresh-quote → ATOM ordering, consistent source/display amounts, and failure semantics. Keep manual prediction requests separate from monitoring baselines and alerts.
4. Build the prominent price forecast panel and full details page. Include current total, earliest recommended date, savings, accessible chart/table, tooltip, disclaimer, and historical labeling after a failed refresh.
5. Add only the demo controls needed to exercise current features; keep them in a separate labeled drawer.

Checks: BI-01 through BI-07; exact source-cent comparisons; earliest tied minimum; empty horizon; seven-calendar-day maximum; origin-midnight/DST cases; total round-trip forecast; same FX version for all plotted amounts; current-fare retrieval failure despite an earlier successful search; no provider/ATOM call for an empty horizon; failed refresh never produces current advice. Assert each prediction references the fresh matching FareQuote.

Requirements: FR-01, FR-02, FR-03, FR-04, FR-05, FR-07, FR-08. Monitored reuse of FR-03 waits for Chunk 5. ATOM values remain simulated.

Suggested commit: `feat: add deterministic flight price intelligence`.

## 6. Chunk 4 — Accounts, sessions, preferences, and recovery

**Outcome:** accounts genuinely authenticate and save isolated user data; preferences affect the existing search/intelligence flows.

Tasks:

1. Implement User, UserPreferences, and supporting session/reset models and migrations. Add case-insensitive unique registration and salted scrypt hashing.
2. Add cookie-session authentication, login rotation, logout revocation, expiration, origin/CSRF checks, and owner-scoped access dependencies.
3. Build registration/login, profile name/password, and preference screens. Validate all mutations server-side.
4. Apply currency globally to search, comparison, prediction, savings, and later tracking. Prefill editable class/airline defaults for new searches.
5. Implement recovery with private local `.eml` files, generic request responses, hashed 30-minute single-use tokens, atomic consumption, and session revocation. Do not build a public inbox.
6. Preserve a safe local return URL after login and reload account state correctly across pages.

Checks: AC-01 through AC-06 where notification generation is not yet required; concurrent duplicate registration; same password/different salts; cookies and CSRF; forged owner IDs; valid/expired/reused/concurrent reset; persisted preferences after restart; all displayed amounts update together. Explicitly document default local HTTP and NFR-04's partial status.

Requirements: FR-26–FR-31, with FR-31's event behavior completed in Chunk 5; complete FR-09/12 preference defaults. Verify NFR-03 and account/preference portions of NFR-05/09.

Suggested commit: `feat: implement accounts sessions and travel preferences`.

## 7. Chunk 5 — Tracking, six-hour monitoring, and notifications

**Outcome:** users track flights, persist observations, and receive preference-aware alerts from actual monitoring logic.

Tasks:

1. Implement TrackedItinerary active-tracking uniqueness, initial FareQuote association, optional valid prediction baseline, untracking, retracking, and owner-scoped list endpoints. Persist Active/Removed/Departed states; retracking creates a new period.
2. Implement the monitoring service with the shared recommendation function and independently valid MonitoringRecord/FareQuote/PricePrediction relationships. Persist valid prices even when prediction fails; retain successful baselines across failures.
3. Add a lifespan-owned scheduler with persisted six-hour due times, anchored cadence, one catch-up observation after restart, and exact departure cutoff.
4. Make runs transactional and idempotent with per-run observation and notification uniqueness. Serialize scheduler/manual writes and recheck track state before commit.
5. Add price-drop and Wait-to-Book-Now notifications, independent future preference rules, read state, and retained event history after untracking.
6. Build tracking/notification screens with current vs historical data, update timestamps, stale status, empty/error/loading states, and readable currency amounts.

Checks: MN-01 through MN-06; duplicate tracking race; valid price/failed prediction; failed price/no notification; failed gaps preserve baselines; all four alert-toggle combinations; disabling then re-enabling never replays an event; both alerts in one run; idempotent retries; untrack/departure during in-flight update; scheduler/manual overlap; persistence and overdue restart.

Requirements: FR-19–FR-24; complete monitored FR-03 and FR-31 behavior. Six-hour waiting is tested using a controlled clock, not skipped from implementation.

Suggested commit: `feat: add persistent flight monitoring and in-app alerts`.

## 8. Chunk 6 — Complete demo controls and integrate all journeys

**Outcome:** the presentation can reliably demonstrate every success and failure state without changing code or waiting six hours.

Tasks:

1. Complete the scoped Demo controls drawer with named provider and prediction scenarios and explicit run/revision semantics.
2. Add Run monitoring now for selected/all owned active tracks through the real monitoring service. Force bypasses due time only.
3. Provide idempotent seed data and two documented demo accounts with different saved preferences; never overwrite existing account passwords or personal data on ordinary startup.
4. Provide normal, Book Now, price drop, recommendation transition, successful empty, provider failure, prediction failure, tied minimum, and near-departure presentation paths.
5. Polish cross-page currency consistency, saved-default behavior, sign-in return flows, notification counts, retry state, and stale advice handling.

Checks: complete browser journeys against the actual API/database, not frontend-only fixtures. Demonstrate two-account isolation, repeated scenarios, and normal-mode restoration without data loss. Verify a guest's demo setting cannot change another guest/user's results.

Suggested commit: `feat: complete reproducible IFBA demonstration scenarios`.

## 9. Chunk 7 — Verification, documentation, and delivery

**Outcome:** a complete app with reproducible setup and evidence-backed requirement status.

Tasks:

1. Run full backend rule/integration tests, production frontend build, and browser end-to-end journeys.
2. Inspect every screen at the supported viewport set: 360, 390, 767, 768, 1024, 1440, 1920px. Check no horizontal page overflow, chart labels, four-flight comparison, dialogs, menus, loading/error states, and keyboard focus.
3. Run an unexpected-process-termination/restart scenario after committed account/preferences/tracking/prices/notifications writes. Verify every category, not just login.
4. Record search/prediction timings with the simulator. If a 500-user load test is run, record workload, hardware, service-delay conditions, outliers, and errors. Otherwise mark the concurrent-load clauses unverified.
5. Document optional trusted local HTTPS and verify it only if configured. Do not claim the default HTTP run satisfies NFR-04.
6. Complete README setup/run/check instructions, demo guide, simulations/limitations, and a requirement checklist linking each implemented source area and test artifact.
7. Add a simple built-demo launch path serving frontend and API together. Ensure fresh setup, restart, and local data paths are understandable.

Deliverable acceptance:

- All 29 functional rows have a clear implemented/partial/simulated status and verification evidence.
- All 8 non-functional rows retain honest measured/partial/unverified status.
- All four modules work together; there are no placeholder controls on the main user journeys.
- External flight provider, ATOM predictions, fixed FX, and email delivery are explicitly documented simulations.
- The app never performs a real booking/payment or implies a guaranteed forecast.
- The approved A design is consistent, English only, and free of decorative AI motifs.

Suggested commit: `test: verify IFBA journeys and document SRS coverage`.

## 10. Test identifiers and evidence

Use the specification's BI, FS, MN, and AC acceptance identifiers in test names or parametrized test metadata. Tests may cover multiple requirements, but each requirement must point to concrete evidence. A screenshot verifies appearance, not authorization or persistence. A unit test verifies a rule, not the entire browser flow.

Final traceability columns: requirement ID, exact short obligation, source implementation path, test/scenario, status, simulation boundary, limitation. Keep missing evidence visible. Do not write self-confirming UI snapshots that simply copy component output as expected behavior.

## 11. Order, dependencies, and speed

Chunks 2 and 3 provide the primary search/intelligence demonstration early. Chunk 4 supplies account identity and editable defaults. Chunk 5 depends on stable fare identity, forecasts, sessions, and preferences. Chunk 6 connects demo scenarios after those behaviors genuinely exist. Chunk 7 validates the integrated result.

Keep each chunk focused and reviewable. When a failed check exposes a defect in the current chunk, fix and rerun the relevant check before proceeding. Do not sacrifice isolation, correct baselines, or persistence to accelerate a visual demo. Avoid spending time on infrastructure excluded by the agreed local-first scope.

## 12. Delivery status — 5 December 2026

Chunks 1–6 are implemented: local app/runtime and migrations; flight search/comparison; booking intelligence; accounts/preferences/recovery; monitoring/notifications; and persistent scoped demo controls. Chunk 7 has passing API/data integration checks, a passing production build, and executed Safari flows. The remaining viewport matrix and production NFR measurements are outstanding. See `README.md` for the available test commands and implementation limitations.

The actual modules are intentionally consolidated: models in `backend/app/database.py`, API routes in `main.py`, shared monitoring in `services.py`, provider/rules in `flights.py`, reference catalog in `schedules.py`. Frontend navigation uses URL hashes. Run `./start.sh` for the combined local app. See `README.md` for presentation steps and simulation boundaries. The final course SRS belongs in `docs/`.
