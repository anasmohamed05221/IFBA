# IFBA verification record

Executed 5 December 2026 on the local macOS demonstration environment. This record distinguishes executed checks from implementation inspection and remaining evidence gaps.

## Automated checks

- `.venv/bin/python -m pytest backend/tests -q`: **57 passed**. One non-failing Starlette/httpx deprecation warning from the installed test client.
- `npm --prefix frontend run build`: TypeScript strict compilation and Vite production build passed. Chart code is loaded separately from the main application bundle.
- Migrations and seed startup completed without overwriting existing user data. The local Uvicorn server restarted successfully with the expanded reference catalog.

`test_app.py` covers real API requests through FastAPI, SQLAlchemy writes and returned JSON: search validation/empty/failure/retry; stable fares and passenger totals; origin-local forecast eligibility, ties and savings; authentication/CSRF/session revocation; profile/password updates; reset expiry/reissue/single use/private email files; independent alert toggles; duplicate tracking and removal; monitoring baseline rules, unavailable forecasts, price-provider failure, idempotency, catch-up and departure cutoff; currency consistency; two-account ownership and scoped scenarios; database reopening and abrupt subprocess exit after committed preferences, quotes, notifications and read state.

`test_flight_data.py` covers all 30 directional airport pairs on 17 January 2027, 28 March 2027, and 1 May 2027. Every pair returns at least six curated choices in Economy, including connections. It checks unique flight numbers, operator prefixes, catalog membership, airport-local departure dates, elapsed block times, 90–300 minute same-carrier connections, stable identities/fares, January 17 CAI–JED's 16 direct services across five airlines, feasible same-day returns, and restricted cabin inventory. Data checks establish internal consistency, not live airline schedule accuracy.

## Executed Safari journeys

| Story / boundary | Observed evidence |
| --- | --- |
| Built UI → search API → rendered results | Cairo–Jeddah, 23–30 December, returned **21 of 21 flights** in the browser. Cards showed distinct flight numbers, outbound/return times, total EGP fare, airlines and overnight indicators. |
| Airline filter → rendered subset → reset | EgyptAir checkbox changed the count to **5 of 21 flights**, with the active filter stated. Clear filters restored all 21. |
| Comparison selection and limit | Four flights selected; a fifth produced “You can compare up to four flights.” Comparison dialog displayed four fares, durations, departure/arrival times, stops and class/passenger basis. |
| Selected result → prediction API → chart/table | Flight `F3 762` / return `F3 761` showed Wait, total EGP 10,646.50, minimum EGP 9,156.00 on 8 December, savings EGP 1,490.50. Expanded daily table contained seven prices; Refresh forecast produced success feedback. |
| Responsive search | Safari Responsive Design Mode at **390×844** showed the stacked home search, mobile Filters button, mobile sort control and flight cards. Mobile filters opened and changed results. Full viewport overflow assertions were not automated. |
| Authentication → account-specific data | Separate private Safari window signed in as seeded `second@example.com`, displayed Sam/EGP, and did not show the other account's tracked flight. The user's Anas account was not used for test mutations. |
| Track → price update → notification | Tracked a new flight. Price drop + Run monitoring now checked one active flight. Notification showed EGP 10,646.50 → **EGP 9,368.50** and unread count 1. |
| Recommendation monitoring → notification history | Rising prices scenario generated a **Wait → Book Now** alert. History showed the recommendation alert and retained the earlier price-drop alert; unread count was 2. |
| Read history | Mark all read cleared the unread badge. |
| Untrack | Confirmation dialog described retained history. Stop tracking produced the “No tracked flights yet” state and success feedback for the test account. |
| Failure and recovery | Flight provider unavailable produced the dedicated error screen and Retry search. Restoring Normal service then retrying returned all **21 of 21** results. |
| Custom dropdown keyboard behavior | Arrow/Enter selection changed Economy → Premium Economy and back; service scenarios changed correctly through the same control. |

The private test session was closed and its scenario restored to Normal. The seeded second account retains two read test notifications as demonstration history and no active test tracking. Existing personal accounts and tracked snapshots were preserved.

## Review fixes and limitations

- Replaced arithmetic flight numbers and six generic offers with the researched directional catalog, expanded carrier coverage, feasible same-day returns, and conservative cabin inventory.
- Exposed flight numbers on cards, details, and comparison; exposed total/filtered result counts and active-filter clearing.
- Dropdown opening focuses the selected option and supports arrow-key entry. Trigger accessible labels include the selected value.
- Page/card entrance motion keeps text fully opaque, so a suspended/background animation does not leave the main content faded; movement and reduced-motion support remain.
- Decimal currency calculations were already correct; one test's binary-float equality was corrected to compare the rounded displayed currency value.

## Remaining evidence gaps

The exact full matrix of 360, 767, 768, 1024, 1440 and 1920px, every screen at each size, chart hover tooltips, every sort direction, calendar keyboard traversal and all dialog focus paths have not all been exhaustively exercised in the browser. Only the executed Safari journeys above are claimed. Responsive CSS and all six sorts are implemented and compile.

Account registration, password change/reset and all notification-toggle combinations have API integration evidence; their complete browser interaction matrix is not claimed. The last small accessibility/flight-number/entrance-motion changes passed compilation; a complete repeat of every visual journey after those changes was not performed.

No 500-user load test, month-long availability measurement, trusted HTTPS deployment check, hardware power-loss test, cross-browser matrix, or formal accessibility audit was run. These remain unverified; local HTTP does not meet the SRS HTTPS obligation. External flight data, future operation, price inventory, forecasts, FX and email delivery are simulations as detailed in `simulations-and-limitations.md` and `flight-data.md`.
