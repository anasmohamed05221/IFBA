# Flight data provenance

Reference review: 5 December 2026. Dataset: `backend/app/schedules.py`.

IFBA uses real airport identifiers, real airline names and IATA designators, and directional flight-number references. For example, SV 330 is Saudia's Cairo–Jeddah service and MS 671 is EgyptAir's Cairo–Jeddah service. They are passenger-facing service identifiers, used in booking and itinerary information as well as airport displays. They are not booking references, aircraft registrations, or airport codes.

## What is simulated

This is a curated academic dataset, not a flight timetable feed. A reference number means the service has been documented on that route; it does not certify that the flight operates on the selected future day. The catalog deliberately reuses recurring local-time templates throughout the 180-day search window. Seasonal operating days, cancellations, actual seat inventory, aircraft assignment, terminal/gate assignment, and real fare availability are not reproduced. Departure times and block durations are plausible templates, not guaranteed schedules. No seat count, terminal, gate, baggage allowance, or aircraft type is invented for display.

Fares are synthetic total adult fares, including simulated mandatory taxes, based on route, carrier, service, date, cabin, and passenger count. FX is a fixed demonstration fixture. Forecast curves are simulated ATOM responses. None of these are quotes from an airline. Low-cost carriers only offer Economy in this dataset; other cabins are conservatively restricted, and Premium Economy is available only on the DXB–LHR reference corridor. An aircraft-specific cabin is never claimed as verified.

Connections reuse two actual referenced service numbers at the same carrier's hub, with 90–300 minutes between legs. This does not establish real airline through-ticket availability. Round trips pair a valid return with a minimum two-hour destination stay, preferring the same carrier. Results are a curated selection, not every possible outbound/return combination.

Existing tracked itineraries retain their original saved snapshot. Searches after this update use the new reference catalog; search again and track a new result to demonstrate the updated numbers. Historical observations are not rewritten.

## Reference sources

The following directional route pages were checked for flight-number and operator references. These are secondary schedule references; discrepancies in generic site text (for example inconsistent route-duration summaries) are not treated as authoritative. Times used by IFBA remain explicitly illustrative. Flight-number allocation and airline schedules can change; refresh this catalog before representing it as current operational information.

| Corridor | Directional reference pages |
| --- | --- |
| Cairo–Jeddah | [CAI–JED](https://www.flightsfrom.com/CAI-JED), [JED–CAI](https://www.flightsfrom.com/JED-CAI), [outbound services](https://www.airportia.com/route/cairo-jeddah-flights-cai-jed/), [return services](https://www.airportia.com/route/jeddah-cairo-flights-jed-cai/) |
| Cairo–Riyadh | [CAI–RUH](https://www.flightsfrom.com/CAI-RUH), [RUH–CAI](https://www.flightsfrom.com/RUH-CAI), [outbound services](https://www.directflights.com/CAI-RUH), [return services](https://www.airportia.com/route/riyadh-cairo-flights-ruh-cai/) |
| Cairo–Dubai | [CAI–DXB](https://www.flightsfrom.com/CAI-DXB), [DXB–CAI](https://www.flightsfrom.com/DXB-CAI) |
| Cairo–Istanbul | [CAI–IST](https://www.flightsfrom.com/CAI-IST), [IST–CAI](https://www.flightsfrom.com/IST-CAI) |
| Cairo–London | [CAI–LHR](https://www.flightsfrom.com/CAI-LHR), [LHR–CAI](https://www.flightsfrom.com/LHR-CAI) |
| Jeddah–Riyadh | [JED–RUH](https://www.flightsfrom.com/JED-RUH), [RUH–JED](https://www.flightsfrom.com/RUH-JED), [SV 1022 / SV 1030](https://flightvertex.com/from/JED/to/RUH), [XY 39](https://www.flight.info/XY39) |
| Jeddah–Dubai | [JED–DXB](https://www.flightsfrom.com/JED-DXB), [DXB–JED](https://www.flightsfrom.com/DXB-JED), [SV 595](https://www.flight.info/SV595) |
| Riyadh–Dubai | [RUH–DXB](https://www.flightsfrom.com/RUH-DXB), [DXB–RUH](https://www.flightsfrom.com/DXB-RUH), [SV 552](https://www.flight.info/SV552), [SV 553](https://www.flight.info/SV553) |
| Dubai–London | [DXB–LHR](https://www.flightsfrom.com/DXB-LHR), [LHR–DXB](https://www.flightsfrom.com/LHR-DXB) |
| Istanbul–London | [IST–LHR](https://www.flightsfrom.com/IST-LHR), [LHR–IST](https://www.flightsfrom.com/LHR-IST) |
| Jeddah–Istanbul | [JED–IST](https://www.flightsfrom.com/JED-IST), [IST–JED](https://www.flightsfrom.com/IST-JED) |
| Riyadh–Istanbul | [RUH–IST](https://www.flightsfrom.com/RUH-IST), [IST–RUH](https://www.flightsfrom.com/IST-RUH) |
| Dubai–Istanbul | [DXB–IST](https://www.flightsfrom.com/DXB-IST), [IST–DXB](https://www.flightsfrom.com/IST-DXB) |
| Jeddah–London | [JED–LHR](https://www.flightsfrom.com/JED-LHR), [LHR–JED](https://www.flightsfrom.com/LHR-JED) |
| Riyadh–London | [RUH–LHR](https://www.flightsfrom.com/RUH-LHR), [LHR–RUH](https://www.flightsfrom.com/LHR-RUH) |

Specific cross-checks: [SV 330](https://www.flightradar24.com/data/flights/SV330), [MS 671](https://www.flightstats.com/v2/flight-tracker/MS/671), [MS 672](https://www.flight.info/MS672), [TK 686](https://www.flight.info/TK686). Historical airline timetables were not used as proof of current operating dates.

## Integrity checks

`backend/tests/test_flight_data.py` checks every airport pair in winter, during the London daylight-saving transition, and during Cairo summer time; unique service numbers, real catalog membership, correct airport-local dates, positive elapsed durations, connection feasibility, stable results, January 17 richness, same-day return feasibility, and cabin restrictions. These checks establish internal consistency, not live schedule accuracy.
