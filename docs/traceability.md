# Revised SRS Implementation Traceability

Baseline: Section 6 of `IFBA_Software_Requirements_Specification.docx`. The seven Section 7 course diagrams are accepted unchanged. All 29 functional and 8 non-functional identifiers are retained. FR-06, FR-25, and NFR-08 were merged in the SRS and are not separate checklist rows.

Status distinguishes implemented application logic from simulated external data. API evidence is in `backend/tests/test_app.py` and `backend/tests/test_flight_data.py`; frontend compilation is `npm run build`. A build/API pass does not establish every browser interaction or viewport. The [verification record](verification.md) states that boundary explicitly.

| ID | Implementation | Evidence and boundary |
| --- | --- | --- |
| FR-01 | `main.py` prediction endpoint, `services.py` make_prediction, React Intelligence refresh | API forecast tests; ATOM data simulated |
| FR-02 | `flights.py` origin-local daily horizon, round-trip total basis; Intelligence chart/table | `test_bi_origin_calendar_horizon_and_round_trip`; Safari chart, daily table and refresh exercised |
| FR-03 | `flights.py` recommend reused by manual and monitoring services | `test_bi_rules_ties_equality_and_missing`, monitoring transition tests |
| FR-04 | Earliest minimum date and source/display savings | Tie and total-fare forecast tests |
| FR-05 | Persisted generation/quote times and visible timestamp | Forecast API response test; timestamp UI compiled |
| FR-07 | Empty-horizon and failed-prediction states with null advice | Near-departure and monitoring prediction-failure tests; synthetic failure scenario |
| FR-08 | Disclaimer in Intelligence component | Disclaimer observed in Safari |
| FR-09 | FlightSearch schema, custom home form, one-way/round-trip, saved class defaults | Search API tests; editable-default UI compiled |
| FR-10 | Deterministic provider adapter in `flights.py` | All 30 directions/date matrix, repeatability and connection tests; provider simulated; researched number sources in `flight-data.md` |
| FR-11 | `offer_view`, total source cents and preferred currency; FlightCard | Passenger/currency/round-trip API tests; Safari result cards; live inventory simulated |
| FR-12 | App result filters, editable preferred airlines | Airline filtering and Clear filters exercised in desktop/mobile Safari; full filter matrix pending |
| FR-13 | App stable sort for price/duration/departure, both directions | Implemented and typechecked; browser sort assertions pending |
| FR-14 | API segment data and itinerary detail screen | API segment ordering and real-number catalog tests; Safari itinerary details observed |
| FR-15 | App compare selection limit and Modal comparison grid | Four-way comparison and fifth-selection rejection exercised in Safari; exact 767/768px checks pending |
| FR-16 | Server schema/date/airport checks and bounded date/calendar controls | `test_fs_validation_empty_failure_and_retry`; server is authoritative |
| FR-17 | Successful empty provider result separate from locally filtered empty | API successful-empty test; empty state implemented |
| FR-18 | Provider 503 separate from empty; Retry search action | API and Safari failure/retry recovery observed; provider failure simulated |
| FR-19 | Owner-gated, duplicate-safe track/untrack and new tracking periods | Duplicate/removal/ownership API tests plus Safari track/untrack |
| FR-20 | Tracking view includes initial/latest, update times, historical advice, stale/unavailable states | Monitoring failure/baseline tests; Safari initial/latest price and recommendation observed |
| FR-21 | `services.py` monitor plus lifespan scheduler; persistent six-hour due times and cutoff | Catch-up/departure/idempotency tests; external quotes/forecasts simulated |
| FR-22 | Successful price baseline, strict drop, enabled preference, consistent source-rate basis | Monitoring alerts, currency and four toggle combinations |
| FR-23 | Wait → Book Now between valid results, preference gated | Failure-gap and repeated-result tests |
| FR-24 | Owner-scoped history/read API and notifications page | Ownership/read persistence tests; Safari alert history, badges and Mark all read observed |
| FR-26 | Normalized unique email, scrypt password, account/preferences transaction | Registration, salt comparison, concurrent duplicate tests |
| FR-27 | HttpOnly session cookie, server expiry/revocation, login/logout | Session/logout/CSRF tests; private Safari sign-in exercised |
| FR-28 | Local email file, hashed single-use expiring reset, session revocation | Expired/reissued/reused reset tests; email delivery simulated |
| FR-29 | Name and verified-current-password update endpoints and forms | Implemented; password/profile tests added in suite; UI flow pending |
| FR-30 | Persistent USD/EGP/SAR/AED, class/airline defaults, shared conversions | Currency consistency and restart tests; FX values simulated |
| FR-31 | Independent future-alert preferences; successful baselines still advance while disabled | Four combinations plus re-enable/no-replay tests |
| NFR-01 | Bounded local search and compiled frontend | 500-user, <=5s end-to-end target **unverified** |
| NFR-02 | Bounded forecast and lazy-loaded chart | 500-user, <=10s end-to-end target **unverified** |
| NFR-03 | Salted scrypt hash and constant-time password comparison | Hash/salt and authentication tests pass |
| NFR-04 | Same-origin serving, optional Secure cookies under HTTPS | Default HTTP is **partial/non-compliant** with HTTPS requirement |
| NFR-05 | Session-derived ownership on personal operations, scoped simulator state | Two-account forged-ID and isolation tests pass |
| NFR-06 | Local readiness endpoint | 99.5% monthly availability **unverified** |
| NFR-07 | Responsive layouts, custom controls, comparison vertical below768/side-by-side above | 390×844 search/filter flow and desktop Safari exercised; full viewport/browser matrix **pending** |
| NFR-09 | SQLite transactions, WAL/FULL, durable data directory | Engine restart and abrupt child-process exit tests pass |

Paths `main.py`, `services.py`, and `flights.py` refer to `backend/app/`. Frontend paths refer to `frontend/src/`. The conceptual FlightSearch, FlightSegment, and PredictedDayPrice classes are represented by validated request/segment/forecast value objects rather than unnecessary standalone tables. Persisted classes retain the accepted diagram terminology.
