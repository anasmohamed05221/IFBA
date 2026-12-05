# Simulations and Implementation Limits

## Functional boundaries

| Area | Working application behavior | Simulated boundary |
| --- | --- | --- |
| Search | Input validation, total pricing, filters, sorts, details, comparison | Curated schedules/fare generator in `backend/app/flights.py`, not live inventory |
| Intelligence | Origin-local eligibility, strict price comparison, earliest tie, savings, chart, refresh, unavailable states | Deterministic synthetic ATOM curves; no trained model or accuracy claim |
| Monitoring | Persistent schedule, successful baselines, atomic observations/alerts, independent preferences, exact departure cutoff | Updated quotes/forecasts come from local adapters and scoped scenarios |
| Accounts | Registration, salted password hashes, server sessions, profile/preferences, isolation | No identity-provider integration required |
| Recovery | Hashed token, 30-minute expiry, single use, session revocation | Message written to a private local `.eml` file instead of sent over email |
| Currency | Same total-fare basis and rate version throughout calculations | Fixed synthetic rates, not current market FX |

## Flight dataset

The six supported airports are CAI, JED, RUH, DXB, IST, and LHR. All 15 bidirectional corridors have curated directional service references, plus same-carrier hub connections. Eight actual airlines are represented: EgyptAir, Saudia, Emirates, Turkish Airlines, British Airways, flynas, flyadeal, and Air Cairo. Flight numbers are researched route references; recurring travel dates, schedules, fares and availability are simulated. See [flight data provenance](flight-data.md) for sources and the exact boundary. Passenger support is 1–9 adults, without age categories. Four travel classes are supported where the curated cabin inventory allows them; low-cost carriers have Economy only. Premium Economy is restricted to DXB–LHR. Some route/class combinations correctly return no results.

The same itinerary, date, class, passenger count, and scenario yield stable prices. Normal forecasts use a bounded seven-day curve. Demo controls change explicit scenarios; background normal mode does not randomly drift fares. Price-drop monitoring uses the previous successful quote and a bounded decrease. The service never books a ticket.

Rates per USD: USD 1.00, EGP 50.00, SAR 3.75, AED 3.6725. `demo-fx-v1` is a synthetic fixture version. Store source values in USD cents and convert with decimal arithmetic. Displayed values and savings are rounded to two decimals.

## Local runtime

One Uvicorn application worker owns a lifespan monitoring task, scanning due tracking records every 30 seconds. The persisted schedule advances in six-hour slots anchored to tracking start. When the local server is stopped or the laptop is asleep, checks cannot run; restart performs one catch-up observation rather than inventing missed historical data. Do not start multiple application workers without introducing coordinated scheduler ownership.

SQLite uses foreign keys, WAL, synchronous FULL, and committed transactions. Migrations run through Alembic. No account or tracking reset happens at startup. Demo account seeding is idempotent and never overwrites an existing account's password. Keep the complete `data/` directory private. If backing up a running database, use SQLite's backup API or stop the app before copying its database/WAL files.

The frontend uses hash navigation for a simple single-origin local deployment. A selected flight's hash contains its stable offer identifier and can be reopened. Search results and comparison selection are in-memory view state; after a full page reload, rerun search. Saved user data remains on the server.

## Non-functional limits

- Default local HTTP does not satisfy NFR-04. Session cookies become Secure only when `IFBA_HTTPS=1`; set this only behind a genuinely trusted HTTPS server. Configure allowed origins and reset-link base URL together.
- NFR-01/02's 500-concurrent-user clauses are not established by API unit/integration tests or a successful local build. No load-capacity claim is made.
- NFR-06 requires a complete calendar-month availability measurement; none is claimed for a local laptop demo.
- Responsive CSS and comparison breakpoints are implemented. Full automated browser coverage across every 360–1920px viewport is not established until the browser checks are run; see the verification record.
- The API test suite covers saved-data survival after abrupt child-process termination. Hardware failure, disk corruption, and power-loss durability beyond SQLite's guarantees are not independently tested.
- Production-hardening features such as distributed rate limiting, account verification, managed backups, and abuse detection are outside this academic demo.

## Visual assets

The canonical neural-flight mark is `design/assets/ifba-logo.svg`; the React mark retains its approved geometry and Lucide aircraft. The locally served hero photo was sourced from Unsplash (photo ID `photo-1476514525535-07fb3b4ae5f1`). The rest of the icon set is Lucide. No external image or API request is needed during the demonstration.
