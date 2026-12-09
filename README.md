# IFBA · Intelligent Flight Booking Advisor

**Find your flight. Explore the forecast. Know when to buy.**

IFBA is a working academic web application that helps travelers compare flights, decide whether to **Book Now** or **Wait**, and follow changes in fares and recommendations. It implements the revised Software Requirements Specification through four connected modules: flight search, booking intelligence, monitoring, and user accounts.

Built with **React, TypeScript, FastAPI, and SQLite**. Runs locally with one command; no API keys or paid services are required.

![IFBA home screen with Cairo–Jeddah round-trip search, departure and return dates, travel class, and passenger controls](docs/screenshots/readme/home-screen.png)

[Run locally](#run-locally) · [Explore the application](#explore-the-application) · [Try the demo](#try-the-demo) · [Development](#development) · [Documentation](#documentation)

> **Academic demonstration:** flight schedules, prices, availability, ATOM forecasts, exchange rates, and email delivery are simulated. Search, accounts, comparisons, tracking, preferences, and in-app notifications work with persistent data. IFBA does not make reservations or process payments.

## Run locally

**Requirements:** Node.js 22.12 or later, npm, and either `uv` or Python 3.12. The demonstration supports macOS and Linux.

From the repository root:

```bash
./start.sh
```

Open **[http://127.0.0.1:8000](http://127.0.0.1:8000)**.

On first run, the script creates the Python environment, installs locked dependencies, builds the frontend, applies database migrations, and seeds demonstration accounts. First setup needs internet access to download dependencies. Once installed, the application and its assets run locally without external APIs.

| Demo account         | Password          | Initial currency |
| -------------------- | ----------------- | ---------------- |
| `demo@example.com`   | `FlightDemo2026!` | USD              |
| `second@example.com` | `FlightDemo2026!` | EGP              |

You can also register your own account. Seeding preserves existing accounts and their saved preferences. These credentials are intended for local demonstrations.

Press **Ctrl+C** in the terminal to stop the app. Accounts, sessions, preferences, tracked flights, price records, and notifications remain in the ignored `data/` directory and survive restarts.

## Explore the application

The screenshots below come from the implementation section of the project SRS. Their dates and fares are examples from the demonstration.

### Booking intelligence

The price forecast is IFBA's central feature. Explore daily predicted fares, a **Book Now / Wait** recommendation, the suggested purchase date, and estimated savings for the selected passengers and itinerary. Refresh the forecast, inspect its generation timestamp, or open the exact daily-price data.

![Daily price forecast showing a Wait recommendation, the lowest predicted fare, suggested purchase date, and estimated savings](docs/screenshots/readme/price-forecast.png)

The ATOM adapter produces consistent simulated forecasts. When predictions are unavailable or no eligible purchase dates remain before departure, the application withholds current advice instead of inventing a recommendation.

### Flight search and comparison

Search one-way or round-trip itineraries across six curated airports and eight real airlines. Results include flight numbers, outbound and return schedules, stops, journey duration, and total fares. Filter by airline, stops, price, or departure time; sort results; inspect flight details; and compare up to four flights using the same currency and fare basis.

<details>
<summary><strong>View search results and flight comparison</strong></summary>

**Search results:** filters, sorting, flight numbers, and itinerary totals.

![Flight results with airline and stop filters, sorting, EgyptAir flight numbers, schedules, and a total round-trip fare](docs/screenshots/readme/search-results.png)

**Comparison:** selected flights displayed side by side with their fares, flight numbers, duration, and schedules. On phones, comparison summaries stack vertically.

![EgyptAir, Saudia, and flynas itineraries compared by total fare, flight numbers, journey duration, schedules, and stops](docs/screenshots/readme/flight-comparison.png)

</details>

### Flight monitoring and notifications

Sign in to track an itinerary and view its starting fare, latest successful price, current recommendation, and last update. While the backend is running, checks run every six hours until the first departure. **Demo controls** can run the same monitoring logic immediately.

Price-drop and Wait-to-Book-Now alerts appear in the notification history, respect independent preferences, and support read/unread state. Failed updates preserve the last successful observations and identify historical data.

<details>
<summary><strong>View tracked flights and notifications</strong></summary>

**Tracked flights:** saved itinerary, fare baseline, latest price, and booking advice.

![Tracked Cairo–Jeddah itinerary showing its initial and latest total fare, a Wait recommendation, and last update](docs/screenshots/readme/tracked-flights.png)

**Notifications:** an in-app price-drop alert with a link back to its flight.

![Notification history showing a Cairo–Jeddah price-drop alert and controls to view the flight or mark notifications read](docs/screenshots/readme/notifications.png)

</details>

### Accounts and preferences

Register, sign in and out, update your profile, change or recover your password, and save currency, airline, and travel-class defaults. Each account has its own tracked flights, preferences, and notification history. Price-drop and booking-recommendation alerts can be enabled separately.

<details>
<summary><strong>View travel and notification preferences</strong></summary>

<img src="docs/screenshots/readme/account-preferences.png" alt="Account settings for preferred currency, travel class, airlines, and separate price-drop and booking-recommendation notification toggles" width="650">

</details>

## Try the demo

1. **Search:** choose Cairo → Jeddah, departure at least ten days ahead, and return about a week later. Filter the results and compare two or three flights.
2. **Explore advice:** open **View flight & forecast**, inspect the chart, recommendation, purchase date, and savings.
3. **Track:** sign in with a demo account and select **Track this flight**.
4. **Trigger alerts:** open **Demo controls → Price drop → Run monitoring now**. Then choose **Rising prices / Book Now** and run again. Open **Notifications** to inspect both alert types.
5. **Show preferences and isolation:** change the currency or alert settings, then sign in as the second demo user to show that saved tracking and notifications belong to each account.

Return Demo controls to **Normal service** when finished. Use **Flight provider unavailable** and **Prediction unavailable** to demonstrate failure handling. The [full presentation walkthrough](docs/demo-guide.md) covers these scenarios, password recovery, and persistence.

## How it is built

Development followed the revised SRS through design, implementation, and verification, with requirements mapped to application code and tests. Local service adapters simulate the external flight provider and ATOM without requiring paid infrastructure.

| Part        | Technology and responsibility                                                               |
| ----------- | ------------------------------------------------------------------------------------------- |
| Interface   | React and TypeScript, custom travel UI, Tailwind CSS, Radix UI primitives, and Lucide icons |
| Charts      | Recharts for interactive daily-price forecasts                                              |
| Backend     | FastAPI for authentication, search, recommendations, tracking, and notifications            |
| Persistence | SQLite through SQLAlchemy, with Alembic migrations                                          |
| Tooling     | Vite, pytest, and Git                                                                       |

For the presentation, FastAPI serves the built frontend and API together. A shared service layer applies the same prediction and monitoring rules to manual requests and scheduled checks. SQLite stores user data, successful price observations, and notifications locally.

## Development

After initial setup, run the API tests and frontend checks from the repository root:

```bash
.venv/bin/python -m pytest backend/tests -q
npm --prefix frontend run build
```

The tests cover application behavior including account ownership, password-reset tokens, monitoring, and persistence after an abrupt restart. The frontend build runs TypeScript checks and compiles the application. See the [verification record](docs/verification.md) for recorded results and browser checks.

For frontend hot reload, use two terminals from the repository root:

```bash
# Terminal 1: backend
.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

```bash
# Terminal 2: frontend
npm --prefix frontend run dev
```

Vite runs at **http://127.0.0.1:5173** and proxies `/api` to FastAPI. For password-reset links during Vite development, export `IFBA_PUBLIC_URL=http://127.0.0.1:5173` before starting the backend. Use `./start.sh` for the presentation.

### Configuration and recovery emails

Optional configuration is documented in [.env.example](.env.example); export values before launching. No API keys are required.

Password-reset emails are stored as private local `.eml` files in `data/outbox/`. Open the newest message locally to follow its reset link. Links expire after 30 minutes and work once; email delivery itself is simulated.

If an existing virtual environment is missing dependencies, reinstall the locked backend requirements:

```bash
uv pip install --python .venv/bin/python -r backend/requirements.lock
```

For a virtual environment created with Python's `venv` and pip, use `.venv/bin/python -m pip install -r backend/requirements.lock` instead.

## Documentation

| Document                                                           | Contents                                               |
| ------------------------------------------------------------------ | ------------------------------------------------------ |
| [Presentation walkthrough](docs/demo-guide.md)                     | Demonstration flows, controls, and discussion points   |
| [Technical specification](design/specification.md)                 | Architecture, data model, screens, and business rules  |
| [Implementation plan](design/implementation-plan.md)               | Delivery phases and implementation status              |
| [Requirements traceability](docs/traceability.md)                  | Requirement-to-code and test checklist                 |
| [Flight data provenance](docs/flight-data.md)                      | Airline, route, and flight-number references           |
| [Simulations and limitations](docs/simulations-and-limitations.md) | External-service behavior and demonstration boundaries |
| [Verification record](docs/verification.md)                        | Automated checks, browser verification, and limits     |

The default local run uses HTTP. Production HTTPS compliance, performance with 500 concurrent users, and 99.5% monthly availability have not been verified. Simulated fares and forecasts do not establish real-world prediction accuracy or live flight availability.
