"""Shared intelligence and monitoring rules for manual and scheduled operations."""
import math
import threading
from sqlalchemy import select
from .database import (DemoState, FareOffer, FareQuote, Itinerary, MonitoringRecord,
                       Notification, PricePrediction, TrackedItinerary, UserPreferences)
from .flights import ProviderUnavailable, airport, money, predict, quote_amount, recommend

MONITOR_LOCK = threading.RLock()
INTERVAL = 6 * 60 * 60

def scenario_for(db, owner):
    state = db.get(DemoState, owner)
    return state.scenario if state else 'normal'

def make_quote(db, offer, now, currency, scenario='normal', previous=None):
    amount = quote_amount(offer.base_cents, scenario, previous)
    quote = FareQuote(offer_id=offer.id, source_cents=amount, captured_at=now, currency=currency)
    db.add(quote)
    db.flush()
    return quote

def make_prediction(db, offer, quote, now, scenario):
    details = db.get(Itinerary, offer.itinerary_id).details
    points, reason = predict(details, quote.source_cents, now, scenario)
    rec, purchase_date, savings = recommend(quote.source_cents, points)
    prediction = PricePrediction(quote_id=quote.id, generated_at=now, status='valid' if points else 'unavailable',
                                 recommendation=rec, points=points, purchase_date=purchase_date,
                                 savings_cents=savings, reason=reason)
    db.add(prediction)
    db.flush()
    return prediction

def offer_view(db, offer, currency, cents=None):
    details = db.get(Itinerary, offer.itinerary_id).details
    return {**details, 'id': offer.id, 'passengers': offer.passengers, 'travel_class': offer.travel_class,
            'price': money(cents if cents is not None else offer.base_cents, currency), 'currency': currency}

def prediction_view(prediction, quote, currency, origin):
    current = money(quote.source_cents, currency)
    points = [{'date': p['date'], 'price': money(p['source_cents'], currency)} for p in prediction.points]
    minimum = min((p['price'] for p in points), default=None)
    return {'id': prediction.id, 'status': prediction.status, 'recommendation': prediction.recommendation,
            'current_price': current, 'points': points, 'purchase_date': prediction.purchase_date,
            'savings': round(current - minimum, 2) if prediction.recommendation == 'Wait' else (0 if points else None),
            'currency': currency, 'generated_at': prediction.generated_at, 'quote_at': quote.captured_at,
            'timezone': airport(origin)['zone'], 'reason': prediction.reason, 'rate_version': 'demo-fx-v1'}

def monitor(store, now, user_id=None, run_key=None, force=False):
    """A failed check never replaces a successful baseline. All writes are atomic."""
    processed = 0
    with MONITOR_LOCK, store.sessions() as db:
        query = select(TrackedItinerary).where(TrackedItinerary.status == 'active')
        if user_id:
            query = query.where(TrackedItinerary.user_id == user_id)
        for track in db.scalars(query).all():
            offer = db.get(FareOffer, track.offer_id)
            itinerary = db.get(Itinerary, offer.itinerary_id)
            if itinerary.first_departure <= now:
                track.status = 'departed'
                track.current_recommendation = None
                continue
            if not force and track.next_check_at > now:
                continue
            key = run_key or f'scheduled:{track.next_check_at:.0f}'
            if db.scalar(select(MonitoringRecord.id).where(MonitoringRecord.track_id == track.id, MonitoringRecord.run_key == key)):
                continue
            prefs = db.get(UserPreferences, track.user_id)
            scenario = scenario_for(db, f'user:{track.user_id}')
            record = MonitoringRecord(track_id=track.id, run_key=key, checked_at=now, price_status='failed')
            db.add(record)
            db.flush()
            track.last_attempt_at = now
            previous = db.get(FareQuote, track.latest_quote_id)
            try:
                quote = make_quote(db, offer, now, prefs.currency, scenario, previous.source_cents)
                prediction = make_prediction(db, offer, quote, now, scenario)
                record.price_status, record.quote_id, record.prediction_id = 'valid', quote.id, prediction.id
                if quote.source_cents < previous.source_cents and prefs.price_alerts:
                    db.add(Notification(user_id=track.user_id, track_id=track.id, record_id=record.id, kind='price_drop',
                                        created_at=now, payload={'origin': itinerary.details['origin'], 'destination': itinerary.details['destination'],
                                                                  'old_cents': previous.source_cents, 'new_cents': quote.source_cents}))
                track.latest_quote_id, track.last_success_at = quote.id, now
                track.current_recommendation = prediction.recommendation
                track.update_status = 'ok' if prediction.status == 'valid' else 'prediction_unavailable'
                if prediction.recommendation:
                    if track.baseline_recommendation == 'Wait' and prediction.recommendation == 'Book Now' and prefs.recommendation_alerts:
                        db.add(Notification(user_id=track.user_id, track_id=track.id, record_id=record.id, kind='recommendation',
                                            created_at=now, payload={'origin': itinerary.details['origin'], 'destination': itinerary.details['destination'],
                                                                      'new_cents': quote.source_cents}))
                    track.baseline_recommendation = prediction.recommendation
                    track.latest_prediction_id = prediction.id
            except ProviderUnavailable:
                track.update_status = 'provider_unavailable'
                track.current_recommendation = None
            if not force:
                slots = max(1, math.floor((now - track.started_at) / INTERVAL) + 1)
                track.next_check_at = track.started_at + slots * INTERVAL
            processed += 1
        db.commit()
    return processed
