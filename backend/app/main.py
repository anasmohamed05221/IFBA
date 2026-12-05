import asyncio
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta
from email.message import EmailMessage
import hmac
import os
from pathlib import Path
import secrets
import time
from typing import Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from sqlalchemy import delete, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .database import (AuthSession, DemoState, FareOffer, FareQuote, Itinerary,
                       Notification, PasswordReset, PricePrediction, Store,
                       TrackedItinerary, User, UserPreferences)
from .flights import AIRLINES, AIRPORTS, AIRPORT_MAP, CLASSES, RATES, ProviderUnavailable, airport, money, predict, search
from .security import digest, hash_password, verify_password
from .services import INTERVAL, MONITOR_LOCK, make_prediction, make_quote, monitor, offer_view, prediction_view, scenario_for

ROOT = Path(__file__).resolve().parents[2]
Scenario = Literal['normal', 'price_drop', 'book_now', 'empty_results', 'provider_failure', 'prediction_failure', 'tied_minimum']

class Input(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)

class Credentials(Input):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

class Register(Credentials):
    name: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=10, max_length=128)

class FlightSearch(Input):
    origin: str
    destination: str
    departure_date: date
    return_date: date | None = None
    passengers: int = Field(default=1, ge=1, le=9)
    travel_class: str = 'Economy'

    @field_validator('origin', 'destination')
    @classmethod
    def valid_airport(cls, value):
        if value not in AIRPORT_MAP:
            raise ValueError('Choose a supported airport.')
        return value

    @field_validator('travel_class')
    @classmethod
    def valid_class(cls, value):
        if value not in CLASSES:
            raise ValueError('Choose a supported travel class.')
        return value

class Preferences(Input):
    currency: Literal['USD', 'EGP', 'SAR', 'AED']
    travel_class: Literal['Economy', 'Premium Economy', 'Business', 'First']
    airlines: list[str] = Field(max_length=20)
    price_alerts: bool
    recommendation_alerts: bool

    @field_validator('airlines')
    @classmethod
    def valid_airlines(cls, value):
        if any(code not in AIRLINES for code in value):
            raise ValueError('Unknown airline preference.')
        return sorted(set(value))

class Profile(Input):
    name: str = Field(min_length=1, max_length=80)

class PasswordChange(Input):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=10, max_length=128)

class Forgot(Input):
    email: EmailStr

class Reset(Input):
    token: str = Field(min_length=20, max_length=200)
    password: str = Field(min_length=10, max_length=128)

class Tracking(Input):
    offer_id: str = Field(max_length=64)

class DemoInput(Input):
    scenario: Scenario

class MonitorInput(Input):
    run_id: UUID

def fail(status, code, message):
    raise HTTPException(status, {'code': code, 'message': message})

def seed_demo(store):
    with store.sessions() as db:
        for email, name, currency in [('demo@example.com', 'Alex Morgan', 'USD'), ('second@example.com', 'Sam Taylor', 'EGP')]:
            if not db.scalar(select(User.id).where(User.email == email)):
                user = User(email=email, name=name, password_hash=hash_password('FlightDemo2026!'))
                db.add(user)
                db.flush()
                db.add(UserPreferences(user_id=user.id, currency=currency))
        db.commit()

def create_app(directory=None, start_monitor=True):
    store = Store(directory or os.environ.get('IFBA_DATA_DIR', str(ROOT / 'data')))
    store.initialize()

    @asynccontextmanager
    async def lifespan(app):
        async def scheduler():
            while True:
                try:
                    await asyncio.to_thread(monitor, store, app.state.clock())
                except Exception:
                    import logging
                    logging.getLogger('ifba').exception('Scheduled monitoring failed; persisted data retained')
                await asyncio.sleep(30)
        task = asyncio.create_task(scheduler()) if start_monitor else None
        yield
        if task:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass

    app = FastAPI(title='IFBA academic demonstration', version='1.0.0', lifespan=lifespan)
    app.state.store, app.state.clock = store, time.time
    app.state.demo = os.environ.get('IFBA_DEMO_MODE', '1') == '1'
    allowed_origins = set(os.environ.get('IFBA_ORIGINS', 'http://127.0.0.1:8000,http://localhost:8000,http://127.0.0.1:5173,http://localhost:5173').split(','))

    @app.middleware('http')
    async def browser_security(request, call_next):
        if request.url.path.startswith('/api') and request.method not in ('GET', 'HEAD', 'OPTIONS'):
            cookie, header = request.cookies.get('ifba_csrf', ''), request.headers.get('x-csrf-token', '')
            if not cookie or not hmac.compare_digest(cookie, header):
                return JSONResponse({'code': 'csrf', 'message': 'Your security token expired. Reload and try again.'}, status_code=403)
            origin = request.headers.get('origin')
            if origin and origin not in allowed_origins:
                return JSONResponse({'code': 'origin', 'message': 'Request origin is not allowed.'}, status_code=403)
        response = await call_next(request)
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Referrer-Policy'] = 'same-origin'
        response.headers['X-Frame-Options'] = 'DENY'
        if request.url.path.startswith('/api'):
            response.headers['Cache-Control'] = 'no-store'
        return response

    @app.exception_handler(HTTPException)
    async def domain_error(_, error):
        return JSONResponse(error.detail if isinstance(error.detail, dict) else {'message': str(error.detail)}, status_code=error.status_code)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_, error):
        fields = {str(e['loc'][-1]): e['msg'].removeprefix('Value error, ') for e in error.errors()}
        return JSONResponse({'code': 'validation', 'message': 'Please check the highlighted fields.', 'fields': fields}, status_code=422)

    @app.exception_handler(ProviderUnavailable)
    async def provider_error(_, error):
        return JSONResponse({'code': 'provider_unavailable', 'message': str(error)}, status_code=503)

    def db_session():
        with store.sessions() as db:
            try:
                yield db
                db.commit()
            except Exception:
                db.rollback()
                raise

    def maybe_user(request: Request, db: Session = Depends(db_session)):
        token = request.cookies.get('ifba_session')
        session = db.get(AuthSession, digest(token)) if token else None
        return db.get(User, session.user_id) if session and session.expires_at > app.state.clock() else None

    def require_user(user=Depends(maybe_user)):
        if not user:
            fail(401, 'authentication', 'Please sign in to continue.')
        return user

    def owner(request, user):
        return f'user:{user.id}' if user else 'guest:' + digest(request.cookies.get('ifba_csrf', ''))

    def currency_for(db, user):
        return db.get(UserPreferences, user.id).currency if user else 'USD'

    def public_user(db, user):
        if not user:
            return None
        prefs = db.get(UserPreferences, user.id)
        return {'id': user.id, 'name': user.name, 'email': user.email, 'preferences': {
            'currency': prefs.currency, 'travel_class': prefs.travel_class, 'airlines': prefs.airlines,
            'price_alerts': prefs.price_alerts, 'recommendation_alerts': prefs.recommendation_alerts}}

    def set_session(db, response, user):
        token = secrets.token_urlsafe(32)
        db.add(AuthSession(token_hash=digest(token), user_id=user.id, expires_at=app.state.clock() + 7 * 86400))
        response.set_cookie('ifba_session', token, httponly=True, samesite='lax', secure=os.environ.get('IFBA_HTTPS') == '1', max_age=7*86400)

    def get_offer(db, offer_id):
        offer = db.get(FareOffer, offer_id)
        if not offer:
            fail(404, 'not_found', 'Flight not found. Please search again.')
        return offer

    @app.get('/api/health')
    def health(db: Session = Depends(db_session)):
        db.execute(text('SELECT 1'))
        return {'status': 'ok', 'demo_mode': app.state.demo}

    @app.get('/api/meta')
    def meta():
        return {'airports': AIRPORTS, 'airlines': AIRLINES, 'classes': list(CLASSES), 'currencies': list(RATES),
                'demo_mode': app.state.demo, 'rate_version': 'demo-fx-v1'}

    @app.get('/api/auth/csrf')
    def csrf(request: Request, response: Response):
        token = request.cookies.get('ifba_csrf') or secrets.token_urlsafe(32)
        response.set_cookie('ifba_csrf', token, samesite='lax', secure=os.environ.get('IFBA_HTTPS') == '1')
        return {'token': token}

    @app.get('/api/auth/me')
    def me(user=Depends(maybe_user), db: Session = Depends(db_session)):
        return {'user': public_user(db, user)}

    @app.post('/api/auth/register')
    def register(data: Register, response: Response, db: Session = Depends(db_session)):
        email = str(data.email).strip().casefold()
        user = User(name=data.name, email=email, password_hash=hash_password(data.password))
        db.add(user)
        try:
            db.flush()
        except IntegrityError:
            db.rollback()
            fail(409, 'duplicate_email', 'An account with that email already exists.')
        db.add(UserPreferences(user_id=user.id))
        db.flush()
        set_session(db, response, user)
        return {'user': public_user(db, user)}

    @app.post('/api/auth/login')
    def login(data: Credentials, request: Request, response: Response, db: Session = Depends(db_session)):
        user = db.scalar(select(User).where(User.email == str(data.email).strip().casefold()))
        if not user or not verify_password(data.password, user.password_hash):
            fail(401, 'credentials', 'The email or password is incorrect.')
        old = request.cookies.get('ifba_session')
        if old:
            db.execute(delete(AuthSession).where(AuthSession.token_hash == digest(old)))
        set_session(db, response, user)
        return {'user': public_user(db, user)}

    @app.post('/api/auth/logout')
    def logout(request: Request, response: Response, db: Session = Depends(db_session)):
        token = request.cookies.get('ifba_session')
        if token:
            db.execute(delete(AuthSession).where(AuthSession.token_hash == digest(token)))
        response.delete_cookie('ifba_session')
        return {'ok': True}

    @app.patch('/api/account')
    def profile(data: Profile, user=Depends(require_user), db: Session = Depends(db_session)):
        user.name = data.name
        db.flush()
        return {'user': public_user(db, user)}

    @app.patch('/api/preferences')
    def preferences(data: Preferences, user=Depends(require_user), db: Session = Depends(db_session)):
        prefs = db.get(UserPreferences, user.id)
        for key, value in data.model_dump().items():
            setattr(prefs, key, value)
        db.flush()
        return {'user': public_user(db, user)}

    @app.post('/api/account/password')
    def change_password(data: PasswordChange, response: Response, user=Depends(require_user), db: Session = Depends(db_session)):
        if not verify_password(data.current_password, user.password_hash):
            fail(422, 'password', 'Your current password is incorrect.')
        user.password_hash = hash_password(data.new_password)
        db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
        set_session(db, response, user)
        return {'ok': True}

    @app.post('/api/auth/forgot-password')
    def forgot(data: Forgot, db: Session = Depends(db_session)):
        user = db.scalar(select(User).where(User.email == str(data.email).strip().casefold()))
        if user:
            db.execute(update(PasswordReset).where(PasswordReset.user_id == user.id).values(used=True))
            token = secrets.token_urlsafe(32)
            db.add(PasswordReset(token_hash=digest(token), user_id=user.id, expires_at=app.state.clock()+1800))
            outbox = store.directory / 'outbox'
            outbox.mkdir(mode=0o700, exist_ok=True)
            message = EmailMessage()
            message['To'], message['From'], message['Subject'] = user.email, 'IFBA <noreply@example.com>', 'Reset your IFBA password'
            base = os.environ.get('IFBA_PUBLIC_URL', 'http://127.0.0.1:8000')
            message.set_content(f'Use this single-use link within 30 minutes:\n{base}/?reset={token}\n\nThis email delivery is simulated locally.')
            path = outbox / f'{secrets.token_hex(8)}.eml'
            path.write_text(message.as_string())
            path.chmod(0o600)
        return {'message': 'If that email is registered, a password reset email has been prepared.'}

    @app.post('/api/auth/reset-password')
    def reset(data: Reset, db: Session = Depends(db_session)):
        with MONITOR_LOCK:
            record = db.get(PasswordReset, digest(data.token))
            if not record or record.used or record.expires_at <= app.state.clock():
                fail(422, 'reset_token', 'This reset link has expired or has already been used.')
            changed = db.execute(update(PasswordReset).where(PasswordReset.token_hash == record.token_hash, PasswordReset.used.is_(False), PasswordReset.expires_at > app.state.clock()).values(used=True))
            if changed.rowcount != 1:
                fail(422, 'reset_token', 'This reset link has already been used.')
            db.get(User, record.user_id).password_hash = hash_password(data.password)
            db.execute(delete(AuthSession).where(AuthSession.user_id == record.user_id))
            db.commit()
        return {'ok': True}

    @app.post('/api/flights/search')
    def flight_search(data: FlightSearch, request: Request, user=Depends(maybe_user), db: Session = Depends(db_session)):
        today = datetime.fromtimestamp(app.state.clock(), ZoneInfo(airport(data.origin)['zone'])).date()
        if data.origin == data.destination:
            fail(422, 'search', 'Origin and destination must be different airports.')
        if data.departure_date < today:
            fail(422, 'search', 'Departure date cannot be in the past.')
        if data.return_date and data.return_date < data.departure_date:
            fail(422, 'search', 'Return date cannot be before departure.')
        if max(data.departure_date, data.return_date or data.departure_date) > today + timedelta(days=180):
            fail(422, 'search', 'This demonstration supports dates up to 180 days ahead.')
        scenario = scenario_for(db, owner(request, user)) if app.state.demo else 'normal'
        criteria = data.model_dump(mode='json')
        found = search(criteria, app.state.clock(), scenario)
        currency = currency_for(db, user)
        for item in found:
            if not db.get(Itinerary, item['itinerary_id']):
                db.add(Itinerary(id=item['itinerary_id'], first_departure=item['first_departure'], details=item))
                db.flush()
            if not db.get(FareOffer, item['id']):
                db.add(FareOffer(id=item['id'], itinerary_id=item['itinerary_id'], passengers=item['passengers'], travel_class=item['travel_class'], base_cents=item['source_cents']))
        db.flush()
        return {'flights': [offer_view(db, db.get(FareOffer, f['id']), currency) for f in found], 'currency': currency}

    @app.get('/api/flights/{offer_id}')
    def details(offer_id: str, user=Depends(maybe_user), db: Session = Depends(db_session)):
        return offer_view(db, get_offer(db, offer_id), currency_for(db, user))

    @app.post('/api/flights/{offer_id}/prediction')
    def prediction(offer_id: str, request: Request, user=Depends(maybe_user), db: Session = Depends(db_session)):
        offer = get_offer(db, offer_id)
        currency, now = currency_for(db, user), app.state.clock()
        details = db.get(Itinerary, offer.itinerary_id).details
        eligible, reason = predict(details, offer.base_cents, now, 'normal')
        if not eligible:
            return {'status': 'unavailable', 'recommendation': None, 'reason': reason, 'points': [], 'currency': currency,
                    'generated_at': now, 'timezone': airport(details['origin'])['zone'], 'savings': None, 'purchase_date': None,
                    'current_price': None}
        scenario = scenario_for(db, owner(request, user)) if app.state.demo else 'normal'
        quote = make_quote(db, offer, now, currency, scenario)
        result = make_prediction(db, offer, quote, now, scenario)
        return prediction_view(result, quote, currency, details['origin'])

    @app.post('/api/tracked')
    def track(data: Tracking, user=Depends(require_user), db: Session = Depends(db_session)):
        with MONITOR_LOCK:
            offer = get_offer(db, data.offer_id)
            itinerary = db.get(Itinerary, offer.itinerary_id)
            if itinerary.first_departure <= app.state.clock():
                fail(422, 'departed', 'This flight has already departed.')
            if db.scalar(select(TrackedItinerary.id).where(TrackedItinerary.user_id == user.id, TrackedItinerary.offer_id == offer.id, TrackedItinerary.status == 'active')):
                fail(409, 'duplicate_tracking', 'You are already tracking this flight.')
            now, currency = app.state.clock(), currency_for(db, user)
            scenario = scenario_for(db, f'user:{user.id}') if app.state.demo else 'normal'
            quote = make_quote(db, offer, now, currency, scenario)
            prediction = make_prediction(db, offer, quote, now, scenario)
            row = TrackedItinerary(user_id=user.id, offer_id=offer.id, initial_quote_id=quote.id, latest_quote_id=quote.id,
                latest_prediction_id=prediction.id if prediction.recommendation else None, baseline_recommendation=prediction.recommendation,
                current_recommendation=prediction.recommendation, started_at=now, last_success_at=now, last_attempt_at=now,
                next_check_at=now+INTERVAL, update_status='ok' if prediction.recommendation else 'prediction_unavailable')
            db.add(row)
            try:
                db.commit()
            except IntegrityError:
                db.rollback()
                fail(409, 'duplicate_tracking', 'You are already tracking this flight.')
            return {'id': row.id}

    @app.get('/api/tracked')
    def tracked(user=Depends(require_user), db: Session = Depends(db_session)):
        rows = db.scalars(select(TrackedItinerary).where(TrackedItinerary.user_id == user.id, TrackedItinerary.status != 'removed').order_by(TrackedItinerary.started_at.desc())).all()
        currency, now = currency_for(db, user), app.state.clock()
        output = []
        for row in rows:
            offer = db.get(FareOffer, row.offer_id)
            if db.get(Itinerary, offer.itinerary_id).first_departure <= now:
                row.status = 'departed'
                row.current_recommendation = None
            initial, latest = db.get(FareQuote, row.initial_quote_id), db.get(FareQuote, row.latest_quote_id)
            output.append({'id': row.id, 'flight': offer_view(db, offer, currency, latest.source_cents), 'initial_price': money(initial.source_cents, currency),
                'current_recommendation': row.current_recommendation, 'historical_recommendation': row.baseline_recommendation,
                'last_success_at': row.last_success_at, 'last_attempt_at': row.last_attempt_at, 'next_check_at': row.next_check_at,
                'status': row.status, 'update_status': row.update_status, 'stale': now-row.last_success_at > INTERVAL})
        return {'tracked': output}

    @app.delete('/api/tracked/{track_id}')
    def untrack(track_id: str, user=Depends(require_user), db: Session = Depends(db_session)):
        with MONITOR_LOCK:
            row = db.get(TrackedItinerary, track_id)
            if not row or row.user_id != user.id:
                fail(404, 'not_found', 'Tracked flight not found.')
            row.status = 'removed'
            db.commit()
        return {'ok': True}

    @app.get('/api/notifications')
    def notifications(user=Depends(require_user), db: Session = Depends(db_session)):
        currency = currency_for(db, user)
        rows = db.scalars(select(Notification).where(Notification.user_id == user.id).order_by(Notification.created_at.desc())).all()
        return {'notifications': [{'id': r.id, 'kind': r.kind, 'created_at': r.created_at, 'read_at': r.read_at,
            'track_id': r.track_id, 'offer_id': db.get(TrackedItinerary, r.track_id).offer_id,
            **{k: v for k, v in r.payload.items() if not k.endswith('_cents')}, 'currency': currency,
            'new_price': money(r.payload['new_cents'], currency),
            'old_price': money(r.payload['old_cents'], currency) if 'old_cents' in r.payload else None} for r in rows]}

    @app.patch('/api/notifications/{notification_id}')
    def mark_read(notification_id: str, user=Depends(require_user), db: Session = Depends(db_session)):
        row = db.get(Notification, notification_id)
        if not row or row.user_id != user.id:
            fail(404, 'not_found', 'Notification not found.')
        row.read_at = row.read_at or app.state.clock()
        return {'ok': True}

    @app.get('/api/demo/state')
    def demo_state(request: Request, user=Depends(maybe_user), db: Session = Depends(db_session)):
        return {'scenario': scenario_for(db, owner(request, user)), 'enabled': app.state.demo}

    @app.patch('/api/demo/state')
    def change_demo(data: DemoInput, request: Request, user=Depends(maybe_user), db: Session = Depends(db_session)):
        if not app.state.demo:
            fail(404, 'demo_disabled', 'Demonstration controls are disabled.')
        key = owner(request, user)
        state = db.get(DemoState, key)
        if not state:
            state = DemoState(owner=key)
            db.add(state)
        state.scenario = data.scenario
        return {'scenario': data.scenario}

    @app.post('/api/demo/monitor')
    def run_monitor(data: MonitorInput, user=Depends(require_user)):
        if not app.state.demo:
            fail(404, 'demo_disabled', 'Demonstration controls are disabled.')
        count = monitor(store, app.state.clock(), user_id=user.id, run_key=str(data.run_id), force=True)
        return {'processed': count}

    # A built app is served from the same origin as its API. Never expose data/outbox.
    dist = ROOT / 'frontend' / 'dist'
    if (dist / 'assets').is_dir():
        app.mount('/assets', StaticFiles(directory=dist / 'assets'), name='assets')
    @app.get('/{path:path}', include_in_schema=False)
    def frontend(path: str):
        if path.startswith(('api/', 'data/', 'backend/', 'design/', '.')) or path == 'data':
            fail(404, 'not_found', 'API route not found.')
        if path in ('ifba-logo.svg', 'travel-hero.jpg') and (dist / path).is_file():
            return FileResponse(dist / path)
        if (dist / 'index.html').is_file():
            return FileResponse(dist / 'index.html')
        return JSONResponse({'message': 'Build the frontend first: cd frontend && npm run build'}, status_code=503)

    return app

app = create_app()
