from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import re
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from backend.app.database import AuthSession, FareQuote, MonitoringRecord, PasswordReset, TrackedItinerary, User
from backend.app.flights import airport, money, predict, recommend, search
from backend.app.main import create_app
from backend.app.services import INTERVAL, monitor

@pytest.fixture
def app(tmp_path):
    return create_app(tmp_path, start_monitor=False)

def client_for(app):
    client = TestClient(app)
    client.headers['x-csrf-token'] = client.get('/api/auth/csrf').json()['token']
    return client

@pytest.fixture
def client(app):
    with client_for(app) as c:
        yield c

def register(c, email='alex@example.com'):
    r = c.post('/api/auth/register', json={'name': 'Alex Morgan', 'email': email, 'password': 'FlightDemo2026!'})
    assert r.status_code == 200, r.text
    return r.json()['user']

def query(**changes):
    result = {'origin': 'CAI', 'destination': 'JED', 'departure_date': str(date.today()+timedelta(days=18)),
              'return_date': str(date.today()+timedelta(days=25)), 'passengers': 1, 'travel_class': 'Economy'}
    return {**result, **changes}

def flight(c, **changes):
    r = c.post('/api/flights/search', json=query(**changes))
    assert r.status_code == 200, r.text
    return r.json()['flights'][0]

def scenario(c, value):
    r = c.patch('/api/demo/state', json={'scenario': value})
    assert r.status_code == 200

def run(c, key=None):
    r = c.post('/api/demo/monitor', json={'run_id': key or str(uuid4())})
    assert r.status_code == 200, r.text
    return r.json()

def track(c):
    f = flight(c)
    r = c.post('/api/tracked', json={'offer_id': f['id']})
    assert r.status_code == 200, r.text
    return f, r.json()['id']

def test_bi_rules_ties_equality_and_missing():
    points = [{'date': '2026-12-08', 'source_cents': 26000}, {'date': '2026-12-07', 'source_cents': 26000}]
    assert recommend(30000, points) == ('Wait', '2026-12-07', 4000)
    assert recommend(26000, points) == ('Book Now', None, 0)
    assert recommend(30000, []) == (None, None, None)

def test_bi_origin_calendar_horizon_and_round_trip(client):
    f = flight(client)
    p = client.post(f'/api/flights/{f["id"]}/prediction', json={}).json()
    assert len(p['points']) == 7
    assert p['current_price'] == f['price']
    assert p['recommendation'] == 'Wait'
    assert p['savings'] == round(p['current_price']-min(x['price'] for x in p['points']), 2)
    assert p['timezone'] == 'Africa/Cairo'
    # UTC is still Dec 5, but Cairo is already Dec 6; the first future day is Dec 7.
    now = datetime(2026, 12, 5, 23, tzinfo=timezone.utc).timestamp()
    details = {'origin': 'CAI', 'first_departure': datetime(2026, 12, 10, 12, tzinfo=timezone.utc).timestamp()}
    points, reason = predict(details, 30000, now, 'normal')
    assert [x['date'] for x in points] == ['2026-12-07', '2026-12-08', '2026-12-09']
    assert reason is None

def test_bi_near_departure_no_provider_call(client, app):
    f = flight(client, departure_date=str(date.today()+timedelta(days=1)), return_date=None)
    scenario(client, 'provider_failure')
    r = client.post(f'/api/flights/{f["id"]}/prediction', json={})
    assert r.status_code == 200
    assert r.json()['recommendation'] is None
    assert r.json()['points'] == []

def test_fs_validation_empty_failure_and_retry(client):
    for changes in [{'destination':'CAI'}, {'departure_date':'2020-01-01'}, {'return_date':'2020-01-01'}, {'passengers':0}, {'travel_class':'Invalid'}]:
        assert client.post('/api/flights/search', json=query(**changes)).status_code == 422
    scenario(client,'empty_results')
    assert client.post('/api/flights/search',json=query()).json()['flights'] == []
    scenario(client,'provider_failure')
    assert client.post('/api/flights/search',json=query()).status_code == 503
    scenario(client,'normal')
    assert len(client.post('/api/flights/search',json=query()).json()['flights']) >= 4

def test_fs_consistent_fares_and_segments(client):
    a, b = flight(client), flight(client)
    assert a == b
    two = flight(client, passengers=2)
    assert abs(two['price']-2*a['price']) <= .01
    assert two['id'] != a['id']
    assert a['inbound'] and a['outbound']
    connecting = next(f for f in client.post('/api/flights/search',json=query()).json()['flights'] if f['stops']==1)
    assert datetime.fromisoformat(connecting['outbound'][1]['departure']) > datetime.fromisoformat(connecting['outbound'][0]['arrival'])

def test_ac_registration_session_logout_csrf(client,app):
    user = register(client)
    other = register(client_for(app),'other@example.com')
    assert user['id'] != other['id']
    r = client.post('/api/auth/register',json={'name':'Again','email':'ALEX@EXAMPLE.COM','password':'FlightDemo2026!'})
    assert r.status_code == 409
    with app.state.store.sessions() as db:
        a,b = db.get(User,user['id']), db.get(User,other['id'])
        assert a.password_hash != b.password_hash
        assert 'FlightDemo2026!' not in a.password_hash
    cookie = client.cookies.get('ifba_session')
    assert client.get('/api/auth/me').json()['user']['id'] == user['id']
    assert client.post('/api/auth/logout',json={}).status_code == 200
    assert client.get('/api/auth/me').json()['user'] is None
    client.cookies.set('ifba_session',cookie)
    assert client.get('/api/auth/me').json()['user'] is None
    assert TestClient(app).post('/api/auth/login',json={'email':user['email'],'password':'FlightDemo2026!'}).status_code == 403
    assert client.post('/api/auth/login',json={'email':user['email'],'password':'FlightDemo2026!'},headers={'origin':'https://evil.example'}).status_code == 403

def test_mn_alerts_baselines_failure_and_idempotency(client,app):
    register(client)
    f,track_id = track(client)
    assert client.post('/api/tracked',json={'offer_id':f['id']}).status_code == 409
    scenario(client,'provider_failure');run(client)
    row = client.get('/api/tracked').json()['tracked'][0]
    assert row['flight']['price'] == f['price'] and row['current_recommendation'] is None
    assert row['historical_recommendation'] == 'Wait'
    assert client.get('/api/notifications').json()['notifications'] == []
    scenario(client,'price_drop');key=str(uuid4());run(client,key);run(client,key)
    notices = client.get('/api/notifications').json()['notifications']
    assert len(notices)==1 and notices[0]['kind']=='price_drop'
    assert notices[0]['new_price']<notices[0]['old_price']
    scenario(client,'prediction_failure');run(client)
    row=client.get('/api/tracked').json()['tracked'][0]
    assert row['update_status']=='prediction_unavailable' and row['current_recommendation'] is None
    assert row['historical_recommendation']=='Wait'
    scenario(client,'book_now');run(client);run(client)
    notices=client.get('/api/notifications').json()['notifications']
    assert sum(n['kind']=='recommendation' for n in notices)==1
    assert client.patch('/api/notifications/'+notices[0]['id'],json={}).status_code==200
    assert client.get('/api/notifications').json()['notifications'][0]['read_at'] is not None
    client.delete('/api/tracked/'+track_id)
    assert run(client)['processed']==0
    assert client.get('/api/tracked').json()['tracked']==[]
    assert len(client.get('/api/notifications').json()['notifications'])==2

@pytest.mark.parametrize('price_enabled,recommendation_enabled',[(False,False),(False,True),(True,False),(True,True)])
def test_ac_independent_preferences(client,price_enabled,recommendation_enabled):
    user=register(client);track(client)
    prefs={**user['preferences'],'price_alerts':price_enabled,'recommendation_alerts':recommendation_enabled}
    assert client.patch('/api/preferences',json=prefs).status_code==200
    scenario(client,'price_drop');run(client)
    scenario(client,'book_now');run(client)
    notices=client.get('/api/notifications').json()['notifications']
    assert sum(n['kind']=='price_drop' for n in notices)==int(price_enabled)
    assert sum(n['kind']=='recommendation' for n in notices)==int(recommendation_enabled)
    client.patch('/api/preferences',json={**prefs,'price_alerts':True,'recommendation_alerts':True})
    scenario(client,'book_now');run(client)
    assert len(client.get('/api/notifications').json()['notifications'])==len(notices)

def test_nfr_user_isolation(client,app):
    user=register(client);_,track_id=track(client)
    scenario(client,'price_drop');run(client)
    notice=client.get('/api/notifications').json()['notifications'][0]
    other=client_for(app);register(other,'second@example.com')
    assert other.get('/api/tracked').json()['tracked']==[]
    assert other.get('/api/notifications').json()['notifications']==[]
    assert other.delete('/api/tracked/'+track_id).status_code==404
    assert other.patch('/api/notifications/'+notice['id'],json={}).status_code==404
    assert other.get('/api/demo/state').json()['scenario']=='normal'
    assert client.get('/api/auth/me').json()['user']['id']==user['id']

def test_currency_consistency_does_not_generate_alert(client):
    user=register(client);f,_=track(client)
    prefs={**user['preferences'],'currency':'EGP'}
    client.patch('/api/preferences',json=prefs)
    row=client.get('/api/tracked').json()['tracked'][0]
    assert row['flight']['price']==round(f['price']*50, 2)
    assert row['initial_price']==round(f['price']*50, 2)
    p=client.post(f'/api/flights/{f["id"]}/prediction',json={}).json()
    assert p['currency']=='EGP' and p['current_price']==row['flight']['price']
    assert client.get('/api/notifications').json()['notifications']==[]

def test_mn_scheduler_catchup_and_departure(client,app):
    register(client);_,track_id=track(client)
    with app.state.store.sessions() as db:
        row=db.get(TrackedItinerary,track_id);started=row.started_at
    assert monitor(app.state.store,started+INTERVAL-1)==0
    assert monitor(app.state.store,started+INTERVAL*2+1)==1
    assert monitor(app.state.store,started+INTERVAL*2+2)==0
    with app.state.store.sessions() as db:
        row=db.get(TrackedItinerary,track_id)
        assert row.next_check_at==started+INTERVAL*3
        assert len(db.scalars(select(MonitoringRecord)).all())==1
    assert monitor(app.state.store,started+40*86400)==0
    assert client.get('/api/tracked').json()['tracked'][0]['status']=='departed'

def test_recovery_expiry_single_use_and_session_revocation(client,app):
    user=register(client)
    assert client.post('/api/auth/forgot-password',json={'email':'unknown@example.com'}).json()==client.post('/api/auth/forgot-password',json={'email':user['email']}).json()
    # Parse MIME content so line wrapping cannot corrupt the token.
    from email import policy
    from email.parser import BytesParser
    def token():
        file=max((app.state.store.directory/'outbox').glob('*.eml'),key=lambda p:p.stat().st_mtime_ns)
        message=BytesParser(policy=policy.default).parsebytes(file.read_bytes())
        return re.search(r'reset=([A-Za-z0-9_-]+)',message.get_content()).group(1)
    first=token()
    app.state.clock=lambda:time_value+1801
    import time
    time_value=time.time()
    assert client.post('/api/auth/reset-password',json={'token':first,'password':'ChangedDemo2026!'}).status_code==422
    app.state.clock=time.time
    client.post('/api/auth/forgot-password',json={'email':user['email']});second=token()
    assert client.post('/api/auth/reset-password',json={'token':first,'password':'ChangedDemo2026!'}).status_code==422
    assert client.post('/api/auth/reset-password',json={'token':second,'password':'ChangedDemo2026!'}).status_code==200
    assert client.post('/api/auth/reset-password',json={'token':second,'password':'ChangedDemo2026!'}).status_code==422
    assert client.get('/api/auth/me').json()['user'] is None
    assert client.post('/api/auth/login',json={'email':user['email'],'password':'ChangedDemo2026!'}).status_code==200
    assert client.get('/data/outbox').status_code!=200

def test_nfr_persistence_after_engine_restart(client,app):
    user=register(client);f,_=track(client);scenario(client,'price_drop');run(client)
    saved=client.get('/api/tracked').json()
    cookie=client.cookies.get('ifba_session')
    app.state.store.engine.dispose()
    restarted=create_app(app.state.store.directory,start_monitor=False)
    with client_for(restarted) as other:
        other.cookies.set('ifba_session',cookie)
        assert other.get('/api/auth/me').json()['user']['id']==user['id']
        assert other.get('/api/tracked').json()==saved
        assert len(other.get('/api/notifications').json()['notifications'])==1
        assert other.get('/api/flights/'+f['id']).status_code==200

def test_nfr_committed_state_survives_abrupt_process_exit(tmp_path):
    import subprocess
    import sys
    script = '''
import os, sys
from backend.app.main import create_app
from backend.tests.test_app import client_for, register, track, scenario, run
app=create_app(sys.argv[1],start_monitor=False)
c=client_for(app)
u=register(c)
c.patch('/api/preferences',json={**u['preferences'],'currency':'SAR'})
track(c)
scenario(c,'price_drop');run(c)
n=c.get('/api/notifications').json()['notifications'][0]
c.patch('/api/notifications/'+n['id'],json={})
os._exit(19)
'''
    process = subprocess.run([sys.executable, '-c', script, str(tmp_path)], capture_output=True, text=True)
    assert process.returncode == 19, process.stderr
    restarted=create_app(tmp_path,start_monitor=False)
    with client_for(restarted) as c:
        assert c.post('/api/auth/login',json={'email':'alex@example.com','password':'FlightDemo2026!'}).status_code==200
        assert c.get('/api/auth/me').json()['user']['preferences']['currency']=='SAR'
        row=c.get('/api/tracked').json()['tracked'][0]
        assert row['flight']['price']<row['initial_price']
        assert c.get('/api/notifications').json()['notifications'][0]['read_at'] is not None

def test_concurrent_duplicate_registration_is_rejected(app):
    from concurrent.futures import ThreadPoolExecutor
    clients=[client_for(app),client_for(app)]
    body={'name':'Alex','email':'race@example.com','password':'FlightDemo2026!'}
    with ThreadPoolExecutor(max_workers=2) as pool:
        codes=list(pool.map(lambda c:c.post('/api/auth/register',json=body).status_code,clients))
    assert sorted(codes)==[200,409]

def test_manual_prediction_does_not_create_monitoring_alerts(client):
    register(client);f,_=track(client)
    scenario(client,'book_now')
    assert client.post(f'/api/flights/{f["id"]}/prediction',json={}).json()['recommendation']=='Book Now'
    assert client.get('/api/notifications').json()['notifications']==[]
    run(client)
    assert len(client.get('/api/notifications').json()['notifications'])==1

def test_profile_password_change_revokes_other_sessions(client,app):
    user=register(client)
    other=client_for(app)
    other.post('/api/auth/login',json={'email':user['email'],'password':'FlightDemo2026!'})
    assert client.patch('/api/account',json={'name':'Updated Name'}).json()['user']['name']=='Updated Name'
    assert client.post('/api/account/password',json={'current_password':'wrong','new_password':'ChangedDemo2026!'}).status_code==422
    assert client.post('/api/account/password',json={'current_password':'FlightDemo2026!','new_password':'ChangedDemo2026!'}).status_code==200
    assert client.get('/api/auth/me').json()['user']['name']=='Updated Name'
    assert other.get('/api/auth/me').json()['user'] is None
    assert other.post('/api/auth/login',json={'email':user['email'],'password':'FlightDemo2026!'}).status_code==401

def test_initial_tracking_without_prediction_and_retracking(client):
    register(client)
    f=flight(client)
    scenario(client,'prediction_failure')
    first=client.post('/api/tracked',json={'offer_id':f['id']})
    assert first.status_code==200
    row=client.get('/api/tracked').json()['tracked'][0]
    assert row['current_recommendation'] is None and row['flight']['price']==f['price']
    client.delete('/api/tracked/'+row['id'])
    second=client.post('/api/tracked',json={'offer_id':f['id']})
    assert second.status_code==200 and first.json()['id']!=second.json()['id']
