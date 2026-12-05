"""Relational state for the local demonstration. All instants are UTC epochs."""
from pathlib import Path
import uuid
from sqlalchemy import Boolean, Column, Float, ForeignKey, Integer, JSON, String, UniqueConstraint, create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker

Base = declarative_base()

def uid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = 'users'
    id = Column(String, primary_key=True, default=uid)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False, unique=True)
    password_hash = Column(String, nullable=False)

class UserPreferences(Base):
    __tablename__ = 'preferences'
    user_id = Column(String, ForeignKey('users.id'), primary_key=True)
    currency = Column(String, default='USD', nullable=False)
    travel_class = Column(String, default='Economy', nullable=False)
    airlines = Column(JSON, default=list, nullable=False)
    price_alerts = Column(Boolean, default=True, nullable=False)
    recommendation_alerts = Column(Boolean, default=True, nullable=False)

class AuthSession(Base):
    __tablename__ = 'sessions'
    token_hash = Column(String, primary_key=True)
    user_id = Column(String, ForeignKey('users.id'), nullable=False, index=True)
    expires_at = Column(Float, nullable=False)

class PasswordReset(Base):
    __tablename__ = 'password_resets'
    token_hash = Column(String, primary_key=True)
    user_id = Column(String, ForeignKey('users.id'), nullable=False)
    expires_at = Column(Float, nullable=False)
    used = Column(Boolean, default=False, nullable=False)

class Itinerary(Base):
    __tablename__ = 'itineraries'
    id = Column(String, primary_key=True)
    details = Column(JSON, nullable=False)
    first_departure = Column(Float, nullable=False)

class FareOffer(Base):
    __tablename__ = 'fare_offers'
    id = Column(String, primary_key=True)
    itinerary_id = Column(String, ForeignKey('itineraries.id'), nullable=False)
    passengers = Column(Integer, nullable=False)
    travel_class = Column(String, nullable=False)
    base_cents = Column(Integer, nullable=False)

class FareQuote(Base):
    __tablename__ = 'fare_quotes'
    id = Column(String, primary_key=True, default=uid)
    offer_id = Column(String, ForeignKey('fare_offers.id'), nullable=False)
    source_cents = Column(Integer, nullable=False)
    captured_at = Column(Float, nullable=False)
    currency = Column(String, nullable=False)
    rate_version = Column(String, default='demo-fx-v1', nullable=False)

class PricePrediction(Base):
    __tablename__ = 'predictions'
    id = Column(String, primary_key=True, default=uid)
    quote_id = Column(String, ForeignKey('fare_quotes.id'), nullable=False)
    generated_at = Column(Float, nullable=False)
    status = Column(String, nullable=False)
    recommendation = Column(String, nullable=True)
    points = Column(JSON, nullable=False)
    purchase_date = Column(String, nullable=True)
    savings_cents = Column(Integer, nullable=True)
    reason = Column(String, nullable=True)

class TrackedItinerary(Base):
    __tablename__ = 'tracked_itineraries'
    id = Column(String, primary_key=True, default=uid)
    user_id = Column(String, ForeignKey('users.id'), nullable=False, index=True)
    offer_id = Column(String, ForeignKey('fare_offers.id'), nullable=False)
    initial_quote_id = Column(String, ForeignKey('fare_quotes.id'), nullable=False)
    latest_quote_id = Column(String, ForeignKey('fare_quotes.id'), nullable=False)
    latest_prediction_id = Column(String, ForeignKey('predictions.id'), nullable=True)
    baseline_recommendation = Column(String, nullable=True)
    current_recommendation = Column(String, nullable=True)
    started_at = Column(Float, nullable=False)
    last_success_at = Column(Float, nullable=False)
    last_attempt_at = Column(Float, nullable=False)
    next_check_at = Column(Float, nullable=False, index=True)
    status = Column(String, nullable=False, default='active')
    update_status = Column(String, default='ok', nullable=False)

class MonitoringRecord(Base):
    __tablename__ = 'monitoring_records'
    __table_args__ = (UniqueConstraint('track_id', 'run_key'),)
    id = Column(String, primary_key=True, default=uid)
    track_id = Column(String, ForeignKey('tracked_itineraries.id'), nullable=False)
    run_key = Column(String, nullable=False)
    checked_at = Column(Float, nullable=False)
    price_status = Column(String, nullable=False)
    quote_id = Column(String, ForeignKey('fare_quotes.id'), nullable=True)
    prediction_id = Column(String, ForeignKey('predictions.id'), nullable=True)

class Notification(Base):
    __tablename__ = 'notifications'
    __table_args__ = (UniqueConstraint('record_id', 'kind'),)
    id = Column(String, primary_key=True, default=uid)
    user_id = Column(String, ForeignKey('users.id'), nullable=False, index=True)
    track_id = Column(String, ForeignKey('tracked_itineraries.id'), nullable=False)
    record_id = Column(String, ForeignKey('monitoring_records.id'), nullable=False)
    kind = Column(String, nullable=False)
    payload = Column(JSON, nullable=False)
    created_at = Column(Float, nullable=False)
    read_at = Column(Float, nullable=True)

class DemoState(Base):
    __tablename__ = 'demo_states'
    owner = Column(String, primary_key=True)
    scenario = Column(String, default='normal', nullable=False)

class Store:
    def __init__(self, directory):
        self.directory = Path(directory)
        self.directory.mkdir(parents=True, exist_ok=True)
        self.engine = create_engine(f'sqlite:///{self.directory / "ifba.sqlite3"}', connect_args={'check_same_thread': False, 'timeout': 15})
        @event.listens_for(self.engine, 'connect')
        def configure(connection, _):
            connection.execute('PRAGMA foreign_keys=ON')
            connection.execute('PRAGMA journal_mode=WAL')
            connection.execute('PRAGMA synchronous=FULL')
        self.sessions = sessionmaker(self.engine, expire_on_commit=False)

    def initialize(self):
        from alembic import command
        from alembic.config import Config
        config = Config(str(Path(__file__).resolve().parents[1] / 'alembic.ini'))
        with self.engine.begin() as connection:
            config.attributes['connection'] = connection
            command.upgrade(config, 'head')
