import { ArrowRightLeft, Bookmark, Plane } from "lucide-react";
import {
  dayLabel,
  flightNumber,
  duration,
  localTime,
  money,
  type Flight,
  type Meta,
  type Segment,
} from "../lib";
import { Button } from "./ui/button";
export function Journey({
  legs,
  meta,
  label,
}: {
  legs: Segment[];
  meta: Meta;
  label?: string;
}) {
  const first = legs[0],
    last = legs[legs.length - 1];
  const zone = (code: string) =>
    meta.airports.find((a) => a.code === code)?.zone || "UTC";
  const elapsed =
    (new Date(last.arrival).getTime() - new Date(first.departure).getTime()) /
    60000;
  const arrivalDay = new Date(last.arrival).toLocaleDateString("en-CA", {
      timeZone: zone(last.destination),
    }),
    departureDay = new Date(first.departure).toLocaleDateString("en-CA", {
      timeZone: zone(first.origin),
    });
  return (
    <div className={label === "Return" ? "return-journey" : ""}>
      <div className="journey-label">
        {label && <span>{label} · </span>}
        <span className="flight-numbers">
          {legs.map((leg) => flightNumber(leg.flight_number)).join(" / ")}
        </span>
      </div>
      <div className="journey">
        <div className="time">
          <strong>{localTime(first.departure, zone(first.origin))}</strong>
          <small>
            {first.origin} ·{" "}
            {meta.airports.find((a) => a.code === first.origin)?.city}
          </small>
        </div>
        <div className="flight-path">
          {duration(elapsed)}
          <div className="path-line" />
          {legs.length === 1
            ? "Nonstop"
            : `${legs.length - 1} stop · ${legs[0].destination}`}
        </div>
        <div className="time">
          <strong>
            {localTime(last.arrival, zone(last.destination))}
            {arrivalDay !== departureDay && <sup>+1</sup>}
          </strong>
          <small>
            {last.destination} ·{" "}
            {meta.airports.find((a) => a.code === last.destination)?.city}
          </small>
        </div>
      </div>
    </div>
  );
}
export function FlightCard({
  flight,
  meta,
  onOpen,
  selected,
  onCompare,
  onTrack,
  best = false,
}: {
  flight: Flight;
  meta: Meta;
  onOpen: () => void;
  selected?: boolean;
  onCompare?: () => void;
  onTrack?: () => void;
  best?: boolean;
}) {
  return (
    <article className="card flight-card">
      <div>
        <div className="flight-header">
          <span
            className={`airline-symbol ${flight.airlines[0] === "SV" ? "sv" : ""}`}
          >
            <Plane />
          </span>
          {flight.airlines.map((code) => meta.airlines[code]).join(" / ")}
          {best && <span className="tag">Lowest fare</span>}
        </div>
        <Journey legs={flight.outbound} meta={meta} label="Outbound" />
        {flight.inbound.length > 0 && (
          <Journey legs={flight.inbound} meta={meta} label="Return" />
        )}
      </div>
      <div className="flight-price">
        <strong>{money(flight.price, flight.currency)}</strong>
        <small>
          Total {flight.inbound.length ? "round-trip" : "one-way"} ·{" "}
          {flight.passengers} {flight.passengers === 1 ? "adult" : "adults"}
        </small>
        <Button onClick={onOpen}>View flight & forecast</Button>
      </div>
      <div className="flight-footer">
        <button onClick={onOpen}>Flight details</button>
        <span className="desktop-only">
          {flight.travel_class} · Mandatory taxes included
        </span>
        {onCompare && (
          <label className="compare-check">
            <input
              type="checkbox"
              checked={selected || false}
              onChange={onCompare}
            />{" "}
            Compare
          </label>
        )}
        {onTrack && (
          <Button variant="ghost" onClick={onTrack}>
            <Bookmark size={15} /> Track
          </Button>
        )}
      </div>
    </article>
  );
}
export function RouteLabel({ flight, meta }: { flight: Flight; meta: Meta }) {
  const city = (code: string) =>
    meta.airports.find((a) => a.code === code)?.city || code;
  return (
    <>
      <span>{city(flight.origin)}</span>
      <ArrowRightLeft size={18} />
      <span>{city(flight.destination)}</span>
    </>
  );
}
export function FlightDates({ flight }: { flight: Flight }) {
  return (
    <>
      {dayLabel(flight.departure_date)}
      {flight.return_date ? ` – ${dayLabel(flight.return_date)}` : ""}
    </>
  );
}
