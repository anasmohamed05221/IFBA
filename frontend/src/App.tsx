import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowRightLeft,
  Bell,
  Bookmark,
  BookmarkCheck,
  ChartNoAxesCombined,
  CheckCheck,
  ChevronLeft,
  CircleCheck,
  CircleDot,
  CircleHelp,
  Clock3,
  Info,
  LockKeyhole,
  LogOut,
  MapPin,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  RefreshCw,
  Search,
  Settings2,
  SlidersHorizontal,
  TrendingDown,
  UserRound,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  dayLabel,
  duration,
  flightNumber,
  initializeCsrf,
  isoDay,
  localTime,
  money,
  stamp,
  type Criteria,
  type Flight,
  type Meta,
  type Notice,
  type Preferences,
  type Prediction,
  type Tracked,
  type User,
} from "./lib";
import { Button } from "./components/ui/button";
import { DatePicker, Modal, Select, Toggle } from "./components/ui/controls";
import { FlightCard, FlightDates, RouteLabel } from "./components/FlightCard";
const Intelligence = lazy(() =>
  import("./components/Intelligence").then((module) => ({
    default: module.Intelligence,
  })),
);

type Page =
  "home" | "results" | "intelligence" | "tracked" | "notifications" | "account";
const pageNames: Page[] = [
  "home",
  "results",
  "intelligence",
  "tracked",
  "notifications",
  "account",
];
const scenarios = [
  { value: "normal", label: "Normal service" },
  { value: "price_drop", label: "Price drop" },
  { value: "book_now", label: "Rising prices / Book Now" },
  { value: "empty_results", label: "Successful empty search" },
  { value: "provider_failure", label: "Flight provider unavailable" },
  { value: "prediction_failure", label: "Prediction unavailable" },
  { value: "tied_minimum", label: "Tied minimum prices" },
];
const initialCriteria: Criteria = {
  origin: "CAI",
  destination: "JED",
  departure_date: isoDay(18),
  return_date: isoDay(25),
  passengers: 1,
  travel_class: "Economy",
};
function Logo() {
  return (
    <svg viewBox="0 0 48 48" className="brand-logo" aria-hidden="true">
      <g transform="translate(3 3) scale(.9) rotate(-38 24 24)">
        <path
          d="M23 7C20 3 13 5 12 10C7 9 3 14 5 19C1 22 2 28 6 30C4 36 9 41 14 40C17 45 24 42 25 38"
          fill="none"
          stroke="#ff526b"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12 11L17 18L10 26L17 34L14 40M17 18L24 15M10 26L21 26M17 34L25 38"
          fill="none"
          stroke="#ff526b"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g fill="#ff526b">
          <circle cx="12" cy="11" r="2.3" />
          <circle cx="17" cy="18" r="2.3" />
          <circle cx="10" cy="26" r="2.3" />
          <circle cx="17" cy="34" r="2.3" />
          <circle cx="21" cy="26" r="2" />
        </g>
        <path
          d="M21 26L24.241085 21.075459"
          stroke="#ff526b"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <g transform="rotate(38 33 20)">
          <g transform="translate(33 20) scale(1.04) translate(-33 -20)">
            <g transform="translate(21 8)">
              <Plane width={24} height={24} strokeWidth={1.9} />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default function App() {
  const [meta, setMeta] = useState<Meta | null>(null),
    [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    [fatal, setFatal] = useState("");
  const initialHash = location.hash.slice(1).split("/");
  const [page, setPage] = useState<Page>(
      pageNames.includes(initialHash[0] as Page)
        ? (initialHash[0] as Page)
        : "home",
    ),
    [offerId, setOfferId] = useState(initialHash[1] || "");
  const [criteria, setCriteria] = useState<Criteria>(initialCriteria),
    [searchContext, setSearchContext] = useState<Criteria>(initialCriteria),
    [flights, setFlights] = useState<Flight[]>([]),
    [searchBusy, setSearchBusy] = useState(false),
    [searchError, setSearchError] = useState(""),
    [searched, setSearched] = useState(false);
  const [airlines, setAirlines] = useState<string[]>([]),
    [stopFilter, setStopFilter] = useState("any"),
    [priceLimit, setPriceLimit] = useState(0),
    [departureRange, setDepartureRange] = useState<[number, number]>([0, 23]),
    [sort, setSort] = useState("price_asc"),
    [filtersOpen, setFiltersOpen] = useState(false),
    [compareIds, setCompareIds] = useState<string[]>([]),
    [compareOpen, setCompareOpen] = useState(false);
  const [selected, setSelected] = useState<Flight | null>(null),
    [prediction, setPrediction] = useState<Prediction | null>(null),
    [forecastBusy, setForecastBusy] = useState(false),
    [forecastError, setForecastError] = useState("");
  const [tracks, setTracks] = useState<Tracked[]>([]),
    [notices, setNotices] = useState<Notice[]>([]),
    [privateError, setPrivateError] = useState(""),
    [privateBusy, setPrivateBusy] = useState(false);
  const [auth, setAuth] = useState<
      "login" | "register" | "forgot" | "reset" | null
    >(new URLSearchParams(location.search).has("reset") ? "reset" : null),
    [authError, setAuthError] = useState(""),
    [authBusy, setAuthBusy] = useState(false),
    [authMessage, setAuthMessage] = useState("");
  const [demoOpen, setDemoOpen] = useState(false),
    [scenario, setScenario] = useState("normal"),
    [pending, setPending] = useState(""),
    [toast, setToast] = useState(""),
    [passwordOpen, setPasswordOpen] = useState(false),
    [removeTrack, setRemoveTrack] = useState<Tracked | null>(null);
  const [profileName, setProfileName] = useState(""),
    [preferences, setPreferences] = useState<Preferences>({
      currency: "USD",
      travel_class: "Economy",
      airlines: [],
      price_alerts: true,
      recommendation_alerts: true,
    });
  const currency = user?.preferences.currency || "USD";
  const searchSequence = useRef(0),
    forecastSequence = useRef(0),
    activeUser = useRef<string | null>(null);
  activeUser.current = user?.id || null;

  useEffect(() => {
    let alive = true;
    Promise.all([
      api<Meta>("/meta"),
      api<{ user: User | null }>("/auth/me"),
      initializeCsrf(),
      api<{ scenario: string }>("/demo/state"),
    ])
      .then(([m, account, , demo]) => {
        if (alive) {
          setMeta(m);
          setUser(account.user);
          setScenario(demo.scenario);
          setReady(true);
        }
      })
      .catch((e) => {
        if (alive) setFatal(e.message);
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4200);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    function hash() {
      const [route, id] = location.hash.slice(1).split("/");
      if (pageNames.includes(route as Page)) {
        setPage(route as Page);
        setOfferId(id || "");
        setCompareOpen(false);
      }
    }
    window.addEventListener("hashchange", hash);
    return () => window.removeEventListener("hashchange", hash);
  }, []);
  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setPreferences(user.preferences);
      setCriteria((c) => ({
        ...c,
        travel_class: user.preferences.travel_class,
      }));
      setAirlines(user.preferences.airlines);
    } else {
      setTracks([]);
      setNotices([]);
    }
  }, [user]);
  useEffect(() => {
    if (ready && user) void loadPrivate();
  }, [ready, user?.id, currency]); // Current account owns all private data.
  useEffect(() => {
    if (!ready || page !== "intelligence" || !offerId) return;
    let cancelled = false;
    const sequence = ++forecastSequence.current;
    setSelected(null);
    setPrediction(null);
    setForecastBusy(true);
    setForecastError("");
    api<Flight>(`/flights/${offerId}`)
      .then((f) => {
        if (!cancelled && sequence === forecastSequence.current) setSelected(f);
        return api<Prediction>(`/flights/${offerId}/prediction`, "POST", {});
      })
      .then((p) => {
        if (!cancelled && sequence === forecastSequence.current)
          setPrediction(p);
      })
      .catch((e) => {
        if (!cancelled && sequence === forecastSequence.current)
          setForecastError(e.message);
      })
      .finally(() => {
        if (!cancelled && sequence === forecastSequence.current)
          setForecastBusy(false);
      });
    return () => {
      cancelled = true;
      forecastSequence.current++;
    };
  }, [ready, page, offerId, currency]);
  useEffect(() => {
    if (!ready || !searched) return;
    const sequence = ++searchSequence.current;
    api<{ flights: Flight[] }>("/flights/search", "POST", searchContext)
      .then((r) => {
        if (sequence === searchSequence.current) setFlights(r.flights);
      })
      .catch((e) => {
        if (sequence === searchSequence.current) setSearchError(e.message);
      });
  }, [currency]);

  function navigate(next: Page, id = "") {
    setPage(next);
    setOfferId(id);
    setCompareOpen(false);
    location.hash = next + (id ? "/" + id : "");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function loadPrivate() {
    if (!user) return;
    const userId = user.id;
    setPrivateBusy(true);
    setPrivateError("");
    try {
      const [t, n] = await Promise.all([
        api<{ tracked: Tracked[] }>("/tracked"),
        api<{ notifications: Notice[] }>("/notifications"),
      ]);
      if (activeUser.current === userId) {
        setTracks(t.tracked);
        setNotices(n.notifications);
      }
    } catch (e) {
      if (activeUser.current === userId) setPrivateError((e as Error).message);
    } finally {
      if (activeUser.current === userId) setPrivateBusy(false);
    }
  }
  async function task(
    key: string,
    action: () => Promise<void>,
    success?: string,
  ) {
    if (pending) return;
    setPending(key);
    try {
      await action();
      if (success) setToast(success);
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setPending("");
    }
  }
  async function runSearch(e?: FormEvent, override?: Partial<Criteria>) {
    e?.preventDefault();
    const sequence = ++searchSequence.current;
    const values = { ...criteria, ...override };
    setCriteria(values);
    setSearchContext(values);
    setCompareIds([]);
    setSearchError("");
    setSearchBusy(true);
    setSearched(true);
    navigate("results");
    try {
      const result = await api<{ flights: Flight[] }>(
        "/flights/search",
        "POST",
        values,
      );
      if (sequence === searchSequence.current) {
        setFlights(result.flights);
        setPriceLimit(0);
      }
    } catch (error) {
      if (sequence === searchSequence.current) {
        setFlights([]);
        setSearchError((error as Error).message);
      }
    } finally {
      if (sequence === searchSequence.current) setSearchBusy(false);
    }
  }
  async function refreshForecast() {
    if (!selected) return;
    const sequence = ++forecastSequence.current;
    setForecastBusy(true);
    setForecastError("");
    try {
      const p = await api<Prediction>(
        `/flights/${selected.id}/prediction`,
        "POST",
        {},
      );
      if (sequence === forecastSequence.current) {
        setPrediction(p);
        setToast("Forecast refreshed.");
      }
    } catch (e) {
      if (sequence === forecastSequence.current)
        setForecastError((e as Error).message);
    } finally {
      if (sequence === forecastSequence.current) setForecastBusy(false);
    }
  }
  function openAuth(mode: "login" | "register" | "forgot" | "reset") {
    setAuth(mode);
    setAuthError("");
    setAuthMessage("");
  }
  async function submitAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setAuthBusy(true);
    setAuthError("");
    try {
      if (auth === "forgot") {
        const r = await api<{ message: string }>(
          "/auth/forgot-password",
          "POST",
          { email: data.get("email") },
        );
        setAuthMessage(
          r.message +
            " For this local demo, open the email file in data/outbox.",
        );
      } else if (auth === "reset") {
        await api("/auth/reset-password", "POST", {
          token: new URLSearchParams(location.search).get("reset"),
          password: data.get("password"),
        });
        history.replaceState(null, "", location.pathname + location.hash);
        setAuth("login");
        setAuthMessage("Password reset. Sign in with your new password.");
        setUser(null);
      } else {
        const body: Record<string, unknown> = {
          email: data.get("email"),
          password: data.get("password"),
        };
        if (auth === "register") body.name = data.get("name");
        const r = await api<{ user: User }>(`/auth/${auth}`, "POST", body);
        setUser(r.user);
        setScenario((await api<{ scenario: string }>("/demo/state")).scenario);
        setAuth(null);
        setToast(
          auth === "register" ? "Your account is ready." : "Welcome back.",
        );
      }
    } catch (error) {
      const e = error as ApiError;
      setAuthError(
        e.fields
          ? Object.entries(e.fields)
              .map(([k, v]) => `${k.replaceAll("_", " ")}: ${v}`)
              .join(" ")
          : e.message,
      );
    } finally {
      setAuthBusy(false);
    }
  }
  async function trackFlight() {
    if (!user) {
      openAuth("login");
      return;
    }
    if (!selected) return;
    await task(
      "track",
      async () => {
        await api("/tracked", "POST", { offer_id: selected.id });
        await loadPrivate();
      },
      "Flight added to your tracking list.",
    );
  }
  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    await task(
      "profile",
      async () => {
        await api("/account", "PATCH", { name: profileName });
        const r = await api<{ user: User }>(
          "/preferences",
          "PATCH",
          preferences,
        );
        setUser(r.user);
      },
      "Your profile and preferences were saved.",
    );
  }
  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    await task(
      "password",
      async () => {
        await api("/account/password", "POST", {
          current_password: d.get("current_password"),
          new_password: d.get("new_password"),
        });
        setPasswordOpen(false);
      },
      "Password updated. Other sessions have been signed out.",
    );
  }
  function compare(id: string) {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((x) => x !== id);
      if (current.length === 4) {
        setToast("You can compare up to four flights.");
        return current;
      }
      return [...current, id];
    });
  }
  const city = (code: string) =>
    meta?.airports.find((a) => a.code === code)?.city || code;
  const zone = (code: string) =>
    meta?.airports.find((a) => a.code === code)?.zone || "UTC";
  const airportOptions =
    meta?.airports.map((a) => ({
      value: a.code,
      label: `${a.city} (${a.code})`,
    })) || [];
  const classOptions =
    meta?.classes.map((value) => ({ value, label: value })) || [];
  const maximum = Math.max(1, ...flights.map((f) => Math.ceil(f.price)));
  const filtered = flights
    .filter(
      (f) =>
        (!airlines.length || f.airlines.every((a) => airlines.includes(a))) &&
        (stopFilter === "any" || f.stops === Number(stopFilter)) &&
        (!priceLimit || f.price <= priceLimit) &&
        (() => {
          const hour = Number(
            localTime(f.outbound[0].departure, zone(f.origin)).slice(0, 2),
          );
          return hour >= departureRange[0] && hour <= departureRange[1];
        })(),
    )
    .sort((a, b) => {
      const [field, direction] = sort.split("_");
      const x =
        field === "price"
          ? a.price
          : field === "duration"
            ? a.duration
            : a.first_departure;
      const y =
        field === "price"
          ? b.price
          : field === "duration"
            ? b.duration
            : b.first_departure;
      return (
        (x - y) * (direction === "asc" ? 1 : -1) || a.id.localeCompare(b.id)
      );
    });
  const selectedTrack = tracks.find(
    (t) => t.flight.id === offerId && t.status === "active",
  );
  const unread = notices.filter((n) => !n.read_at).length;

  function searchForm() {
    return (
      <form onSubmit={runSearch} className="search-wrap">
        <div className="wrap">
          <span className="search-tab">
            <Plane /> Flights
          </span>
          <div className="search-options">
            <div className="trip-buttons">
              <button
                type="button"
                className={!criteria.return_date ? "active" : ""}
                onClick={() => setCriteria({ ...criteria, return_date: null })}
              >
                One-way
              </button>
              <button
                type="button"
                className={criteria.return_date ? "active" : ""}
                onClick={() =>
                  setCriteria({
                    ...criteria,
                    return_date:
                      criteria.departure_date > isoDay(25)
                        ? criteria.departure_date
                        : isoDay(25),
                  })
                }
              >
                Round-trip
              </button>
            </div>
            <label className="direct-label">
              <input
                type="checkbox"
                checked={stopFilter === "0"}
                onChange={(e) => setStopFilter(e.target.checked ? "0" : "any")}
              />{" "}
              Direct flights only
            </label>
          </div>
          <div className="search-fields">
            <div className="airport-fields">
              <div className="airport-entry">
                <CircleDot />
                <Select
                  label="Origin"
                  value={criteria.origin}
                  options={airportOptions}
                  onChange={(origin) => setCriteria({ ...criteria, origin })}
                  searchable
                />
              </div>
              <div className="airport-entry">
                <MapPin />
                <Select
                  label="Destination"
                  value={criteria.destination}
                  options={airportOptions}
                  onChange={(destination) =>
                    setCriteria({ ...criteria, destination })
                  }
                  searchable
                />
              </div>
            </div>
            <div className="date-fields">
              <DatePicker
                label="Departure date"
                value={criteria.departure_date}
                onChange={(departure_date) =>
                  setCriteria({
                    ...criteria,
                    departure_date,
                    return_date:
                      criteria.return_date &&
                      criteria.return_date < departure_date
                        ? departure_date
                        : criteria.return_date,
                  })
                }
              />
              <DatePicker
                label="Return date"
                value={criteria.return_date || ""}
                disabled={!criteria.return_date}
                onChange={(return_date) =>
                  setCriteria({ ...criteria, return_date })
                }
              />
            </div>
            <div className="people-fields">
              <Select
                label="Travel class"
                value={criteria.travel_class}
                onChange={(travel_class) =>
                  setCriteria({ ...criteria, travel_class })
                }
                options={classOptions}
              />
              <Select
                label="Passenger count"
                value={String(criteria.passengers)}
                onChange={(v) =>
                  setCriteria({ ...criteria, passengers: Number(v) })
                }
                options={Array.from({ length: 9 }, (_, i) => ({
                  value: String(i + 1),
                  label: `${i + 1} ${i === 0 ? "Passenger" : "Passengers"}`,
                }))}
              />
            </div>
            <button
              className="search-button"
              type="submit"
              disabled={!ready || searchBusy}
            >
              <Search />
              <span>Search flights</span>
            </button>
          </div>
        </div>
      </form>
    );
  }
  function home() {
    return (
      <>
        <div className="hero">
          <div className="wrap hero-heading">
            <h1>
              Your next flight.
              <br />A better time to buy.
            </h1>
            <p>Find your flight. Explore the forecast. Make your decision.</p>
          </div>
          {searchForm()}
        </div>
        <main className="wrap">
          <div className="assurance">
            {[
              [
                <PlaneTakeoff />,
                "Find the right flight",
                "Compare schedules, stops and total fares.",
              ],
              [
                <ChartNoAxesCombined />,
                "Know when to buy",
                "Explore daily forecasts and a recommended purchase date.",
              ],
              [
                <Bell />,
                "Keep an eye on prices",
                "Track a flight and get notified when things change.",
              ],
            ].map(([icon, title, copy], i) => (
              <div className="assurance-item" key={i}>
                {icon}
                <div>
                  <strong>{title}</strong>
                  <p>{copy}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="home-section-title">
            <h2>Explore our flight network</h2>
            <p>
              Start with a route, then compare flights and inspect the price
              forecast.
            </p>
          </div>
          <div className="route-cards">
            {[
              ["Jeddah", "JED", "gold"],
              ["Dubai", "DXB", ""],
              ["London", "LHR", "blue"],
            ].map(([name, code, tone]) => (
              <article className="card destination" key={code}>
                <div className={"destination-art " + tone}>
                  <PlaneLanding />
                </div>
                <div className="destination-info">
                  <h3>Cairo to {name}</h3>
                  <p>CAI – {code} · One-way or round-trip</p>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      void runSearch(undefined, {
                        origin: "CAI",
                        destination: code,
                      })
                    }
                  >
                    Explore flights
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </main>
      </>
    );
  }
  function filterPanel() {
    return (
      <aside className={`card filters ${filtersOpen ? "open" : ""}`}>
        <div className="row spread">
          <h3>Filter flights</h3>
          <Button
            variant="ghost"
            onClick={() => {
              setAirlines([]);
              setStopFilter("any");
              setPriceLimit(0);
              setDepartureRange([0, 23]);
            }}
          >
            Reset
          </Button>
        </div>
        <div className="filter-section">
          <h4>Stops per direction</h4>
          <Select
            label="Maximum stops"
            value={stopFilter}
            onChange={setStopFilter}
            options={[
              { value: "any", label: "Any stops" },
              { value: "0", label: "Nonstop" },
              { value: "1", label: "1 stop" },
            ]}
          />
        </div>
        <div className="filter-section">
          <h4>Airlines</h4>
          {Object.entries(meta!.airlines).map(([code, name]) => (
            <label className="check-row" key={code}>
              <span>
                <input
                  type="checkbox"
                  checked={airlines.includes(code)}
                  onChange={(e) =>
                    setAirlines(
                      e.target.checked
                        ? [...airlines, code]
                        : airlines.filter((a) => a !== code),
                    )
                  }
                />{" "}
                {name}
              </span>
            </label>
          ))}
        </div>
        <div className="filter-section">
          <h4>Total price</h4>
          <input
            className="range"
            type="range"
            min={1}
            max={maximum}
            value={priceLimit || maximum}
            aria-label="Maximum total price"
            onChange={(e) => setPriceLimit(Number(e.target.value))}
          />
          <div className="filter-price">
            <span>Up to</span>
            <span>{money(priceLimit || maximum, currency)}</span>
          </div>
        </div>
        <div className="filter-section">
          <h4>Outbound departure</h4>
          <div className="hour-filters">
            <label>
              From
              <input
                aria-label="Earliest departure hour"
                type="number"
                min="0"
                max="23"
                value={departureRange[0]}
                onChange={(e) =>
                  setDepartureRange([Number(e.target.value), departureRange[1]])
                }
              />
            </label>
            <label>
              Until
              <input
                aria-label="Latest departure hour"
                type="number"
                min="0"
                max="23"
                value={departureRange[1]}
                onChange={(e) =>
                  setDepartureRange([departureRange[0], Number(e.target.value)])
                }
              />
            </label>
          </div>
          <small className="muted">Origin local time, 0–23h</small>
        </div>
      </aside>
    );
  }
  function results() {
    return (
      <>
        <div className="search-summary">
          <div className="wrap row spread">
            <div>
              <div className="summary-route">
                {city(searchContext.origin)} <ArrowRightLeft size={18} />{" "}
                {city(searchContext.destination)}
              </div>
              <div className="summary-details">
                {dayLabel(searchContext.departure_date)}
                {searchContext.return_date
                  ? " – " + dayLabel(searchContext.return_date)
                  : ""}{" "}
                · {searchContext.passengers} adults ·{" "}
                {searchContext.travel_class} ·{" "}
                {searchContext.return_date ? "Round-trip" : "One-way"}
              </div>
            </div>
            <Button variant="outline" onClick={() => navigate("home")}>
              <Search /> Edit search
            </Button>
          </div>
        </div>
        <main className="wrap section">
          <div className="page-heading">
            <div>
              <h2>
                Flights from {city(searchContext.origin)} to{" "}
                {city(searchContext.destination)}
              </h2>
              <p>
                {searchBusy
                  ? "Searching curated flight schedules…"
                  : `${filtered.length} of ${flights.length} flights · Total fare for your entire trip`}
              </p>
              {!searchBusy &&
                (airlines.length > 0 ||
                  stopFilter !== "any" ||
                  priceLimit > 0 ||
                  departureRange[0] !== 0 ||
                  departureRange[1] !== 23) && (
                  <div className="active-filters">
                    <span>
                      Filters:{" "}
                      {[
                        airlines.length
                          ? airlines.map((a) => meta!.airlines[a]).join(", ")
                          : "",
                        stopFilter !== "any"
                          ? stopFilter === "0"
                            ? "Nonstop"
                            : "1 stop"
                          : "",
                        priceLimit
                          ? `Up to ${money(priceLimit, currency)}`
                          : "",
                        departureRange[0] !== 0 || departureRange[1] !== 23
                          ? `Departure ${departureRange[0]}:00–${departureRange[1]}:59`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setAirlines([]);
                        setStopFilter("any");
                        setPriceLimit(0);
                        setDepartureRange([0, 23]);
                      }}
                    >
                      Clear filters
                    </Button>
                  </div>
                )}
            </div>
            <Button
              variant="outline"
              className="mobile-filter"
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              <SlidersHorizontal /> Filters
            </Button>
            <div className="desktop-only">
              <Select
                label="Sort flights"
                value={sort}
                onChange={setSort}
                options={[
                  { value: "price_asc", label: "Price: low to high" },
                  { value: "price_desc", label: "Price: high to low" },
                  { value: "duration_asc", label: "Duration: shortest first" },
                  { value: "duration_desc", label: "Duration: longest first" },
                  {
                    value: "departure_asc",
                    label: "Departure: earliest first",
                  },
                  { value: "departure_desc", label: "Departure: latest first" },
                ]}
              />
            </div>
          </div>
          {searchError ? (
            <Empty title="Flight service unavailable" text={searchError}>
              <Button onClick={() => void runSearch(undefined, searchContext)}>
                <RefreshCw /> Retry search
              </Button>
            </Empty>
          ) : !searched ? (
            <Empty
              title="Start a flight search"
              text="Choose your route and dates to compare flights."
            >
              <Button onClick={() => navigate("home")}>Search flights</Button>
            </Empty>
          ) : (
            <div className="results-layout">
              {filterPanel()}
              <div>
                <div className="card sort-tabs">
                  {[
                    ["price_asc", "Cheapest"],
                    ["duration_asc", "Fastest"],
                    ["departure_asc", "Earliest"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      className={sort === value ? "active" : ""}
                      onClick={() => setSort(value)}
                    >
                      <strong>{label}</strong>
                      <small>
                        {label === "Cheapest"
                          ? "Lowest total fare"
                          : label === "Fastest"
                            ? "Shortest total journey"
                            : "First outbound departure"}
                      </small>
                    </button>
                  ))}
                </div>
                <div className="mobile-sort">
                  <Select
                    label="Sort order"
                    value={sort}
                    onChange={setSort}
                    options={[
                      "price_asc",
                      "price_desc",
                      "duration_asc",
                      "duration_desc",
                      "departure_asc",
                      "departure_desc",
                    ].map((value) => ({
                      value,
                      label: value
                        .replace("_asc", ": ascending")
                        .replace("_desc", ": descending"),
                    }))}
                  />
                </div>
                {searchBusy ? (
                  <LoadingCards />
                ) : filtered.length ? (
                  filtered.map((f, i) => (
                    <FlightCard
                      key={f.id}
                      flight={f}
                      meta={meta!}
                      best={i === 0 && sort === "price_asc"}
                      selected={compareIds.includes(f.id)}
                      onCompare={() => compare(f.id)}
                      onOpen={() => navigate("intelligence", f.id)}
                    />
                  ))
                ) : (
                  <Empty
                    title={
                      flights.length
                        ? "No flights match these filters"
                        : "No flights match this search"
                    }
                    text={
                      flights.length
                        ? "Try clearing your airline, price, stop, or time filters."
                        : "Try another route, date, or travel class. Some cabins are only offered on selected routes and airlines."
                    }
                  />
                )}
                <div className="compare-tray">
                  <p>
                    <strong>{compareIds.length} flights selected</strong>
                    <br />
                    Compare up to four itineraries
                  </p>
                  <Button
                    variant="outline"
                    className="white-outline"
                    disabled={compareIds.length < 2}
                    onClick={() => setCompareOpen(true)}
                  >
                    Compare flights
                  </Button>
                </div>
                <p className="screen-note">
                  Choose a flight to see advice for that exact itinerary,
                  passenger count and class.
                </p>
              </div>
            </div>
          )}
        </main>
      </>
    );
  }
  function details() {
    return (
      <main className="wrap section">
        <div className="page-heading">
          <div>
            <h2>
              {selected
                ? `${city(selected.origin)} to ${city(selected.destination)}`
                : "Flight intelligence"}
            </h2>
            {selected && (
              <p>
                <FlightDates flight={selected} /> · {selected.passengers}{" "}
                {selected.passengers === 1 ? "adult" : "adults"} ·{" "}
                {selected.travel_class}
              </p>
            )}
          </div>
          <Button variant="outline" onClick={() => navigate("results")}>
            <ChevronLeft /> Back to results
          </Button>
        </div>
        {!selected && forecastBusy ? (
          <LoadingCards />
        ) : !selected ? (
          <Empty
            title="Flight unavailable"
            text={
              forecastError ||
              "Please choose a flight from your search results."
            }
          >
            <Button onClick={() => navigate("home")}>Search flights</Button>
          </Empty>
        ) : (
          <div className="intelligence-grid">
            <div className="main-column">
              <Suspense
                fallback={<div className="skeleton-chart">Loading chart…</div>}
              >
                <Intelligence
                  prediction={prediction}
                  busy={forecastBusy}
                  error={forecastError}
                  onRefresh={() => void refreshForecast()}
                />
              </Suspense>
              <section className="card itinerary-card">
                <h3 className="itinerary-title">
                  <Plane /> Your itinerary
                </h3>
                {[selected.outbound, selected.inbound]
                  .filter((legs) => legs.length)
                  .map((legs, index) => (
                    <div key={index}>
                      <div className="journey-heading">
                        <strong>
                          {index ? "Return" : "Outbound"} ·{" "}
                          {dayLabel(
                            index
                              ? selected.return_date!
                              : selected.departure_date,
                          )}
                        </strong>
                        <span className="muted">
                          {duration(
                            (new Date(legs.at(-1)!.arrival).getTime() -
                              new Date(legs[0].departure).getTime()) /
                              60000,
                          )}
                        </span>
                      </div>
                      {legs.map((leg, i) => (
                        <div key={i}>
                          <div className="segment-carrier">
                            {meta!.airlines[leg.airline]} ·{" "}
                            {flightNumber(leg.flight_number)}
                          </div>
                          <div className="segment-detail">
                            <div className="segment-rail">
                              <CircleDot />
                              <div className="rail" />
                              <MapPin />
                            </div>
                            <div className="segment-info">
                              <div>
                                <strong>
                                  {localTime(leg.departure, zone(leg.origin))} ·{" "}
                                  {
                                    meta!.airports.find(
                                      (a) => a.code === leg.origin,
                                    )?.name
                                  }{" "}
                                  ({leg.origin})
                                </strong>
                                <small>
                                  {new Date(leg.departure).toLocaleDateString(
                                    "en-GB",
                                    {
                                      timeZone: zone(leg.origin),
                                      day: "numeric",
                                      month: "short",
                                    },
                                  )}{" "}
                                  · {zone(leg.origin)}
                                </small>
                              </div>
                              <div>
                                <strong>
                                  {localTime(
                                    leg.arrival,
                                    zone(leg.destination),
                                  )}{" "}
                                  ·{" "}
                                  {
                                    meta!.airports.find(
                                      (a) => a.code === leg.destination,
                                    )?.name
                                  }{" "}
                                  ({leg.destination})
                                </strong>
                                <small>
                                  {new Date(leg.arrival).toLocaleDateString(
                                    "en-GB",
                                    {
                                      timeZone: zone(leg.destination),
                                      day: "numeric",
                                      month: "short",
                                    },
                                  )}{" "}
                                  · {zone(leg.destination)}
                                </small>
                              </div>
                            </div>
                          </div>
                          {i < legs.length - 1 && (
                            <div className="layover">
                              Layover in {city(leg.destination)} ·{" "}
                              {duration(
                                (new Date(legs[i + 1].departure).getTime() -
                                  new Date(leg.arrival).getTime()) /
                                  60000,
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                      {index === 0 && selected.inbound.length > 0 && (
                        <div className="divider" />
                      )}
                    </div>
                  ))}
              </section>
            </div>
            <aside className="side-column">
              <section className="card sidebar-card">
                <h3>Your selected flight</h3>
                <div className="sidebar-price">
                  {money(
                    prediction?.current_price ?? selected.price,
                    selected.currency,
                  )}
                </div>
                <p>
                  Total {selected.return_date ? "round-trip" : "one-way"} for{" "}
                  {selected.passengers}{" "}
                  {selected.passengers === 1 ? "adult" : "adults"}.<br />
                  Mandatory taxes included.
                </p>
                <Button
                  onClick={() =>
                    selectedTrack
                      ? setRemoveTrack(selectedTrack)
                      : void trackFlight()
                  }
                  disabled={pending === "track"}
                >
                  {selectedTrack ? <BookmarkCheck /> : <Bookmark />}
                  {selectedTrack ? "Tracking this flight" : "Track this flight"}
                </Button>
                <Button variant="ghost" onClick={() => navigate("results")}>
                  Choose another flight
                </Button>
                <div className="sidebar-details">
                  <div>
                    <Plane />
                    {selected.airlines
                      .map((c) => meta!.airlines[c])
                      .join(" / ")}
                  </div>
                  <div>
                    <UserRound />
                    {selected.passengers} adults · {selected.travel_class}
                  </div>
                  <div>
                    <Clock3 />
                    {selected.stops ? "Connecting flight" : "Direct flight"}
                  </div>
                </div>
              </section>
              <div className="help-strip">
                <CircleHelp />
                <span>
                  IFBA helps you decide when to buy. It does not reserve flights
                  or process payments.
                </span>
              </div>
            </aside>
          </div>
        )}
      </main>
    );
  }
  function tracking() {
    return (
      <main className="wrap section">
        <div className="page-heading">
          <div>
            <h2>Your tracked flights</h2>
            <p>
              Follow fares and booking recommendations for your saved
              itineraries.
            </p>
          </div>
          <Button variant="outline" onClick={() => navigate("home")}>
            <Search /> Find a flight
          </Button>
        </div>
        {privateError ? (
          <Empty title="Could not load tracking" text={privateError}>
            <Button onClick={() => void loadPrivate()}>Retry</Button>
          </Empty>
        ) : privateBusy ? (
          <LoadingCards />
        ) : tracks.length ? (
          <div className="tracked-grid">
            {tracks.map((t) => (
              <article className="card track-card" key={t.id}>
                <div className="track-top">
                  <div className="row spread">
                    <span className="tag neutral">
                      {t.status === "departed"
                        ? "Departed"
                        : t.flight.return_date
                          ? "Round-trip"
                          : "One-way"}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Stop tracking this flight"
                      onClick={() => setRemoveTrack(t)}
                    >
                      <BookmarkCheck />
                    </Button>
                  </div>
                  <div className="track-route">
                    <RouteLabel flight={t.flight} meta={meta!} />
                  </div>
                  <div className="track-dates">
                    <FlightDates flight={t.flight} /> · {t.flight.passengers}{" "}
                    adults · {t.flight.travel_class}
                  </div>
                  <div className="track-prices">
                    <div>
                      <small>
                        {t.update_status === "provider_unavailable"
                          ? "Last recorded total"
                          : "Latest total fare"}
                      </small>
                      <strong>{money(t.flight.price, currency)}</strong>
                    </div>
                    <div className="initial">
                      <small>When tracking began</small>
                      <strong>{money(t.initial_price, currency)}</strong>
                    </div>
                  </div>
                </div>
                <div
                  className={`track-advice ${t.current_recommendation === "Book Now" ? "blue" : ""} ${!t.current_recommendation ? "unavailable" : ""}`}
                >
                  <span className="row">
                    {t.current_recommendation === "Book Now" ? (
                      <CircleCheck />
                    ) : (
                      <Clock3 />
                    )}
                    <strong>
                      {t.current_recommendation || "Current advice unavailable"}
                    </strong>
                  </span>
                  {t.stale && <span>Stale data</span>}
                </div>
                {t.update_status !== "ok" && (
                  <p className="track-history">
                    {t.update_status === "provider_unavailable"
                      ? "Price update failed. Retained price and recommendation are historical."
                      : "Current price updated; prediction unavailable."}
                    {t.historical_recommendation &&
                      ` Last valid advice: ${t.historical_recommendation}.`}
                  </p>
                )}
                <div className="track-footer">
                  <small>Price updated {stamp(t.last_success_at)}</small>
                  <Button
                    variant="outline"
                    onClick={() => navigate("intelligence", t.flight.id)}
                  >
                    View forecast
                  </Button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty
            title="No tracked flights yet"
            text="Choose a flight and select Track this flight to start monitoring it."
          >
            <Button onClick={() => navigate("home")}>Find a flight</Button>
          </Empty>
        )}
        <div className="help-strip">
          <Clock3 />
          <span>
            Checks run every six hours while the app is running and stop at
            first departure. Demo controls let you run the same monitoring logic
            immediately.
          </span>
        </div>
      </main>
    );
  }
  function notifications() {
    return (
      <main className="wrap section">
        <div className="notifications-layout">
          <div className="page-heading">
            <div>
              <h2>Notifications</h2>
              <p>Updates on the flights you’re following.</p>
            </div>
            <Button
              variant="outline"
              disabled={!unread || !!pending}
              onClick={() =>
                void task("read", async () => {
                  await Promise.all(
                    notices
                      .filter((n) => !n.read_at)
                      .map((n) => api(`/notifications/${n.id}`, "PATCH", {})),
                  );
                  await loadPrivate();
                })
              }
            >
              <CheckCheck /> Mark all read
            </Button>
          </div>
          {privateError ? (
            <Empty title="Could not load notifications" text={privateError}>
              <Button onClick={() => void loadPrivate()}>Retry</Button>
            </Empty>
          ) : privateBusy ? (
            <LoadingCards />
          ) : notices.length ? (
            <div className="card notices">
              {notices.map((n) => (
                <article
                  key={n.id}
                  className={`notification ${!n.read_at ? "unread" : ""}`}
                >
                  <span
                    className={`notice-icon ${n.kind === "recommendation" ? "blue" : ""}`}
                  >
                    {n.kind === "price_drop" ? (
                      <TrendingDown />
                    ) : (
                      <CircleCheck />
                    )}
                  </span>
                  <div className="notice-body">
                    <h3>
                      {!n.read_at && <span className="notice-dot" />}
                      {n.kind === "price_drop"
                        ? `Price dropped on your ${city(n.destination)} flight`
                        : `It may be time to buy your ${city(n.destination)} flight`}
                    </h3>
                    <p>
                      {n.kind === "price_drop"
                        ? `The total fare for ${city(n.origin)}–${city(n.destination)} is now ${money(n.new_price, n.currency)}, down from ${money(n.old_price!, n.currency)}.`
                        : "The recommendation changed from Wait to Book Now. No lower price is forecast in the eligible dates."}
                    </p>
                    <small>{stamp(n.created_at)}</small>
                  </div>
                  <div className="notice-actions">
                    <button
                      className="notice-action"
                      onClick={() => navigate("intelligence", n.offer_id)}
                    >
                      View flight
                    </button>
                    {!n.read_at && (
                      <button
                        className="notice-action"
                        onClick={() =>
                          void task("read", async () => {
                            await api(`/notifications/${n.id}`, "PATCH", {});
                            await loadPrivate();
                          })
                        }
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty
              title="You’re all caught up"
              text="Price drops and Wait-to-Book-Now changes on tracked flights will appear here."
            />
          )}
          <p className="screen-note">
            Alert preferences apply to future notifications. Existing history
            stays available.
          </p>
        </div>
      </main>
    );
  }
  function account() {
    return (
      <main className="wrap section">
        <div className="account-layout">
          <aside className="account-menu">
            <button className="active">
              <UserRound /> Profile & preferences
            </button>
            <button onClick={() => navigate("tracked")}>
              <Bookmark /> Tracked flights
            </button>
            <button
              onClick={() =>
                void task(
                  "logout",
                  async () => {
                    await api("/auth/logout", "POST", {});
                    setUser(null);
                    navigate("home");
                  },
                  "You have signed out.",
                )
              }
            >
              <LogOut /> Sign out
            </button>
          </aside>
          <form className="card account-form" onSubmit={saveProfile}>
            <h2>Your account</h2>
            <p className="muted small">
              Your details and travel defaults, in one place.
            </p>
            <div className="divider" />
            <h3>Personal details</h3>
            <div className="form-row">
              <label className="form-field">
                Full name
                <input
                  required
                  maxLength={80}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                />
              </label>
              <label className="form-field">
                Email address
                <input value={user!.email} disabled type="email" />
              </label>
            </div>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setPasswordOpen(true)}
            >
              <LockKeyhole /> Change password
            </Button>
            <div className="divider" />
            <h3>Travel preferences</h3>
            <p className="muted small">
              Class and airline choices become editable defaults for new
              searches.
            </p>
            <div className="form-row">
              <label className="form-field">
                Preferred currency
                <Select
                  label="Preferred currency"
                  value={preferences.currency}
                  onChange={(v) =>
                    setPreferences({ ...preferences, currency: v })
                  }
                  options={meta!.currencies.map((v) => ({
                    value: v,
                    label: v,
                  }))}
                />
              </label>
              <label className="form-field">
                Preferred travel class
                <Select
                  label="Preferred travel class"
                  value={preferences.travel_class}
                  onChange={(v) =>
                    setPreferences({ ...preferences, travel_class: v })
                  }
                  options={classOptions}
                />
              </label>
            </div>
            <div className="form-field" style={{ marginTop: 22 }}>
              Preferred airlines
            </div>
            <div className="grid-airlines">
              {Object.entries(meta!.airlines).map(([code, name]) => (
                <label key={code}>
                  <input
                    type="checkbox"
                    checked={preferences.airlines.includes(code)}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        airlines: e.target.checked
                          ? [...preferences.airlines, code]
                          : preferences.airlines.filter((a) => a !== code),
                      })
                    }
                  />
                  {name}
                </label>
              ))}
            </div>
            <div className="divider" />
            <h3>Notifications</h3>
            <Toggle
              label="Price-drop alerts"
              description="Notify me when a tracked flight’s price decreases."
              checked={preferences.price_alerts}
              onChange={(v) =>
                setPreferences({ ...preferences, price_alerts: v })
              }
            />
            <Toggle
              label="Booking recommendation alerts"
              description="Notify me when advice changes from Wait to Book Now."
              checked={preferences.recommendation_alerts}
              onChange={(v) =>
                setPreferences({ ...preferences, recommendation_alerts: v })
              }
            />
            <div className="account-actions">
              <Button disabled={!!pending} type="submit">
                {pending === "profile" ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  if (fatal)
    return (
      <div className="startup-error">
        <h1>Could not connect to IFBA</h1>
        <p>{fatal}</p>
        <Button onClick={() => location.reload()}>Retry connection</Button>
      </div>
    );
  if (!ready || !meta)
    return (
      <div className="startup-loading">
        <Logo />
        <p>Preparing your flight advisor…</p>
      </div>
    );
  const protectedPage = ["tracked", "notifications", "account"].includes(page);
  return (
    <>
      <header className="site-header">
        <div className="wrap header-top">
          <a
            className="brand"
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              navigate("home");
            }}
          >
            <Logo />
            <span className="brand-type">
              <span>IFBA</span>
              <span className="brand-powered">Powered by Atom</span>
            </span>
          </a>
          <div className="header-tools">
            <span className="desktop-tool">{currency}</span>
            {meta.demo_mode && (
              <Button
                variant="ghost"
                className="demo-trigger"
                onClick={() => setDemoOpen(true)}
              >
                <Settings2 size={17} /> Demo controls
              </Button>
            )}
            <Button
              variant="outline"
              className="white-outline"
              onClick={() => (user ? navigate("account") : openAuth("login"))}
            >
              <UserRound />
              {user ? user.name.split(" ")[0] : "Sign in"}
            </Button>
          </div>
        </div>
        <nav className="wrap site-nav" aria-label="Primary navigation">
          <button
            className={
              ["home", "results", "intelligence"].includes(page) ? "active" : ""
            }
            onClick={() => navigate("home")}
          >
            <Plane /> Flights
          </button>
          <button
            className={page === "tracked" ? "active" : ""}
            onClick={() => navigate("tracked")}
          >
            <Bookmark /> Tracked flights
          </button>
          <button
            className={page === "notifications" ? "active" : ""}
            onClick={() => navigate("notifications")}
          >
            <Bell /> Notifications{" "}
            {unread > 0 && <span className="notification-count">{unread}</span>}
          </button>
          {user && (
            <button
              className={page === "account" ? "active" : ""}
              onClick={() => navigate("account")}
            >
              <UserRound /> Account
            </button>
          )}
        </nav>
      </header>
      <div key={page} className="page-content">
        {protectedPage && !user ? (
          <main className="wrap section">
            <Empty
              title="Your trips, saved in one place"
              text="Sign in to track flights, receive alerts, and save travel preferences."
            >
              <Button onClick={() => openAuth("login")}>Sign in</Button>
              <Button variant="outline" onClick={() => openAuth("register")}>
                Create account
              </Button>
            </Empty>
          </main>
        ) : (
          {
            home,
            results,
            intelligence: details,
            tracked: tracking,
            notifications,
            account,
          }[page]()
        )}
      </div>
      <footer className="site-footer">
        <div className="wrap">
          <span>IFBA · Intelligent Flight Booking Advisor</span>
          <span>
            Academic demo · Simulated flights and forecasts · No reservations
          </span>
        </div>
      </footer>
      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          <button aria-label="Dismiss message" onClick={() => setToast("")}>
            <X size={16} />
          </button>
        </div>
      )}
      <Modal
        open={!!auth}
        onClose={() => setAuth(null)}
        title={
          auth === "register"
            ? "Create your IFBA account"
            : auth === "forgot"
              ? "Recover your password"
              : auth === "reset"
                ? "Choose a new password"
                : "Welcome back"
        }
        description={
          auth === "forgot"
            ? "We’ll prepare a single-use password reset email."
            : "Save your preferences and keep an eye on your flights."
        }
      >
        <form className="auth-form" onSubmit={submitAuth}>
          {auth === "register" && (
            <label className="form-field">
              Full name
              <input name="name" required maxLength={80} autoComplete="name" />
            </label>
          )}
          {auth !== "reset" && (
            <label className="form-field">
              Email address
              <input name="email" type="email" required autoComplete="email" />
            </label>
          )}
          {auth !== "forgot" && (
            <label className="form-field">
              {auth === "reset" ? "New password" : "Password"}
              <input
                name="password"
                type="password"
                required
                minLength={auth === "login" ? 1 : 10}
                maxLength={128}
                autoComplete={
                  auth === "login" ? "current-password" : "new-password"
                }
              />
              {auth !== "login" && (
                <small className="muted">At least 10 characters.</small>
              )}
            </label>
          )}
          {authError && (
            <p className="form-error" role="alert">
              {authError}
            </p>
          )}
          {authMessage && (
            <p className="form-success" role="status">
              {authMessage}
            </p>
          )}
          <Button type="submit" disabled={authBusy}>
            {authBusy
              ? "Please wait…"
              : auth === "register"
                ? "Create account"
                : auth === "forgot"
                  ? "Prepare reset email"
                  : auth === "reset"
                    ? "Reset password"
                    : "Sign in"}
          </Button>
          {auth === "login" && (
            <>
              <Button
                type="button"
                variant="ghost"
                onClick={() => openAuth("forgot")}
              >
                Forgot password?
              </Button>
              <p className="small muted">
                New to IFBA?{" "}
                <button
                  type="button"
                  className="text-button"
                  onClick={() => openAuth("register")}
                >
                  Create account
                </button>
              </p>
            </>
          )}
          {auth !== "login" && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => openAuth("login")}
            >
              Back to sign in
            </Button>
          )}
        </form>
      </Modal>
      <Modal
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        title="Demonstration controls"
        description="These controls change simulated services. Monitoring uses the same rules as automatic six-hour checks."
      >
        <div className="demo-form">
          <label className="form-field">
            Service scenario
            <Select
              label="Service scenario"
              value={scenario}
              options={scenarios}
              onChange={(v) =>
                void task(
                  "scenario",
                  async () => {
                    await api("/demo/state", "PATCH", { scenario: v });
                    setScenario(v);
                  },
                  "Simulation scenario updated.",
                )
              }
            />
          </label>
          <p className="small muted">
            {scenario === "normal"
              ? "Stable curated fares and a falling-then-rising forecast. Refreshing does not randomly change prices."
              : scenario === "price_drop"
                ? "The next successful monitoring update returns a lower fare than the previous successful observation."
                : scenario === "book_now"
                  ? "All eligible future prices rise. A previously valid Wait baseline can now produce a recommendation alert."
                  : scenario === "empty_results"
                    ? "Search succeeds with zero results; this is different from provider failure."
                    : scenario === "provider_failure"
                      ? "Search and current-price retrieval fail. Tracking retains historical values without creating alerts."
                      : scenario === "prediction_failure"
                        ? "Current prices still update, but ATOM returns no forecast. Current advice becomes unavailable."
                        : "The forecast has two equal minimum prices. The earliest eligible date is recommended."}
          </p>
          <Button
            disabled={!user || !!pending}
            onClick={() =>
              void task("monitor", async () => {
                const r = await api<{ processed: number }>(
                  "/demo/monitor",
                  "POST",
                  { run_id: crypto.randomUUID() },
                );
                await loadPrivate();
                setToast(
                  `Monitoring completed: ${r.processed} active ${r.processed === 1 ? "flight" : "flights"} checked.`,
                );
              })
            }
          >
            <RefreshCw className={pending === "monitor" ? "spin" : ""} />
            {pending === "monitor" ? "Checking flights…" : "Run monitoring now"}
          </Button>
          {!user && (
            <p className="small muted">
              Sign in and track a flight to run monitoring.
            </p>
          )}
          <div className="help-strip">
            <Info />
            <span>
              Airline names and flight numbers use real route references. Travel
              schedules, fares, availability, ATOM forecasts, and FX rates are
              simulated. Notifications, account isolation, stored observations,
              and preferences are functional. Rates: USD 1, EGP 50, SAR 3.75,
              AED 3.6725 per USD.
            </span>
          </div>
        </div>
      </Modal>
      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Compare flights"
        description="All amounts are total fares for the same search and currency."
        wide
      >
        <div
          className="comparison"
          style={
            { "--compare-count": compareIds.length } as React.CSSProperties
          }
        >
          {compareIds
            .map((id) => flights.find((f) => f.id === id))
            .filter((f): f is Flight => !!f)
            .map((f) => (
              <article key={f.id}>
                <h3>{f.airlines.map((c) => meta.airlines[c]).join(" / ")}</h3>
                <dl>
                  <dt>Outbound flights</dt>
                  <dd>
                    {f.outbound
                      .map((leg) => flightNumber(leg.flight_number))
                      .join(" / ")}
                  </dd>
                  {f.inbound.length > 0 && (
                    <>
                      <dt>Return flights</dt>
                      <dd>
                        {f.inbound
                          .map((leg) => flightNumber(leg.flight_number))
                          .join(" / ")}
                      </dd>
                    </>
                  )}
                  <dt>Total itinerary fare</dt>
                  <dd className="comparison-price">
                    {money(f.price, f.currency)}
                  </dd>
                  <dt>Total journey duration</dt>
                  <dd>{duration(f.duration)}</dd>
                  <dt>Outbound departure / arrival</dt>
                  <dd>
                    {localTime(f.outbound[0].departure, zone(f.origin))} /{" "}
                    {localTime(f.outbound.at(-1)!.arrival, zone(f.destination))}
                  </dd>
                  {f.inbound.length > 0 && (
                    <>
                      <dt>Return departure / arrival</dt>
                      <dd>
                        {localTime(f.inbound[0].departure, zone(f.destination))}{" "}
                        / {localTime(f.inbound.at(-1)!.arrival, zone(f.origin))}
                      </dd>
                    </>
                  )}
                  <dt>Stops per direction</dt>
                  <dd>
                    {f.outbound.length - 1} outbound
                    {f.inbound.length
                      ? ` / ${f.inbound.length - 1} return`
                      : ""}
                  </dd>
                  <dt>Travel class / passengers</dt>
                  <dd>
                    {f.travel_class} / {f.passengers}
                  </dd>
                </dl>
                <Button onClick={() => navigate("intelligence", f.id)}>
                  View forecast
                </Button>
                <Button variant="ghost" onClick={() => compare(f.id)}>
                  Remove
                </Button>
              </article>
            ))}
        </div>
      </Modal>
      <Modal
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
        title="Change password"
      >
        <form className="auth-form" onSubmit={changePassword}>
          <label className="form-field">
            Current password
            <input
              name="current_password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
            />
          </label>
          <label className="form-field">
            New password
            <input
              name="new_password"
              type="password"
              autoComplete="new-password"
              required
              minLength={10}
              maxLength={128}
            />
          </label>
          <Button disabled={!!pending}>Update password</Button>
        </form>
      </Modal>
      <Modal
        open={!!removeTrack}
        onClose={() => setRemoveTrack(null)}
        title="Stop tracking this flight?"
        description="Future checks will stop. Recorded prices and notification history will be retained."
      >
        <div className="dialog-actions">
          <Button variant="outline" onClick={() => setRemoveTrack(null)}>
            Keep tracking
          </Button>
          <Button
            disabled={!!pending}
            onClick={() =>
              void task(
                "remove",
                async () => {
                  await api(`/tracked/${removeTrack!.id}`, "DELETE");
                  setRemoveTrack(null);
                  await loadPrivate();
                },
                "Flight removed from active tracking.",
              )
            }
          >
            Stop tracking
          </Button>
        </div>
      </Modal>
    </>
  );
}

function Empty({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <section className="card empty-state">
      <Plane size={30} />
      <h3>{title}</h3>
      <p>{text}</p>
      {children && <div className="row">{children}</div>}
    </section>
  );
}
function LoadingCards() {
  return (
    <div className="loading-cards" role="status" aria-live="polite">
      <span className="visually-hidden">Loading flights…</span>
      {[1, 2].map((i) => (
        <div key={i} className="card skeleton-flight">
          <div />
          <div />
          <div />
        </div>
      ))}
    </div>
  );
}
