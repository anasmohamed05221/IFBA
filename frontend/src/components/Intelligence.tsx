import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Clock3,
  CircleCheck,
  Info,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { dayLabel, money, stamp, type Prediction } from "../lib";
import { Button } from "./ui/button";
export function Intelligence({
  prediction,
  busy,
  error,
  onRefresh,
}: {
  prediction: Prediction | null;
  busy: boolean;
  error: string;
  onRefresh: () => void;
}) {
  const [table, setTable] = useState(false);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const valid = prediction?.status === "valid" && !error;
  const points = prediction?.points || [];
  const data =
    prediction?.current_price != null
      ? [{ date: "Current", price: prediction.current_price }, ...points]
      : points;
  const minimum = points.length
    ? Math.min(...points.map((p) => p.price))
    : null;
  const best = points.find((p) => p.price === minimum);
  return (
    <section
      className={`card forecast-card ${busy ? "refreshing" : ""}`}
      aria-busy={busy}
    >
      <div className="header">
        <div>
          <h3>Price forecast</h3>
          <p>
            {prediction
              ? `Purchase dates use ${prediction.timezone}`
              : "Daily prices before your first departure"}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={onRefresh}
          disabled={busy}
          className={busy ? "is-refreshing" : ""}
        >
          <RefreshCw size={16} />
          {busy ? "Updating" : "Refresh forecast"}
        </Button>
      </div>
      {busy && !prediction ? (
        <div className="skeleton-chart" role="status">
          Loading price intelligence…
        </div>
      ) : (
        <>
          <div
            className={`recommendation-box ${!valid ? "unavailable" : prediction?.recommendation === "Book Now" ? "buy-now" : ""}`}
            aria-live="polite"
          >
            <div>
              <div className="advice">
                {!valid ? (
                  <TriangleAlert />
                ) : prediction?.recommendation === "Wait" ? (
                  <Clock3 />
                ) : (
                  <CircleCheck />
                )}
                {!valid
                  ? "Prediction unavailable"
                  : prediction?.recommendation === "Wait"
                    ? "Wait for a better price"
                    : "Book Now"}
              </div>
              <p>
                {error ||
                  (!valid
                    ? prediction?.reason
                    : prediction?.recommendation === "Wait"
                      ? `The lowest predicted fare is on ${dayLabel(prediction.purchase_date!)}.`
                      : "No lower price is forecast within the eligible purchase dates.")}
              </p>
            </div>
            {valid && prediction?.recommendation === "Wait" && (
              <div className="saving">
                <span>Estimated savings</span>
                <strong>
                  {money(prediction.savings!, prediction.currency)}
                </strong>
                <span>For your entire trip</span>
              </div>
            )}
          </div>
          {prediction && points.length > 0 && (
            <>
              <div className={!valid ? "historical-chart" : ""}>
                {!valid && (
                  <p className="small muted">
                    Historical forecast — no current recommendation
                  </p>
                )}
                <div
                  className="responsive-chart"
                  role="img"
                  aria-label="Daily predicted total fares. Exact values are available below."
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={data}
                      margin={{ top: 22, right: 20, left: 5, bottom: 5 }}
                    >
                      <CartesianGrid vertical={false} stroke="#e5ecef" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(v) =>
                          v === "Current" ? "Today" : dayLabel(v)
                        }
                        tick={{ fontSize: 11, fill: "#6d858e" }}
                        minTickGap={24}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tickFormatter={(v) =>
                          new Intl.NumberFormat("en", {
                            notation: "compact",
                          }).format(v)
                        }
                        tick={{ fontSize: 11, fill: "#6d858e" }}
                        width={45}
                        domain={["auto", "auto"]}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        formatter={(v) => money(Number(v), prediction.currency)}
                        labelFormatter={(label) =>
                          label === "Current"
                            ? "Current total fare"
                            : dayLabel(String(label))
                        }
                        contentStyle={{
                          borderRadius: 7,
                          border: "1px solid #dae6e8",
                          fontSize: 13,
                        }}
                      />
                      {prediction.current_price != null && (
                        <ReferenceLine
                          y={prediction.current_price}
                          stroke="#9aacb5"
                          strokeDasharray="5 5"
                        />
                      )}
                      <Line
                        type="linear"
                        dataKey="price"
                        name="Total fare"
                        stroke="#007580"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: "#fff", strokeWidth: 2 }}
                        activeDot={{ r: 5 }}
                        isAnimationActive={!reduced}
                        animationDuration={700}
                      />
                      {best && (
                        <ReferenceDot
                          x={best.date}
                          y={best.price}
                          r={5}
                          fill="#007580"
                          stroke="#fff"
                          label={{
                            value: money(best.price, prediction.currency),
                            position: "top",
                            fontSize: 12,
                            fill: "#005e67",
                          }}
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="legend">
                  <span>
                    <i className="legend-line current" />
                    Current total
                  </span>
                  <span>
                    <i className="legend-line" />
                    Predicted total ({prediction.currency})
                  </span>
                </div>
              </div>
              {valid && (
                <div className="purchase-summary">
                  <div>
                    <small>Current total fare</small>
                    <strong>
                      {money(prediction.current_price!, prediction.currency)}
                    </strong>
                  </div>
                  <div>
                    <small>Lowest predicted fare</small>
                    <strong>{money(minimum!, prediction.currency)}</strong>
                  </div>
                  <div>
                    <small>Suggested purchase date</small>
                    <strong>
                      {prediction.purchase_date
                        ? dayLabel(prediction.purchase_date)
                        : "Buy now"}
                    </strong>
                  </div>
                </div>
              )}
              <button
                className="toggle-chart-data"
                onClick={() => setTable(!table)}
                aria-expanded={table}
              >
                {table ? "Hide" : "View"} daily price data
              </button>
              {table && (
                <table className="daily-table">
                  <thead>
                    <tr>
                      <th>Purchase date</th>
                      <th>Total fare ({prediction.currency})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((p) => (
                      <tr key={p.date}>
                        <td>{dayLabel(p.date)}</td>
                        <td>{money(p.price, prediction.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
          <div className="chart-note">
            <Info size={16} />
            <span>
              Simulated ATOM forecast. Predicted prices are not guaranteed.
              {prediction && (
                <>
                  <br />
                  Generated {stamp(prediction.generated_at)}
                </>
              )}
            </span>
          </div>
        </>
      )}
    </section>
  );
}
