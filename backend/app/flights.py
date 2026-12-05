"""Curated schedules and deterministic synthetic fares; no live inventory."""
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
from zoneinfo import ZoneInfo
from .schedules import SCHEDULES, cabins

AIRPORTS = [
    {'code': 'CAI', 'city': 'Cairo', 'name': 'Cairo International', 'zone': 'Africa/Cairo'},
    {'code': 'JED', 'city': 'Jeddah', 'name': 'King Abdulaziz International', 'zone': 'Asia/Riyadh'},
    {'code': 'RUH', 'city': 'Riyadh', 'name': 'King Khalid International', 'zone': 'Asia/Riyadh'},
    {'code': 'DXB', 'city': 'Dubai', 'name': 'Dubai International', 'zone': 'Asia/Dubai'},
    {'code': 'IST', 'city': 'Istanbul', 'name': 'Istanbul Airport', 'zone': 'Europe/Istanbul'},
    {'code': 'LHR', 'city': 'London', 'name': 'London Heathrow', 'zone': 'Europe/London'},
]
AIRPORT_MAP = {a['code']: a for a in AIRPORTS}
AIRLINES = {'MS': 'EgyptAir', 'SV': 'Saudia', 'EK': 'Emirates', 'TK': 'Turkish Airlines', 'BA': 'British Airways', 'XY': 'flynas', 'F3': 'flyadeal', 'SM': 'Air Cairo'}
CLASSES = {'Economy': 1, 'Premium Economy': 1.55, 'Business': 2.8, 'First': 4.3}
RATES = {'USD': '1', 'EGP': '50', 'SAR': '3.75', 'AED': '3.6725'}
# Route, block duration in minutes, base one-way USD, suitable carriers.
ROUTES = [
    ('CAI', 'JED', 130, 155, ['MS', 'SV']), ('CAI', 'RUH', 155, 170, ['MS', 'SV']),
    ('CAI', 'DXB', 205, 210, ['MS', 'EK']), ('CAI', 'IST', 145, 165, ['MS', 'TK']),
    ('CAI', 'LHR', 320, 295, ['MS', 'BA']), ('JED', 'RUH', 105, 85, ['SV']),
    ('JED', 'DXB', 175, 160, ['SV', 'EK']), ('RUH', 'DXB', 115, 130, ['SV', 'EK']),
    ('JED', 'IST', 250, 220, ['SV', 'TK', 'F3']), ('RUH', 'IST', 255, 230, ['SV', 'TK', 'XY', 'F3']),
    ('DXB', 'IST', 305, 270, ['EK', 'TK']), ('JED', 'LHR', 405, 360, ['SV']),
    ('RUH', 'LHR', 440, 380, ['SV', 'BA']), ('DXB', 'LHR', 455, 420, ['EK', 'BA']), ('IST', 'LHR', 250, 240, ['TK', 'BA']),
]

class ProviderUnavailable(Exception):
    pass

def airport(code):
    return AIRPORT_MAP[code]

def identifier(value):
    return sha256(value.encode()).hexdigest()[:24]

def money(cents, currency):
    return float((Decimal(cents) / 100 * Decimal(RATES[currency])).quantize(Decimal('.01'), rounding=ROUND_HALF_UP))

def route(origin, destination):
    for a, b, duration, price, airlines in ROUTES:
        if {a, b} == {origin, destination}:
            return duration, price, airlines
    return None

def segment(origin, destination, departure, duration, airline, number):
    arrival = departure + timedelta(minutes=duration)
    return {'origin': origin, 'destination': destination, 'departure': departure.isoformat(),
            'arrival': arrival.isoformat(), 'airline': airline, 'flight_number': f'{airline}{number}', 'duration': duration}

def departures(origin, destination, day, travel_class):
    info = route(origin, destination)
    if not info:
        return []
    options = []
    for number, local_time, duration in SCHEDULES.get((origin, destination), []):
        if travel_class not in cabins(number, origin, destination):
            continue
        local = datetime.combine(day, datetime.strptime(local_time, '%H:%M').time(),
                                 tzinfo=ZoneInfo(airport(origin)['zone']))
        departure = local.astimezone(timezone.utc)
        airline = number[:2]
        leg = segment(origin, destination, departure, duration, airline, number[2:])
        carrier_factor = {'XY': .78, 'F3': .72, 'SM': .76, 'EK': 1.28, 'BA': 1.18}.get(airline, 1)
        service_factor = .95 + int(identifier(number)[:4], 16) % 23 / 100
        options.append(([leg], info[1] * carrier_factor * service_factor))
    return sorted(options, key=lambda option: option[0][0]['departure'])


def journeys(origin, destination, day, travel_class):
    options = departures(origin, destination, day, travel_class)
    # Connect existing services at their operating airline's hub. Never invent a
    # flight number or silently sell a low-cost self-transfer as a through flight.
    for hub, carriers in [('CAI', {'MS'}), ('JED', {'SV'}), ('RUH', {'SV'}),
                          ('DXB', {'EK'}), ('IST', {'TK'}), ('LHR', {'BA'})]:
        if hub in (origin, destination):
            continue
        connections = []
        for first, first_price in departures(origin, hub, day, travel_class):
            if first[0]['airline'] not in carriers:
                continue
            arrival = datetime.fromisoformat(first[0]['arrival'])
            hub_day = arrival.astimezone(ZoneInfo(airport(hub)['zone'])).date()
            for second_day in [hub_day, hub_day + timedelta(days=1)]:
                for second, second_price in departures(hub, destination, second_day, travel_class):
                    layover = (datetime.fromisoformat(second[0]['departure']) - arrival).total_seconds() / 60
                    if first[0]['airline'] == second[0]['airline'] and 90 <= layover <= 300:
                        connections.append((first + second, (first_price + second_price) * .82))
        # Keep useful, short connections without flooding the results.
        connections.sort(key=lambda item: datetime.fromisoformat(item[0][-1]['arrival']) - datetime.fromisoformat(item[0][0]['departure']))
        options.extend(connections[:3])
    return options


def search(criteria, now, scenario='normal'):
    if scenario == 'provider_failure':
        raise ProviderUnavailable('The simulated flight provider is unavailable. Please retry in Normal mode.')
    if scenario == 'empty_results':
        return []
    origin, destination = criteria['origin'], criteria['destination']
    day = date.fromisoformat(criteria['departure_date'])
    returning = date.fromisoformat(criteria['return_date']) if criteria.get('return_date') else None
    results = []
    options = journeys(origin, destination, day, criteria['travel_class'])
    return_options = journeys(destination, origin, returning, criteria['travel_class']) if returning else []
    for index, (outbound, base_price) in enumerate(options):
        if datetime.fromisoformat(outbound[0]['departure']).timestamp() <= now:
            continue
        inbound = []
        if returning:
            earliest = datetime.fromisoformat(outbound[-1]['arrival']) + timedelta(hours=2)
            eligible = [(legs, price) for legs, price in return_options
                        if datetime.fromisoformat(legs[0]['departure']) >= earliest]
            if not eligible:
                continue
            outgoing_carriers = {leg['airline'] for leg in outbound}
            matching = [(legs, price) for legs, price in eligible
                        if {leg['airline'] for leg in legs} == outgoing_carriers]
            pool = matching or eligible
            inbound, back_price = pool[index % len(pool)]
            base_price = (base_price + back_price) * .94
        # The stable date digest ensures the same flight is priced identically after restart.
        factor = 1 + int(identifier(f'{origin}{destination}{day}')[:4], 16) % 13 / 100
        cents = int(round(base_price * factor * CLASSES[criteria['travel_class']] * criteria['passengers'] * 100))
        itinerary_id = identifier(str(outbound) + str(inbound))
        offer_id = identifier(f'{itinerary_id}/{criteria["passengers"]}/{criteria["travel_class"]}/v1')
        durations = []
        for legs in [outbound, inbound]:
            if legs:
                durations.append(int((datetime.fromisoformat(legs[-1]['arrival']) - datetime.fromisoformat(legs[0]['departure'])).total_seconds() // 60))
        results.append({'id': offer_id, 'itinerary_id': itinerary_id, 'origin': origin, 'destination': destination,
                        'departure_date': day.isoformat(), 'return_date': returning.isoformat() if returning else None,
                        'outbound': outbound, 'inbound': inbound, 'duration': sum(durations), 'stops': max(len(outbound)-1, len(inbound)-1),
                        'airlines': sorted({s['airline'] for s in outbound + inbound}),
                        'passengers': criteria['passengers'], 'travel_class': criteria['travel_class'], 'source_cents': cents,
                        'first_departure': datetime.fromisoformat(outbound[0]['departure']).timestamp()})
    return results

def quote_amount(base_cents, scenario, previous=None):
    if scenario == 'provider_failure':
        raise ProviderUnavailable('Current prices could not be refreshed.')
    if scenario == 'price_drop':
        return max(int(base_cents * .55), int((previous or base_cents) * .88))
    return base_cents

def recommend(current, points):
    if not points:
        return None, None, None
    lowest = min(p['source_cents'] for p in points)
    if lowest < current:
        return 'Wait', min(p['date'] for p in points if p['source_cents'] == lowest), current - lowest
    return 'Book Now', None, 0

def predict(details, current, now, scenario):
    local_today = datetime.fromtimestamp(now, ZoneInfo(airport(details['origin'])['zone'])).date()
    departure = datetime.fromtimestamp(details['first_departure'], ZoneInfo(airport(details['origin'])['zone'])).date()
    dates = [local_today + timedelta(days=i) for i in range(1, 8) if local_today + timedelta(days=i) < departure]
    if not dates:
        return [], 'No eligible future purchase date remains before departure.'
    if scenario == 'prediction_failure':
        return [], 'The simulated ATOM service could not return a valid forecast.'
    factors = [1.02, 1.04, 1.06, 1.09, 1.12, 1.15, 1.18] if scenario == 'book_now' else [.97, .91, .86, .89, .94, 1.01, 1.06]
    if scenario == 'tied_minimum':
        factors = [.97, .86, .86, .91, .96, 1.01, 1.06]
    points = [{'date': day.isoformat(), 'source_cents': int(round(current * factors[index]))} for index, day in enumerate(dates)]
    return points, None
