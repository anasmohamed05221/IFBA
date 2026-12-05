# Intelligent Flight Booking Advisor

A working academic demonstration of flight search, price intelligence, monitoring, and user preferences, based on Section 6 of the revised SRS. The seven course diagrams are preserved as accepted.

## Run locally

Requirements: Node.js 22.12+ (24 recommended), npm, and either [uv](https://docs.astral.sh/uv/) or Python 3.12. macOS and Linux are the supported demonstration environments.

```bash
./start.sh
```

The script creates a Python environment if needed, installs locked dependencies on first setup, builds the frontend, applies migrations, seeds demo accounts without overwriting existing accounts, and starts IFBA at **http://127.0.0.1:8000**. Initial setup needs internet access to download dependencies. After setup, the built app and its assets run locally without external APIs.

If an existing virtualenv is missing dependencies:

```bash
uv pip install --python .venv/bin/python -r backend/requirements.lock
```

| Demo account | Password | Default currency |
| --- | --- | --- |
| `demo@example.com` | `FlightDemo2026!` | USD |
| `second@example.com` | `FlightDemo2026!` | EGP |

You can also register a new account. Seeded credentials are for local demonstration only. Stop the server with Ctrl+C. Saved accounts, preferences, sessions, tracking, prices, and notifications stay in the ignored `data/` directory.

## What works

- One-way and round-trip search across six curated airports and eight actual airlines, with researched flight numbers, connecting/direct flights, passenger and class totals, filters, six sort modes, details, and comparison of up to four flights.
- Daily price charts, Book Now/Wait decisions, earliest minimum purchase date, estimated savings, refresh timestamps, and unavailable/historical states.
- Accounts, HttpOnly cookie sessions, profile/password updates, password recovery, four currencies, airline/class defaults, and independent alert preferences.
- Persistent tracking, six-hour monitoring, owner-isolated in-app price-drop and recommendation alerts, notification history/read state, and immediate monitoring through Demo controls.
- The approved neural-flight identity, English-only travel interface, custom input controls, responsive layouts, and reduced-motion-aware transitions.

Flights, ATOM forecasts, FX rates, and reset-email delivery are simulated. There are no actual reservations or payments. Airline/flight-number references are documented in [flight data provenance](docs/flight-data.md). See [simulation boundaries and limitations](docs/simulations-and-limitations.md).

## Presentation

Follow the [demo walkthrough](docs/demo-guide.md). Start with CAI–JED, departing at least ten days ahead, with a return a week later. Sign in, track a flight, then use **Demo controls → Price drop → Run monitoring now**. Switch to **Rising prices / Book Now** and run again to demonstrate a recommendation alert.

## Development and checks

```bash
# Run API tests, including ownership, reset tokens, monitoring and abrupt restart:
.venv/bin/python -m pytest backend/tests -q

# Typecheck and compile the React application:
cd frontend
npm run build
```

For frontend hot reload, run these in separate terminals from the repository root:

```bash
.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
npm --prefix frontend run dev
```

Vite serves http://127.0.0.1:5173 and proxies `/api` to FastAPI. For reset links during Vite development, export `IFBA_PUBLIC_URL=http://127.0.0.1:5173` before starting the backend. Prefer `./start.sh` for the presentation: it serves the built frontend and API together.

Configuration is documented in [.env.example](.env.example); export values before launching. No API keys are required. Password-reset emails are private local `.eml` files under `data/outbox/`, not a public HTTP inbox. A link lasts 30 minutes and can be used once.

## Design and traceability

- [Technical specification](design/specification.md)
- [Implementation plan and delivery status](design/implementation-plan.md)
- [Requirement-to-code and test checklist](docs/traceability.md)
- [Verification record](docs/verification.md)
- [Browser design reference](design/main-screens.html)

The default local run uses HTTP. HTTPS compliance, 500-concurrent-user performance, and 99.5% monthly availability are **not claimed as verified**.
