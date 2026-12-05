"""Dataset integrity and search matrix, independent of HTTP/database tests."""
from datetime import date, datetime, timezone
from itertools import permutations

import pytest

from backend.app.flights import AIRPORT_MAP, AIRLINES, search
from backend.app.schedules import SCHEDULES, cabins

NOW = datetime(2026, 12, 5, tzinfo=timezone.utc).timestamp()


def criteria(origin='CAI', destination='JED', day='2027-01-17', **changes):
    return {**dict(origin=origin, destination=destination, departure_date=day,
                   return_date=None, passengers=1, travel_class='Economy'), **changes}


def test_reference_catalog_integrity():
    assert len(SCHEDULES) == 30
    assert len(AIRLINES) == 8
    seen = {}
    for (origin, destination), rows in SCHEDULES.items():
        assert origin in AIRPORT_MAP and destination in AIRPORT_MAP
        assert len(rows) >= 3
        assert len({row[0] for row in rows}) == len(rows)
        for number, departure, duration in rows:
            assert number[:2] in AIRLINES and number[2:].isdigit()
            assert number not in seen, (number, seen.get(number))
            seen[number] = (origin, destination)
            datetime.strptime(departure, '%H:%M')
            assert 90 <= duration <= 540
    assert seen['SV330'] == ('CAI', 'JED')
    assert seen['MS671'] == ('CAI', 'JED')
    assert seen['F3754'] == ('CAI', 'JED')


@pytest.mark.parametrize('origin,destination', list(permutations(AIRPORT_MAP, 2)))
def test_all_airport_pairs_have_real_services_and_feasible_connections(origin, destination):
    # January, DST transition and summer: local date and elapsed time stay valid.
    for day in ['2027-01-17', '2027-03-28', '2027-05-01']:
        found = search(criteria(origin, destination, day), NOW)
        assert len(found) >= 6, (origin, destination, day, len(found))
        assert len({item['id'] for item in found}) == len(found)
        for item in found:
            legs = item['outbound']
            assert legs[0]['origin'] == origin and legs[-1]['destination'] == destination
            from zoneinfo import ZoneInfo
            first = datetime.fromisoformat(legs[0]['departure'])
            assert first.astimezone(ZoneInfo(AIRPORT_MAP[origin]['zone'])).date() == date.fromisoformat(day)
            for leg in legs:
                assert leg['flight_number'] in {r[0] for r in SCHEDULES[leg['origin'], leg['destination']]}
                assert leg['airline'] == leg['flight_number'][:2]
                elapsed = datetime.fromisoformat(leg['arrival']) - datetime.fromisoformat(leg['departure'])
                assert elapsed.total_seconds() == leg['duration'] * 60
            if len(legs) == 2:
                assert legs[0]['destination'] == legs[1]['origin']
                assert legs[0]['airline'] == legs[1]['airline']
                layover = (datetime.fromisoformat(legs[1]['departure']) - datetime.fromisoformat(legs[0]['arrival'])).total_seconds() / 60
                assert 90 <= layover <= 300
            assert item['source_cents'] > 0


def test_cairo_jeddah_january17_richness_and_same_day_return():
    one_way = search(criteria(), NOW)
    direct = [f for f in one_way if f['stops'] == 0]
    assert len(direct) == 16
    assert {f['airlines'][0] for f in direct} == {'MS', 'SV', 'XY', 'F3', 'SM'}
    assert search(criteria(), NOW) == one_way
    for returning in ['2027-01-17', '2027-01-24']:
        found = search(criteria(return_date=returning), NOW)
        assert len(found) >= 8
        for item in found:
            dwell = datetime.fromisoformat(item['inbound'][0]['departure']) - datetime.fromisoformat(item['outbound'][-1]['arrival'])
            assert dwell.total_seconds() >= 7200


@pytest.mark.parametrize('travel_class', ['Economy', 'Premium Economy', 'Business', 'First'])
def test_cabins_never_invent_low_cost_premium_inventory(travel_class):
    for origin, destination in [('CAI', 'JED'), ('DXB', 'LHR'), ('LHR', 'IST')]:
        found = search(criteria(origin, destination, travel_class=travel_class), NOW)
        for item in found:
            for leg in item['outbound']:
                assert travel_class in cabins(leg['flight_number'], leg['origin'], leg['destination'])
                if travel_class != 'Economy':
                    assert leg['airline'] not in {'F3', 'XY', 'SM'}
        if travel_class == 'Economy' or (origin, destination) == ('DXB', 'LHR'):
            assert found
