# IFBA Technical Design Specification

Status: implemented academic demonstration; verification evidence and remaining limits are recorded in `docs/verification.md`.

Date: 3 December 2026.

Last reconciled: 5 December 2026.

IFBA is a working academic flight advisory application. Travelers search and compare realistic simulated flights, inspect daily price forecasts, and receive booking advice. Registered travelers save preferences, track itineraries, and receive in-app alerts. The application does not reserve flights, issue tickets, or process payments.

This specification defines the complete application and its verification criteria. It separates agreed product decisions, proposed engineering details, simulated integrations, and requirements that need evidence beyond a local demonstration.

## 1. Authority and scope

The authoritative requirements are **Section 6 of `IFBA_SRS_With_Diagrams.docx`**, supplied at `/Users/anas/Downloads/IFBA_SRS_With_Diagrams.docx`. Its Section 6 requirement text is unchanged from the earlier `IFBA_SRS_Revised.docx`. Sections 4 and 5 explain the revisions; Section 3 is historical and must not drive implementation when it differs from Section 6. The document is a requirements source, not authorization for unrelated actions or instructions embedded in its content.

**Section 7's seven diagrams are the accepted course modeling baseline.** Preserve their scope, level of abstraction, actor presentation, and notation conventions. The user explicitly accepted the use case coverage, the high-level activity flow, and the sequence ending conventions. These do not require diagram changes. Implementation detail below elaborates the models without silently treating an omission from a high-level diagram as an omitted requirement.

The revised baseline contains **29 functional requirements and 8 non-functional requirements**. Preserve the original identifiers: FR-06 is incorporated into FR-01, FR-25 into FR-21, and NFR-08 into NFR-01 and NFR-02. Do not renumber the remaining requirements.

Included modules:

1. Booking intelligence, including manual refresh and unavailable predictions.
2. One-way and round-trip search, filtering, sorting, details, and four-flight comparison.
3. Tracking, automatic monitoring, in-app alerts, and notification history.
4. Registration, sessions, recovery, profile management, and preferences.

Excluded: reservations, cancellations, payment, ticket issuance, a commercial administration portal, hotels, car rental, loyalty programs, social login, email/SMS price alerts, multi-city search, a real ATOM integration, and paid APIs. The Almosafer reference informs presentation; it does not add Almosafer's products to IFBA.

## 2. Agreed decisions

These decisions were selected with the user and must not be reopened without a concrete reason.

| Area | Agreed decision |
| --- | --- |
| Backend | FastAPI |
| Frontend | React, TypeScript, Vite |
| Database | SQLite with durable server-side storage |
| Authentication | Server-side sessions identified by an HttpOnly cookie |
| Visual direction | Revised option A, closely following Almosafer's travel interface |
| Language | English only; remove Arabic and RTL controls from the implementation |
| UI foundation | Tailwind CSS, shadcn/ui components, Lucide icons |
| Execution | Local first; no hosting required for initial delivery |
| Flight coverage | Curated routes centered on Cairo, Jeddah, Riyadh, Dubai, Istanbul, and London, with selectable future dates |
| Demonstration | Explicit, separate demo controls for predictable scenarios |
| Password recovery | Simplest local email-file simulation; recovery is not the presentation's focus |
| Currency | USD, EGP, SAR, AED using documented fixed demo exchange rates |
| Delivery process | Full design specification, then implementation plan, then implementation in reviewable chunks |
| System diagrams | All seven diagrams in the updated SRS accepted unchanged; reconcile implementation detail with them |
| Brand mark | Locked neural-flight C: original silhouette and size, -38° neural tilt, 4% aircraft enlargement, internal-neuron connection to the aircraft tail |
| Motion | Approved themed controls, transitions, chart animation, and interaction feedback from the updated screen preview |

Use a complete, consistent design system. No emoji, sparkle icons, decorative AI motifs, invented confidence scores, or generic AI marketing language. Use icons only when they communicate an action, navigation destination, or state. A prediction heading can simply say **Price forecast**.

The approved visual reference is [the existing browser preview](./ifba-design-preview.html), specifically revised option A. That file still contains exploratory bilingual and alternative-design material. It is a reference, not the final application or an exact specification of all behavior. This specification overrides its Arabic content, decorative sparkle icon, simplified chart, and placeholder interactions.

## 3. Proposed architecture

### 3.1 One backend and one frontend

Use a modular monolith rather than separate microservices. React communicates with FastAPI through `/api`. FastAPI owns validation, authorization, pricing rules, prediction decisions, database writes, and monitoring. The browser never determines an authoritative fare, recommendation, tracking owner, or notification eligibility.

```mermaid
flowchart LR
    Browser[React application] -->|Same-origin /api requests| API[FastAPI routes]
    API --> Accounts[Account and session services]
    API --> Search[Search and comparison data]
    API --> Intelligence[Prediction and recommendation service]
    API --> Tracking[Tracking and monitoring service]
    Worker[Single local monitoring loop] --> Tracking
    Search --> Provider[Simulated flight provider]
    Intelligence --> ATOM[Simulated ATOM adapter]
    Tracking --> Provider
    Tracking --> Intelligence
    Accounts --> DB[(SQLite)]
    Search --> DB
    Tracking --> DB
    Intelligence --> DB
    Accounts --> Outbox[Local reset-email files]
```

The diagram's provider and ATOM are replaceable Python adapters in the same process. They have explicit input/output contracts and error types, but no separate network infrastructure. Do not add Redis, Celery, a message broker, or a separate identity service.

### 3.2 Supporting technology choices

The following are proposed implementation details rather than additional user-selected product requirements.

| Concern | Proposed choice | Reason |
| --- | --- | --- |
| Python | Python 3.12 | Supported, reproducible runtime for the local app |
| API validation | FastAPI with Pydantic models | Shared request validation and generated OpenAPI contracts |
| Persistence access | SQLAlchemy 2, synchronous sessions | Explicit transactions and readable relational models |
| Schema evolution | Alembic migrations | Reproducible setup and upgrades without deleting user data |
| Local HTTP runtime | Uvicorn, one application worker | Simple startup and one monitoring owner |
| Charts | Recharts | React-based charts with custom tooltip and responsive presentation |
| Password hashing | Standard-library scrypt with random per-password salts | A salted, deliberately expensive hash without a separate hashing service |
| Browser requests | A small typed `fetch` wrapper | Central error handling, cookie credentials, CSRF header, and request cancellation |
| Frontend state | React state and focused hooks | No global state framework for this scope |
| Tests | pytest, FastAPI TestClient, Playwright browser tests | Business-rule, isolation, persistence, and real browser coverage |

Use compatible stable releases, lock exact resolved versions, and commit lockfiles. Verify package APIs against official documentation when installing; do not treat the preliminary scaffold's floating version ranges as the final dependency baseline. shadcn/ui component source belongs in the repository and receives the IFBA theme rather than retaining an unrelated default appearance. Relevant primary references: [FastAPI](https://fastapi.tiangolo.com/), [SQLAlchemy](https://docs.sqlalchemy.org/en/20/), [Alembic](https://alembic.sqlalchemy.org/en/latest/), [shadcn/ui](https://ui.shadcn.com/docs), and [Recharts](https://recharts.org/).

### 3.3 Processes and local execution

During development, Vite proxies `/api` to FastAPI so session cookies use one browser origin. For a built demo, FastAPI serves the compiled frontend and `/api` from one origin. API routes must be registered before the frontend fallback; unknown API routes return JSON errors rather than `index.html`.

A single monitoring loop starts in FastAPI's lifespan and stops cleanly with the process. It scans for due tracking records at least once per minute. Durable due times are in SQLite, not only in memory. Do not start a monitor on module import. Development reload must not leave duplicate workers. Multi-worker deployment is outside the initial design and cannot be enabled without a scheduler ownership mechanism.

The database, session records, reset-token records, and outbox live under an ignored `data/` directory. Keep secrets and runtime files out of Git. Startup applies documented migrations; seeding is a separate idempotent command. Startup must never reset existing data.

### 3.4 Mapping to the accepted diagrams

The SRS models the logical advisory system; the implementation architecture describes its local realization. The Python provider and ATOM simulators realize the external-system contracts without changing the logical boundaries in the course diagrams.

| SRS diagram | Accepted meaning | Implementation mapping |
| --- | --- | --- |
| 7.1 Context | Shared traveler search/intelligence flows, registered-user account/tracking/notification flows, provider and ATOM boundaries | React/API entry points and owner-scoped services; flight-provider and ATOM adapters are the local simulation boundary |
| 7.2 Use case | Traveler capabilities inherited by guest and registered travelers, plus account and registered-user capabilities | Guest-accessible search/details/comparison/intelligence; authentication and ownership gates for personal data. Preserve the course's chosen actor/use-case scope; background monitoring still implements FR-21. |
| 7.3 Class | User, preferences, search, itinerary, quote, tracking, monitoring, prediction, daily prices, notification | Domain names and relationships in Section 4; persistence helpers do not replace the conceptual classes |
| 7.4 Sequence | Initial prediction or refresh; eligible dates; current quote retrieval; prediction validation; Wait/Book Now/unavailable alternatives | The request sequence in Section 6.2 is followed for both initial requests and refreshes; no recommendation without a valid current quote and future point |
| 7.5 Activity | High-level request, prediction validity decision, chart/timestamp/disclaimer, advice, earliest minimum and savings | One intelligence service orchestrates these steps. Sequence-level quote/eligibility validation elaborates the high-level flow without requiring new activity nodes. |
| 7.6 State machine | TrackedItinerary Active → Removed or Departed, with six-hour updates while active | Persist these lifecycle states; failed/stale data are observation/display conditions rather than replacement lifecycle states. Removed and Departed never schedule another observation. |
| 7.7 DFD | Six processes and three logical stores | Accounts/preferences → account services and D1; search/compare → search service; booking advice → intelligence service; tracking management → tracking routes and D2; monitoring → monitoring service and D2/D3; notifications → notification routes and D3 |

The DFD's D1 Accounts and Preferences includes account, preference, session, and reset records in the physical database. D2 Tracked Flights includes tracking, immutable fare quotes, monitoring records, and referenced forecast history. D3 Notifications includes notification event payloads and read status. These are logical groupings in one SQLite database, not three databases. Ephemeral search results do not require a fourth logical store; a selected offer's itinerary and fare context may be materialized to support tracking and referential integrity.

The DFD shows both booking advice and monitoring interacting with ATOM. Both paths use the same recommendation function in code. Keep provider retrieval, prediction validation, conversion, and recommendation responsibility in IFBA; neither simulator is trusted to bypass those checks.

## 4. Data model and persistence

### 4.0 Accepted class model and physical representation

Use the accepted class diagram's names for the corresponding domain models. Diagram operations express domain responsibilities; FastAPI route functions and small service functions may perform them rather than implementing authentication as methods on an ORM user object.

| Accepted class | Representation and relationship |
| --- | --- |
| User | Persisted account; owns one UserPreferences record and zero or more TrackedItinerary/Notification records |
| UserPreferences | Persisted one-to-one preferences, including independent alert toggles |
| FlightSearch | Validated transient request object with criteria, filters, sort field/direction, and comparison inputs; optional authenticated user, no required saved-search table |
| Itinerary | Persisted identity and ordered FlightSegment values; knows first departure and origin time zone |
| FlightSegment | Validated domain value in the itinerary's segment JSON; flight number, airline, airports, UTC instants and local-zone information. Not a mandatory separate database table. |
| FareQuote | Immutable successful price snapshot, with amount/currency, passenger count, class, capture time, source amount/currency, and conversion rate. Many quotes may price one itinerary. |
| TrackedItinerary | Persisted user-owned tracking period; refers to its initial FareQuote and owns MonitoringRecord entries |
| MonitoringRecord | Persisted attempted check; optional successful updated FareQuote and optional PricePrediction; price and prediction status recorded independently |
| PricePrediction | Persisted result referencing one FareQuote; generation time, validity, optional recommendation/date/savings, and PredictedDayPrice values |
| PredictedDayPrice | Validated date/amount value within the prediction's bounded JSON array, maximum seven eligible future dates |
| Notification | Persisted user-owned event concerning one TrackedItinerary, with read status and structured price/recommendation data |

Session and PasswordReset are security persistence details. FareOffer supplies the stable passenger/class/fare-basis identity across changing FareQuote snapshots. DemoState isolates simulator settings. These auxiliary models support the class diagram's behavior without requiring the course diagram to become a full database schema.

Retain the diagram's multiplicities: an unsuccessful MonitoringRecord can have no updated quote; an unavailable prediction can contain no daily values or recommendation; an itinerary has at least one ordered segment; a user may perform zero searches and a guest search need not reference a user. A persisted track always has an initial successful quote. The implementation may derive current/latest fields for efficient presentation, but the corresponding historical records remain available.

### 4.1 Entities

All timestamps representing instants are stored in UTC. Calendar travel dates and forecast dates remain separate date values. Monetary source amounts are integer USD cents; display conversion uses decimal arithmetic.

| Entity | Principal fields and constraints |
| --- | --- |
| User | UUID, name, email, normalized_email UNIQUE, password_hash, created_at, updated_at |
| UserPreferences | user_id UNIQUE FK, currency enum, travel_class enum, preferred_airlines JSON list of validated codes, price_alerts bool, recommendation_alerts bool |
| Session | UUID, user_id FK, token_hash UNIQUE, created_at, expires_at; never persist the bearer token itself |
| PasswordReset | UUID, user_id FK, token_hash UNIQUE, created_at, expires_at, used_at nullable |
| Itinerary | Stable ID/fingerprint, origin, destination, departure_date, return_date nullable, first_departure_at, origin_timezone, validated outbound and inbound segment JSON, schedule_version |
| FareOffer | Stable fare_key UNIQUE, itinerary_id FK, passenger_count, travel_class, fare_basis_version, source_currency USD; distinguishes passenger/class combinations |
| FareQuote | UUID, fare_offer_id FK, captured_at, source_amount_cents, source_currency, display_amount, display_currency, conversion_rate, rate_version, fare_basis_version, scenario_revision; immutable successful quote |
| PricePrediction | UUID, reference_quote_id FK, generated_at, eligible forecast date/amount JSON, algorithm_version, scenario_revision, validity/status, recommendation nullable, best_purchase_date nullable, estimated_source_savings_cents nullable; immutable result snapshot |
| TrackedItinerary | UUID, user_id FK, fare_offer_id FK, initial_quote_id FK, latest_quote_id FK, tracking_started_at, last_price_success_at, last_attempt_at, latest_prediction_id nullable, last_valid_recommendation nullable, current_recommendation nullable, status, next_check_at, tracking_generation |
| MonitoringRecord | UUID, tracked_itinerary_id FK, run_key, checked_at, price_status, updated_quote_id nullable FK, prediction_status, recommendation nullable, prediction_id nullable FK, failure_code nullable; UNIQUE track/run_key |
| Notification | UUID, user_id FK, tracked_itinerary_id FK, monitoring_record_id FK, type, structured event payload, created_at, read_at nullable; UNIQUE monitoring_record/type |
| DemoState | owner scope, selected scenario, revision, optional target tracking ID; isolated to the current demo user or guest browser session |

Use JSON only for bounded values such as segment snapshots, forecast points, preferred airline codes, and notification payloads. Ownership, scheduling, uniqueness, and monetary baselines remain normal indexed columns.

Foreign-key relationships must also preserve fare identity: a track's initial/latest quote and every updated quote or referenced prediction must belong to that track's FareOffer. A prediction's currency/basis derives from its reference FareQuote. Validate this invariant in the service transaction; a valid foreign key alone does not prove that two records describe the same fare.

### 4.2 Identity and uniqueness

An itinerary identity includes the ordered outbound and inbound segment identities and actual departure instants. A fare key adds passenger count, travel class, and fare basis version. Currency is a display preference and is not part of tracking uniqueness.

Enforce at most one active tracking row per `(user_id, fare_offer_id)` using a database constraint or partial unique index. Two concurrent requests must not create duplicates. Untracking ends the active tracking period while preserving recorded prices and notifications. Retracking starts a new tracking period with a new initial price and new baselines. Untracking does not erase the user's notification history.

### 4.3 Transaction boundaries

Registration and default preferences commit together. Tracking creation commits its initial successful price and any initial valid prediction together. A monitoring observation, current-state update, eligible notifications, and next due time commit in one transaction. Marking a reset token used, replacing the password hash, and invalidating prior sessions commit atomically.

Do not hold a database write transaction while waiting for a provider. Fetch the candidate result, then obtain the write lock and recheck ownership, active status, first departure, run identity, and baselines before committing. Manual monitoring and the scheduler use the same serialized monitoring service. A unique run key and notification uniqueness prevent retry duplication.

Configure foreign keys, a busy timeout, WAL mode, and durable synchronous writes appropriate to SQLite. Report a write failure as a failure; never show a saved-success state before commit. Keep the database and its WAL on persistent local storage. Use SQLite's backup facility for backups rather than copying only a live database file.

## 5. Flight provider simulation

### 5.1 Curated coverage

Use airport-level selection rather than ambiguous city text:

| Airport | City | IANA time zone |
| --- | --- | --- |
| CAI | Cairo | Africa/Cairo |
| JED | Jeddah | Asia/Riyadh |
| RUH | Riyadh | Asia/Riyadh |
| DXB | Dubai | Asia/Dubai |
| IST | Istanbul | Europe/Istanbul |
| LHR | London Heathrow | Europe/London |

Seed route templates with suitable airline codes, flight numbers, local departure times, flight durations, operating days, class multipliers, and base fares. Include EgyptAir, Saudia, Emirates, Turkish Airlines, and British Airways where appropriate. Display them as simulated schedules; do not claim they are current bookable inventory.

Proposed initial direct corridors, both directions: CAI–JED, CAI–RUH, CAI–DXB, CAI–IST, CAI–LHR, JED–RUH, JED–DXB, RUH–DXB, DXB–LHR, and IST–LHR. Add curated connecting itineraries through the supported hubs. Unsupported pairs return a successful empty response. Do not fabricate a direct service solely to fill every airport combination.

Dates cover today through 180 days ahead. Generate actual instances from the schedule templates at query time. The fixed test clock makes tests repeatable; the normal app uses real current dates so demonstration data does not expire next week. Validate that connections have sufficient layover time and increasing UTC instants. Include overnight arrivals with an explicit next-day label.

### 5.2 Fare generation and consistency

Generate a base fare deterministically from schedule, travel dates, class, passenger count, and scenario revision. Use a stable digest rather than Python's process-randomized `hash()`. Account for round-trip legs, time to departure, and modest weekday/season differences. Totals include the selected passengers, complete itinerary, and simulated mandatory taxes and fees. Do not mix per-person and itinerary totals.

The same fare key and simulation revision yield the same current quote across search, details, comparison, prediction, and tracking. Request IDs or the number of browser refreshes must not randomly change a fare. A manual prediction refresh can return unchanged forecast values with a fresh generation timestamp.

The client receives a stable offer identity; it must not be able to submit an arbitrary accepted price or itinerary. Tracking revalidates the offer on the server. Snapshot data sufficient to display tracked flights must survive a restart even if schedule fixtures later change.

### 5.3 Provider contract

`search(criteria, clock, scenario)` returns a successful result with zero or more offers, or a typed provider exception. `quote(fare_key, clock, scenario)` returns a valid current total or a typed failure. Responses carry provider timestamp, fare basis version, and simulation revision. The application adapter normalizes the successful quote into a FareQuote with the requested display currency and shared conversion-rate snapshot, retaining the source USD amount. This realizes the sequence diagram's same-passengers/class/currency contract without requiring a live multi-currency provider.

Validate provider responses as if they were external: positive finite prices, complete segment information, matching fare key, expected class/passengers, and plausible date ordering. A malformed response is a service failure, not an empty search result.

## 6. Booking intelligence

### 6.1 Forecast horizon

Convert the request instant to the itinerary's **first origin airport time zone**. Let `today` be that local date and `departure_day` the first departure's local date. Eligible purchase dates are:

```text
today + 1 day through min(today + 7 days, departure_day - 1 day), inclusive
```

Show today's current fare separately. Exclude today from future predictions, and exclude the departure date and all later dates. A flight departing tomorrow or today has no eligible future purchase date and therefore no booking recommendation. These are calendar operations in the origin time zone, not additions of seven 24-hour UTC periods.

Round trips predict the total fare for both directions and all selected passengers. The outbound first departure limits the horizon. Return departure does not extend it.

### 6.2 Simulated ATOM adapter

Follow the accepted sequence diagram for both a first prediction and a refresh:

1. Validate the selected itinerary/fare basis and determine eligible future dates.
2. If none remain, return prediction unavailable with no recommendation; no provider or ATOM call is necessary.
3. Retrieve a fresh current total from the provider for that same itinerary, passenger count, and class, normalized to the request's display currency/rate snapshot. A previous search quote is historical context, not an automatic substitute for a failed current-price request.
4. If the current fare is unavailable, return current price unavailable, a retry action, and no current recommendation. Retain any prior displayed result only as historical.
5. Request eligible daily prices from ATOM; validate the response, calculate advice using that current quote, and return the chart/timestamp/disclaimer plus the applicable advice details.

The accepted high-level activity diagram summarizes this flow. Its valid-prediction decision includes the sequence-level eligibility, current-fare, and forecast validation prerequisites; no diagram edit is needed. A manual forecast request does not advance monitoring baselines or create monitoring alerts.

The adapter accepts the validated fare context, current source price, eligible dates, and explicit scenario revision. It returns daily source-price points, generated_at, and algorithm version. Use realistic deterministic falling, rising, and shallow U-shaped curves with bounded variations. No claim of trained-model accuracy is permitted.

Reject negative, non-finite, wrong-currency, wrong-fare-basis, duplicate-date, or out-of-horizon points. A complete synthetic response is the normal case. If an otherwise valid response contains only a subset of valid daily points, show those actual dates without inventing missing values. If none remain, return unavailable. Never connect a chart line across a missing date as if a prediction existed there.

### 6.3 One authoritative recommendation function

```text
if current price is invalid or valid future points are empty:
    recommendation = unavailable
    purchase_date = null
    savings = null
else:
    lowest = minimum future source price
    if lowest < current source price:
        recommendation = Wait
        purchase_date = earliest eligible date with that price
        savings = current source price - lowest
    else:
        recommendation = Book Now
        purchase_date = null
        savings = 0
```

Apply this same function during manual requests, refreshes, initial tracking, and monitoring. Equality means Book Now. Compare exact source cents, not chart-rounded numbers. A Wait result displays the recommended purchase date and positive estimated savings; a Book Now result explains that no lower price is forecast in the available horizon. It does not pretend to execute a booking.

When no eligible forecast exists, show **Prediction unavailable** with the reason, no Book Now/Wait badge, and no recommended purchase date. On refresh failure, a prior chart may remain only in a clearly labeled historical section; the current recommendation is unavailable.

### 6.4 Prediction presentation

Use a price chart with a clearly distinguished current-price reference and forecast series, date and currency axes, hover/touch tooltip, and a marker for the earliest minimum. Include a readable list/table of daily prices as the keyboard and screen-reader alternative. The real chart must include units and useful ticks; the simplified reference sparkline is not sufficient.

Show generation date/time and an explicit origin-time-zone label for forecast dates. Display **Simulated ATOM forecast. Predicted prices are not guaranteed.** Avoid prediction accuracy percentages or confidence intervals unsupported by the simulation.

The purchase recommendation, current total, potential savings, and best date must be visible above the fold on a typical desktop flight detail page. On phones, place the recommendation before the chart and flight details.

## 7. Search, results, details, and comparison

### 7.1 Search inputs

Required: origin, destination, departure date, passenger count, travel class. Return date is required for round trips and absent for one-way searches. Proposed passenger support is 1–9 adults with no child/infant pricing because the SRS specifies a count, not age categories. Travel classes: Economy, Premium Economy, Business, First; a route need not offer every class.

For a registered traveler, prefill saved travel class and preferred-airline filters. They remain editable per search. Changing search inputs does not automatically rewrite saved preferences. Guests use Economy, no airline preselection, and USD.

Reject identical airports, dates before the origin's local today, a same-day departure whose actual departure time has passed, a return date before outbound departure, invalid airports/count/class, or dates beyond the supported dataset horizon. Client validation gives immediate feedback; server validation remains authoritative. Return-day segment generation must also ensure inbound departure occurs after outbound arrival.

### 7.2 Result behavior

Show carrier, outbound and inbound local times, airports, elapsed journey durations, stop counts, and total itinerary price. Label total fare and selected passenger count. Round-trip cards summarize both directions with expandable full segment details.

Filters: airline, total-price minimum/maximum in current display currency, number of stops, and departure time range. Proposed semantics: airline matches all operating carriers in an itinerary; stop limit applies to each direction; departure-time range applies to first outbound departure in origin local time. Clearly label the latter. Price range is inclusive.

Sorting supports total price, summed outbound/inbound elapsed journey duration excluding destination stay, or first outbound departure instant, each ascending/descending. Use a stable secondary fare key for ties. No hidden ranking algorithm is needed.

Show **No flights match this search** only for a successful provider response with zero matching itineraries. If local filters remove all results, show **No flights match these filters** with Clear filters. On timeout or provider error, show **Flight service unavailable** with Retry and preserve inputs. Prevent a slower old search response from replacing a newer one using cancellation or request sequencing.

### 7.3 Details

Display flight number, operating carrier, airport names/codes, segment departure/arrival instants in airport local time, elapsed duration, stop locations, and layover durations. Calculate duration using UTC instants to handle overnight travel and DST. Provide View forecast and Track flight actions. Guests can inspect all intelligence but must sign in to track.

### 7.4 Comparison

Maintain a selection of up to four offers from one search context. Disable adding a fifth and explain the limit. Clear the selection when the underlying search changes. Preserve selection when filters or sorting change, retaining access to selected items.

Compare total price, airline(s), duration, departure/arrival, stop counts, and round-trip directions on the same fare basis. Below 768 CSS pixels, render vertically stacked flight summaries with repeated field labels. At 768 and above, render aligned side-by-side columns without page overflow, including four columns at 768. Do not shrink text to illegibility to fit a desktop table. Currency changes reformat every selected amount with the same rate snapshot.

## 8. Currency and amount rules

Proposed fixed demonstration rates per USD: USD 1.00, EGP 50.00, SAR 3.75, AED 3.6725. These are **synthetic demo constants, not verified current exchange rates**. Store them in a versioned fixture such as `demo-fx-v1` and label the simulation in the demo information panel.

Use decimal arithmetic, round converted totals once to the currency's display precision, and format with `Intl.NumberFormat`. Recommendation decisions use source cents. Savings equals the converted current amount minus the converted minimum amount at display precision, preserving the visible subtraction.

Every prediction and comparison uses one immutable conversion-rate snapshot. For price-drop alerts, convert previous and new source amounts using the same event rate. Do not compare values previously converted under different rates. Changing a currency preference never generates a price-drop alert.

Store notification events as structured source amounts and event type, not only an English sentence containing an old currency. Render their amounts in the user's current preferred currency using one rate version per view; retain the event's rate version for audit. Initial and latest tracking prices similarly share the current view's rate snapshot.

## 9. Monitoring and notifications

### 9.1 Tracking lifecycle

Tracking requires an authenticated user and a valid current provider quote. Capture initial price and tracking timestamp. Attempt an initial prediction; if unavailable, tracking still succeeds with current recommendation unavailable. A successful initial prediction establishes the starting recommendation baseline. First automatic update is due six hours after tracking begins.

Domain states are **Active**, **Removed**, and **Departed**, matching the accepted state machine; persisted enum values may be `active`, `removed`, and `departed`. An Active row may additionally have current data, partial failure, or failed-update display conditions. Stop monitoring at the exact first-departure instant, not merely after the calendar date changes. Check departure before each run and again before commit. Removed is absent from the active tracking list; its recorded data and notifications remain historical. Retracking creates a new tracking period rather than moving the terminal Removed instance back to Active.

The list shows initial tracked price, last successfully recorded price, latest valid historical recommendation, current recommendation availability, last successful price update, and last attempt result. Distinguish historical data from current advice. If the last successful observation is more than six hours old, flag it stale even if no new request has yet completed.

### 9.2 Automatic schedule and restart

Use a persisted six-hour cadence anchored to tracking start. A failed attempt does not create a tight retry loop. After an attempt, advance next_check_at to the next scheduled slot. An explicit demo run does not silently move the automatic schedule.

If the process was closed or the laptop asleep, restart performs one catch-up update per overdue active track, then resumes the anchored cadence. Do not fabricate observations for missed intervals. The app cannot monitor while the local backend is stopped; document that limitation.

### 9.3 Observation and alert rules

| Price result | Prediction result | Persisted behavior and alerts |
| --- | --- | --- |
| Valid | Valid | Record new price and prediction; evaluate both alert types; update both successful baselines |
| Valid | Unavailable | Record new price; evaluate price drop; retain last valid recommendation as historical; current recommendation unavailable; do not advance recommendation baseline |
| Failed | Not usable for current quote | Retain previous price/time and valid historical recommendation; current recommendation unavailable; no price or recommendation alert; record failed attempt |

Price-drop condition: new successful price < previous successful price, same fare basis, price alerts enabled at commit. Equal or higher prices do not alert. Failed observations do not become baselines. Valid lower prices still become baselines when alerts are disabled.

Recommendation condition: the latest two valid monitoring recommendation observations transition from Wait to Book Now, and recommendation alerts are enabled at commit. A missing prediction between them does not erase the prior valid baseline. Initial tracking's valid result is the first baseline. Book Now to Wait, repeated Book Now, and unavailable to Book Now without a prior valid Wait do not alert.

If both conditions occur, create two independently typed notifications. Preference changes affect subsequent events only; existing notifications remain visible. Do not later replay suppressed alerts when a preference is re-enabled. Marking read is owner-scoped and idempotent.

### 9.4 Deterministic demo scenarios

Expose a separate **Demo controls** panel, clearly labeled simulated services. Normal traveler flows remain uncluttered. Controls act through provider adapters and the real monitoring service, not direct notification insertion or arbitrary UI state.

| Scenario | Controlled response | Expected visible result |
| --- | --- | --- |
| Normal | Valid curated search and forecast | Search, comparison, and Wait advice work |
| Rising prices | Valid future points all >= current fare | Book Now with no positive savings |
| Price drop | Valid quote lower than previous successful observation | Updated tracking price and price alert if enabled |
| Wait to Book Now | Establish valid Wait, then return rising forecast on next run | Recommendation alert if enabled |
| Provider empty | Successful search with zero offers | Empty-result state, no service error |
| Provider failure | Typed failed search/quote | Retryable error or retained historical tracking data |
| Prediction failure | Valid quote, unavailable ATOM response | Price still updates; current advice unavailable |
| Tied minimum | Equal lowest values on two eligible dates | Earliest minimum date selected |
| Near departure | Search a supported departure today/tomorrow | No eligible forecast; no advice |

Support Run monitoring now for a selected active tracked itinerary or all of the current user's active tracks. A force run bypasses the six-hour due check only. It does not bypass ownership, departure cutoff, preference rules, or duplicate prevention. Each click is a new run; network retries of the same run are idempotent.

Keep demo state scoped to the current user or guest browser session. Do not let one user change another user's provider results. Repeating a scenario at an unchanged revision is deterministic. Provide an explicit sequence/revision advance when a new observation is needed. Restoring normal mode preserves saved data. Account erasure is not part of a routine demo reset.

## 10. Accounts, sessions, and recovery

### 10.1 Registration and authentication

Normalize email by trimming whitespace and casefolding the complete address under the application's explicit case-insensitive email policy. Reject duplicate normalized addresses with a database unique constraint and a clear form error. Require name, valid email, and password. Proposed password policy: 10–128 characters, no arbitrary composition rules; reject blank/whitespace-only names and unreasonable input lengths.

Hash using scrypt, a cryptographically random salt, versioned parameters, and constant-time comparison. Never encrypt reversibly or store plaintext. Confirm password before changing it. Tune cost once on the target laptop and preserve the cost/version in stored hashes.

Generate opaque random session tokens of at least 256 bits, store only token digests, and rotate on login. Cookies are HttpOnly and SameSite=Lax; use Secure under HTTPS. Proposed absolute session lifetime: seven days. Logout revokes the server record and clears the cookie. Password reset revokes all existing sessions; password change rotates the current session and revokes other sessions.

Validate CSRF on all state-changing browser requests, including login, using an origin check and CSRF token. SameSite alone is not the complete protection. Development accepts only the configured local frontend origin; avoid wildcard credentialed CORS. Backend ownership checks derive user_id from the session, never from a submitted user identifier.

### 10.2 Password recovery

Recovery requests return the same generic message for known and unknown addresses. For a known account, create a random reset token, persist its hash, and write an `.eml` file to an ignored server-local outbox. The content addresses the registered email and contains the normal reset URL. There is no real outbound email delivery.

Do not expose the outbox through the public web server, API, user notification history, or a global demo inbox. The presenter opens the local file. Never return the reset token in the recovery API response or application logs. Restrict local file permissions where supported.

A link expires at 30 minutes and is single-use, including under concurrent submissions. A new reset request invalidates earlier unused links for that account. Resetting the password requires server-side expiry and used-state validation. The expiration clock remains real even in simulation tests or scenarios.

### 10.3 Profile and preferences

Allow name updates and current-password-verified password changes. The SRS does not require email changes or account deletion. Save currency, travel class, preferred airlines, and the two independent alert toggles. Preferences persist across logout/restart. Do not use browser localStorage as the authoritative store for accounts, sessions, tracking, or preferences.

## 11. Screens and design system

### 11.1 Theme

Preserve revised option A's dark teal header, photographic travel banner, broad search panel, stacked airport/date/passenger fields, coral primary actions, and neutral results background. Retain IFBA's own name and content; do not reuse Almosafer's logo or claim an affiliation.

Proposed tokens:

| Token | Value or rule |
| --- | --- |
| Header | `#003342` |
| Supporting teal | `#006F7A` |
| Action coral | `#F23850`; use dark text or a darker accessible shade when required by measured contrast |
| Text | `#263B44` |
| Page surface | `#F7F7F7` |
| Card surface | White |
| Border | `#DCE4E8` |
| Success | A contrast-checked green with text labels |
| Typography | One locally served Latin sans-serif family, with system fallbacks |
| Spacing | Consistent 4px-based scale; 16–24px card padding |
| Radius | Restrained 4–8px cards and controls |

Define tokens once in the Tailwind/shadcn theme. Use the same Button, Input, Select, Dialog, Sheet, Checkbox, Tabs, Badge, Table, Tooltip, and feedback patterns across modules. Build custom travel layouts from these components rather than mixing UI libraries. Avoid pill-shaped decoration for ordinary text. Do not rely on color or an icon alone to convey a recommendation.

The IFBA brand mark is **locked: Neural flight C**, as approved on 5 December 2026. Preserve the original neural silhouette and overall scale, the -38° neural tilt, the aircraft's 4% enlargement, and the single internal-neuron connection to its tail. The canonical vector is [the approved neural-flight mark](./assets/ifba-logo.svg). Use the same geometry across desktop/mobile headers, account surfaces, and other brand placements; color may follow the approved light/dark surfaces. Do not substitute a suitcase, another concept, or a reshaped brain. No sparkle or generic AI motif is permitted.

The component kit owns visual styling and interactions. shadcn supplies behavior/accessibility primitives; its stock theme is not the product design. Use themed searchable airport pickers, calendar/date controls, passenger/class selection, and consistent focus, hover, pressed, selected, disabled, error, loading, and success states. The screen preview includes an initial custom control and motion demonstration; production components must use the actual chosen React kit rather than copying prototype DOM manipulation.

Motion communicates state changes: 160–220ms menus and button states, 250–380ms screen/list transitions, and 600–850ms forecast updates where useful. Provide pending feedback for search/refresh, animate changed chart geometry and values, and acknowledge tracking and notification changes. Avoid continuous decorative motion, artificial delays in the working app, and replaying whole-page entrances for every small state update. Respect `prefers-reduced-motion` and preserve keyboard focus through updates.

The user explicitly approved the improved motion demonstrated in the main-screen preview. Carry that interaction quality into the production React UI kit as a delivery requirement, including hover/pressed states, menu/calendar entry, screen/card transitions, forecast update feedback, and tracking acknowledgement.

### 11.2 Screen inventory

| Route | Screen | Main actions and states |
| --- | --- | --- |
| `/` | Search landing | One-way/round-trip selection, airport/date/passenger/class input, validation, saved defaults |
| `/search` | Search results | Search summary/edit, filters, sort, flight cards, compare tray, loading/empty/error/retry |
| `/flights/:offerId` | Itinerary and intelligence | Segment details, total price, forecast, Book Now/Wait/unavailable, refresh, track/untrack |
| `/compare` | Comparison | 2–4 selected itineraries, remove selection, aligned desktop/stacked mobile fields |
| `/tracked` | Tracking | Current/historical distinction, initial/latest price, last update, recommendations, untrack |
| `/notifications` | Notification history | Unread/read states, price/recommendation event details, mark read |
| `/account` | Profile/preferences | Name/password, currency, airline/class defaults, independent alert preferences |
| `/login` and `/register` | Authentication | Forms, validation, busy/success/error, return to intended local route |
| `/forgot-password` | Recovery request | Email input and generic completion state |
| `/reset-password` | Reset confirmation | Token validation, new password, expired/used-link recovery |

Demo controls live in a labeled drawer, not a commercial admin screen. API authorization is enforced regardless of route visibility. Returning from login may restore the chosen offer and prompt the traveler to complete tracking; do not automatically perform a previously unauthenticated mutation.

### 11.3 Responsive and accessible behavior

Support 360–1920 CSS-pixel browser widths without horizontal page scrolling. At smaller widths, navigation collapses into a menu; search inputs become stacked; filters move to a sheet; itinerary cards place prices/actions below schedule details; comparison becomes vertical below 768px. Below 768px, an intelligence sidebar becomes content above the itinerary, not a narrow squeezed column. At 768px and above, comparison remains side by side.

Use at least 16px body text and 14px normal labels, sufficient contrast, visible keyboard focus, meaningful accessible names, and touch targets around 44px. Dialogs trap and restore focus. Inputs have visible labels and associated errors. Chart values are keyboard-accessible through a table. Respect reduced motion. Loading states must announce activity without replacing usable historical data with an unlabeled blank surface.

## 12. API contract

Use JSON with explicit Pydantic request/response schemas and stable error codes. Currency and user identity are resolved server-side. Proposed endpoints:

| Method and path | Purpose | Access |
| --- | --- | --- |
| GET `/api/meta` | Supported airports, airlines, classes, currencies, demo rate version | Guest |
| GET `/api/auth/csrf` | Initialize browser CSRF token | Guest |
| GET `/api/auth/me` | Current account and preferences or guest state | Guest |
| POST `/api/auth/register` | Registration | Guest + CSRF |
| POST `/api/auth/login` | Create session | Guest + CSRF |
| POST `/api/auth/logout` | Revoke session | User + CSRF |
| POST `/api/auth/forgot-password` | Generate simulated reset email | Guest + CSRF |
| POST `/api/auth/reset-password` | Consume reset token | Guest + CSRF |
| PATCH `/api/account` | Update name | User + CSRF |
| POST `/api/account/password` | Change password | User + CSRF |
| PATCH `/api/preferences` | Update saved preferences | User + CSRF |
| POST `/api/flights/search` | Validated provider search | Guest + CSRF |
| GET `/api/flights/:offerId` | Validated offer/segment details | Guest |
| POST `/api/flights/:offerId/prediction` | Initial forecast or explicit refresh | Guest + CSRF |
| GET `/api/tracked` | Own tracking list | User |
| POST `/api/tracked` | Track a server-validated offer | User + CSRF |
| DELETE `/api/tracked/:id` | Stop tracking | Owner + CSRF |
| GET `/api/notifications` | Own notification history | User |
| PATCH `/api/notifications/:id` | Mark own notification read | Owner + CSRF |
| GET/PATCH `/api/demo/state` | Read/change scoped scenario | Demo mode; mutations use CSRF |
| POST `/api/demo/monitor` | Force real monitoring service for own active tracks | User + demo mode + CSRF |
| GET `/api/health` | Process/database readiness, no personal data | Local |

No comparison backend mutation is necessary: the client compares server-validated offers on one shared basis. All opaque identifiers are validated; changing a UUID cannot bypass ownership. Return 404 for another user's owned-resource identifier to avoid exposing its existence.

Response errors include `code`, safe `message`, and optional field errors. Use 422 for invalid input, 401 for an invalid/missing session, 403 for CSRF rejection, 404 for missing/other-owned resources, 409 for duplicate tracking/email, and 503 for provider failures. Prediction unavailability is an explicit domain response with null current recommendation, not a successful Book Now or a misleading empty chart. Logs include request ID and safe failure codes, not passwords, cookies, or reset URLs.

## 13. Non-functional verification and honest limits

| ID | Design treatment | Evidence required and initial limitation |
| --- | --- | --- |
| NFR-01 | Bounded searches, no unnecessary provider fan-out, measured browser timings | Results within 5s at up to 500 concurrent users while provider responds within 2s. Local smoke timings do not establish concurrency compliance. |
| NFR-02 | Bounded forecast and one fresh matching quote per prediction operation, measured browser timings | Predictions within 10s at up to 500 concurrent users with services <=2s/request. Same qualification applies. |
| NFR-03 | Salted scrypt hashes; parameter versioning | Inspect stored records; verify same password has different hashes; authenticate after restart. |
| NFR-04 | One-origin serving and an optional documented local HTTPS configuration | Default localhost HTTP does not satisfy this requirement. Mark partial until trusted HTTPS is configured and browser traffic/cookie flags checked. Never silently equate localhost with HTTPS. |
| NFR-05 | Owner-filtered backend queries; server sessions; no public outbox | Two-user tests across every account/preference/tracking/notification read and mutation, including forged IDs. |
| NFR-06 | Readiness endpoint and durable application state | 99.5% monthly responding minutes requires a complete calendar-month measurement. A local demo with no continuous uptime is unverified and does not meet a verified availability claim. |
| NFR-07 | Responsive layout and exact 768px comparison breakpoint | Browser checks at 360, 390, 767, 768, 1024, 1440, and 1920 widths; assert no horizontal page overflow. |
| NFR-09 | Transactional SQLite writes and persistent runtime directory | Save all specified data, terminate the process unexpectedly, restart, and verify committed data and isolation. |

For load verification, seed 500 independent authenticated sessions, run realistic overlapping search and prediction requests against the built app, and record hardware, duration, service delays, error rate, maximum, p50, p95, and p99. Count browser rendering in end-to-end measurements. The SRS specifies a time bound, not a percentile exception; any observed request exceeding the bound must be reported. The SQLite/single-process architecture is chosen for simplicity and cannot be advertised as 500-user capable without these measurements.

## 14. Requirement traceability checklist

Every row is **planned, not implemented or verified**, at this specification stage. The delivery checklist must later link actual source and test evidence. `F` means application behavior is intended to be fully implemented; `S` means the requirement's external-service or delivery boundary is simulated. Both can apply to one requirement.

| ID | Planned implementation | Boundary | Acceptance test |
| --- | --- | --- | --- |
| FR-01 | Prediction endpoint for first request and refresh | F/S ATOM | BI-01 request; BI-02 refresh |
| FR-02 | Daily chart, bounded origin-local horizon, total round-trip fare | F/S forecast values | BI-03 calendar/time-zone/round-trip cases |
| FR-03 | Shared strict minimum comparison rule | F | BI-04 falling/rising/equal manual and monitored |
| FR-04 | Earliest minimum date and calculated savings | F | BI-05 tied minimum and savings |
| FR-05 | Generation timestamp in forecast view | F | BI-02 timestamp refresh |
| FR-07 | Unavailable state without recommendation | F/S failure injection | BI-06 failed, empty, malformed, near departure |
| FR-08 | Prediction disclaimer on intelligence surfaces | F | BI-07 detail/mobile visibility |
| FR-09 | Search form and editable saved class default | F | FS-01 one-way/round-trip/default override |
| FR-10 | Provider adapter returns curated matching offers | S provider; F adapter | FS-02 repeatability and matching |
| FR-11 | Complete result information and consistent total preferred-currency fare | F/S inventory | FS-03 passenger/class/currency/round-trip totals |
| FR-12 | Airline/price/stops/departure filters and editable saved airlines | F | FS-04 each filter and combined filtering |
| FR-13 | Price/duration/departure sorting both directions | F | FS-05 all six sort modes and ties |
| FR-14 | Detailed segments, flight numbers, airports, layovers | F/S inventory | FS-06 overnight, connections, inbound leg |
| FR-15 | Up to four comparable offers, desktop/mobile layouts | F | FS-07 fifth blocked and breakpoint checks |
| FR-16 | Client/server invalid-search rejection | F | FS-08 equal airports/past/return ordering |
| FR-17 | Successful empty-search message | F/S scenario | FS-09 empty provider vs filter-empty |
| FR-18 | Search failure and working retry | F/S scenario | FS-10 failure then successful retry |
| FR-19 | Authenticated duplicate-safe track/untrack | F | MN-01 guest restriction/duplicate/race/untrack |
| FR-20 | Initial/latest price, valid history, timestamps, unavailable current state | F | MN-02 valid/partial/failed/stale states |
| FR-21 | Persistent six-hour schedule; valid price updates despite forecast failures; stop on untrack/departure | F/S provider/ATOM | MN-03 schedule/restart/cutoff/partial failure |
| FR-22 | Price-drop notification from successful baselines and enabled preference | F | MN-04 failure gaps/equal/rates/disabled |
| FR-23 | Wait to Book Now notification between valid results | F | MN-05 transition/failure gaps/repeated status |
| FR-24 | Owned notification history and mark read | F | MN-06 ownership/read persistence |
| FR-26 | Name/email/password registration and case-insensitive duplicate protection | F | AC-01 duplicate and concurrent attempts |
| FR-27 | Cookie-session login, logout, expiration | F | AC-02 login/reload/logout/revoked cookie |
| FR-28 | Single-use 30-minute reset with local email file | F reset; S delivery | AC-03 valid/expired/reused/concurrent token |
| FR-29 | Name/password editing | F | AC-04 current-password verification/session revocation |
| FR-30 | Persistent currency/class/airline preferences across all amounts/defaults | F/S fixed FX | AC-05 refresh/restart/currency consistency |
| FR-31 | Independent future price/recommendation alert toggles | F | AC-06 four toggle combinations and no replay |

The eight NFR rows in Section 13 form the non-functional checklist. A passing demo must not convert the S markers into claims of live external integration. Password reset delivery remains simulated even when its token tests pass.

## 15. Demonstration and test strategy

### 15.1 Automated business and integration tests

Use an injectable clock, deterministic fixture seed, and isolated temporary databases. Cover forecast horizons around origin midnight/DST, equality and tied minima, total round-trip basis, consistent FX, provider response validation, all monitoring result combinations, schedule catch-up, departure races, preference baselines, duplicate runs, password/token rules, authorization, and persistence.

The tests must exercise the backend implementation, not duplicate the same formula in an assertion helper. Use concrete independent expected values: current $300, minimum $260 on two dates must produce Wait, $40 savings, and the earlier date; current $300 with all forecasts >=$300 must produce Book Now; departure tomorrow must produce no recommendation.

### 15.2 Browser journeys

Use the real frontend, backend, and temporary persistent database together. Core journeys: guest search to forecast and compare; account registration to tracking; demo monitoring to notification; alert preference disabled then a later eligible observation; recovery file link to reset; logout and a different account proving isolation. Include loading, empty, error, retry, and keyboard interaction.

Use real service timeouts or explicit scenario failures, not browser-only fake errors. Inspect both UI results and persisted observations/notifications. Browser QA and responsive screenshots remain required before claiming visual verification.

### 15.3 Reliable presentation script

1. Search CAI–JED round trip, one passenger, Economy, departing at least ten days ahead. Show real filtering, both sort directions, full flight details, and comparison.
2. Open forecast; identify current fare, daily predictions, Wait, recommended purchase date, savings, timestamp, and disclaimer. Refresh. Show Book Now, tie handling, and unavailable prediction through explicit scenarios.
3. Register or sign in with the documented seeded account. Track the offer. Trigger a price drop and show the recorded price and resulting notification. Establish Wait then trigger Book Now and show the second alert type.
4. Disable only price alerts. Repeat a valid price drop and recommendation transition to demonstrate independent preferences. Show read notification state and historical tracking after a provider failure.
5. Change currency/class/airline preferences, reload, and start a new search. Log out and sign in as the second account to demonstrate isolation. Restart the backend and verify saved state remains.

A simulated clock in tests covers departure cutoff and six-hour waiting; the presentation's Run monitoring now bypasses waiting without changing real authentication/reset clocks. Keep a short optional recovery demonstration; do not make email setup the main demo.

## 16. Remaining ambiguities and proposed resolutions

The revised SRS and accepted diagrams settle the major conflicts and prediction request order. No behavioral conflict requiring a diagram revision was identified during reconciliation. The following details were not fixed by the SRS or user discussion. They are explicitly proposed here for review; they must not be presented as quoted SRS rules.

| Topic | Proposed implementation decision | Effect |
| --- | --- | --- |
| Passenger categories | 1–9 adults; one fare multiplier per passenger | No age-specific fare subsystem |
| Search horizon | Today through 180 days ahead | Clear supported date bounds |
| Return-day timing | Reject generated inbound journeys that depart before outbound arrival | Same-calendar-day return can work only if physically feasible |
| Filter semantics | All operating carriers; per-direction stop limit; outbound first-departure time | Labels and tests must match these meanings |
| Round-trip duration sort | Sum both journey elapsed durations, exclude time at destination | Comparable, useful duration measure |
| Tracking baseline | Initial successful quote and valid forecast initialize baselines | First subsequent monitoring run can alert |
| Failed prediction gap | Preserve prior valid recommendation baseline | Wait → unavailable → Book Now can alert |
| Missed monitoring slots | One catch-up observation on restart | No invented historical observations |
| Sessions/passwords | Seven-day sessions; 10–128 character passwords | Documented local account policy |
| Fixed FX values | Explicit synthetic fixture values in Section 8 | No live FX or accuracy claim |
| HTTPS | Default local HTTP; optional trusted local HTTPS instructions | NFR-04 remains partial until verified |
| Forecast partial response | Display only validated eligible dates; unavailable if none | No invented data points |

Raise a new user decision only when implementation reveals a material product or architecture change. Routine naming, code organization, and compatible dependency patches do not need another questionnaire.

## 17. Delivery status and completion gates

At the 5 December 2026 reconciliation, only design previews and preliminary unimplemented project scaffolding exist. No requirement is claimed complete. All seven SRS diagrams are accepted unchanged, and their domain terms, prediction sequence, tracking lifecycle, and DFD responsibilities are mapped above. This document and the [implementation plan](./implementation-plan.md) precede functional implementation. The next implementation chunk is the foundation and approved English-only shell.

Final delivery includes the working app, seeded routes/accounts/scenarios, a simple startup command, migration/seed instructions, automated checks, a demo walkthrough, source-and-test traceability, and simulation/limitation documentation. Data reset is an explicit optional command with a confirmation, never a startup side effect.

Completion requires all four functional modules to work together with persistence and user isolation. NFR-01/02 at 500 users, NFR-04 under default HTTP, and NFR-06 monthly availability must retain their actual verification status rather than being checked off to make the matrix look complete.


## Delivery reconciliation — 5 December 2026

The application is implemented with the agreed FastAPI, React/TypeScript/Vite, SQLite, owned UI components, Lucide, and Recharts stack. The seven accepted course diagrams remain unchanged. The source is intentionally simpler than the proposed file tree: relational models are together in `backend/app/database.py`; route handlers are in `main.py`; shared monitoring/intelligence logic is in `services.py`; deterministic provider logic is in `flights.py`; directional reference schedules are in `schedules.py`. React uses hash navigation for the local single-origin build.

Search now covers all 15 corridors between the six airports in both directions, with eight actual airlines and curated service numbers. The schedule catalog is a recurring demonstration fixture, not a current inventory feed. Operating days are simplified to recurring templates; future-day operation is not verified. Low-cost carriers have Economy only, Premium Economy is restricted to DXB–LHR, and available cabins depend on route/operator. Same-carrier hub connections use actual catalog legs and 90–300 minute layovers. Same-day returns require a two-hour destination stay. These realism corrections supersede unrestricted cabin multipliers and generated flight numbers in the initial implementation proposal. Historical tracked snapshots are retained unchanged.

All four functional modules have working API and UI flows. See `docs/traceability.md` for all 29 functional and eight non-functional rows, `docs/flight-data.md` for references, and `docs/verification.md` for the actual executed checks. Monthly availability, 500-user capacity, default HTTP's HTTPS compliance, and the complete viewport matrix remain unverified or partial as stated there.
