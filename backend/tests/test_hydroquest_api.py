"""HydroQuest backend API tests covering auth, onboarding, water logging, level info and streak logic."""
import os
import uuid
import pytest
import requests
from datetime import datetime, timezone, timedelta
from pymongo import MongoClient

# Use external EXPO_PUBLIC_BACKEND_URL to mimic real client traffic
BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL") or "https://hydro-foundation.preview.emergentagent.com"
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"

MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "hydroquest")


def _mongo():
    return MongoClient(MONGO_URL)[DB_NAME]


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def test_user(session):
    """Register a fresh user for the run; auto-cleanup at end."""
    email = f"test_{uuid.uuid4().hex[:8]}@hydroquest.app"
    password = "Test1234!"
    name = "Test User"
    r = session.post(f"{API}/auth/register", json={"email": email, "password": password, "name": name})
    assert r.status_code == 200, f"register failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and "user" in data
    yield {"email": email, "password": password, "name": name, "token": data["token"], "user": data["user"]}
    # cleanup
    try:
        db = _mongo()
        db.users.delete_one({"id": data["user"]["id"]})
        db.water_logs.delete_many({"user_id": data["user"]["id"]})
    except Exception as e:
        print(f"cleanup err: {e}")


def auth_headers(token):
    return {"Authorization": f"Bearer {token}"}


# ---------- Auth ----------
class TestAuth:
    def test_register_returns_token_and_user(self, session):
        email = f"test_{uuid.uuid4().hex[:8]}@hydroquest.app"
        r = session.post(f"{API}/auth/register", json={"email": email, "password": "Pass1234", "name": "X"})
        assert r.status_code == 200
        d = r.json()
        assert d["token"] and d["user"]["email"] == email
        assert d["user"]["onboarded"] is False
        assert d["user"]["daily_goal_ml"] == 2000
        # cleanup
        _mongo().users.delete_one({"id": d["user"]["id"]})

    def test_register_duplicate_email_400(self, session, test_user):
        r = session.post(f"{API}/auth/register", json={
            "email": test_user["email"], "password": "x12345", "name": "Dup"
        })
        assert r.status_code == 400

    def test_login_valid(self, session, test_user):
        r = session.post(f"{API}/auth/login", json={
            "email": test_user["email"], "password": test_user["password"]
        })
        assert r.status_code == 200
        assert r.json()["user"]["email"] == test_user["email"]

    def test_login_invalid_returns_401(self, session, test_user):
        r = session.post(f"{API}/auth/login", json={
            "email": test_user["email"], "password": "wrongpass"
        })
        assert r.status_code == 401

    def test_me_with_bearer(self, session, test_user):
        r = session.get(f"{API}/auth/me", headers=auth_headers(test_user["token"]))
        assert r.status_code == 200
        assert r.json()["email"] == test_user["email"]

    def test_me_without_token_401(self, session):
        r = session.get(f"{API}/auth/me")
        assert r.status_code == 401


# ---------- Onboarding ----------
class TestOnboarding:
    def test_onboarding_computes_goal(self, session, test_user):
        # 70 * 35 * 1.1 (moderate) = 2695
        r = session.post(f"{API}/users/onboarding", headers=auth_headers(test_user["token"]),
                         json={"weight_kg": 70, "activity_level": "moderate",
                               "wake_time": "07:00", "sleep_time": "23:00", "city": "São Paulo"})
        assert r.status_code == 200
        u = r.json()
        assert u["onboarded"] is True
        assert u["daily_goal_ml"] == 2695
        assert u["weight_kg"] == 70
        assert u["activity_level"] == "moderate"
        assert u["city"] == "São Paulo"

    def test_water_log_blocked_before_onboarding(self, session):
        # fresh user
        email = f"test_{uuid.uuid4().hex[:8]}@hydroquest.app"
        r = session.post(f"{API}/auth/register", json={"email": email, "password": "Pass1234", "name": "Y"})
        token = r.json()["token"]
        uid = r.json()["user"]["id"]
        r2 = session.post(f"{API}/water/log", headers=auth_headers(token), json={"amount_ml": 250})
        assert r2.status_code == 400
        _mongo().users.delete_one({"id": uid})


# ---------- Water Logging / XP ----------
class TestWaterAndXP:
    def test_water_log_xp_progression(self, session, test_user):
        token = test_user["token"]
        uid = test_user["user"]["id"]
        # Reset water_logs and xp/state for this user, but keep onboarded
        db = _mongo()
        db.water_logs.delete_many({"user_id": uid})
        db.users.update_one({"id": uid}, {"$set": {
            "xp_total": 0, "level": 1,
            "last_50_date": None, "last_100_date": None, "last_goal_date": None
        }})

        # Re-fetch goal to compute thresholds
        me = session.get(f"{API}/auth/me", headers=auth_headers(token)).json()
        goal = me["daily_goal_ml"]
        assert goal == 2695

        # 1st drink: just +5
        r1 = session.post(f"{API}/water/log", headers=auth_headers(token), json={"amount_ml": 250})
        assert r1.status_code == 200
        assert r1.json()["xp_gained"] == 5

        # Drink up to crossing 50% (2695/2 = 1347.5). Already 250. Add 1200 -> total 1450 -> crosses 50%
        r2 = session.post(f"{API}/water/log", headers=auth_headers(token), json={"amount_ml": 1200})
        assert r2.json()["xp_gained"] == 25  # 5 + 20

        # Another drink, no extra bonuses
        r3 = session.post(f"{API}/water/log", headers=auth_headers(token), json={"amount_ml": 200})
        assert r3.json()["xp_gained"] == 5

        # Cross 100%: need total >= 2695. Currently 1650. Add 1100 -> 2750 crosses
        r4 = session.post(f"{API}/water/log", headers=auth_headers(token), json={"amount_ml": 1100})
        assert r4.json()["xp_gained"] == 55  # 5 + 50
        assert r4.json()["goal_reached"] is True

        # Same day crossing 100% again should NOT bonus
        r5 = session.post(f"{API}/water/log", headers=auth_headers(token), json={"amount_ml": 100})
        assert r5.json()["xp_gained"] == 5

        # Today endpoint
        today = session.get(f"{API}/water/today", headers=auth_headers(token)).json()
        assert today["total_ml"] == 250 + 1200 + 200 + 1100 + 100
        assert today["goal_ml"] == 2695
        assert today["percent"] == 100
        assert len(today["logs"]) == 5

        # Validate user xp_total summed up
        me2 = session.get(f"{API}/auth/me", headers=auth_headers(token)).json()
        # 5 + 25 + 5 + 55 + 5 = 95
        assert me2["xp_total"] == 95

    def test_streak_increments_on_goal_consecutive_days(self, session):
        # Create dedicated user to avoid clashing with other tests
        email = f"test_{uuid.uuid4().hex[:8]}@hydroquest.app"
        reg = session.post(f"{API}/auth/register",
                           json={"email": email, "password": "Pass1234", "name": "Streaker"}).json()
        token, uid = reg["token"], reg["user"]["id"]
        session.post(f"{API}/users/onboarding", headers=auth_headers(token),
                     json={"weight_kg": 60, "activity_level": "sedentary",
                           "wake_time": "07:00", "sleep_time": "23:00", "city": "Rio"})
        db = _mongo()
        # Simulate: yesterday goal hit
        yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
        db.users.update_one({"id": uid}, {"$set": {
            "last_goal_date": yesterday, "current_streak": 1, "longest_streak": 1,
            "xp_total": 0, "level": 1, "last_50_date": None, "last_100_date": None
        }})
        # goal = 60*35*1.0 = 2100. Cross 100% in one shot? amount_ml<=5000 so do 2100
        r = session.post(f"{API}/water/log", headers=auth_headers(token), json={"amount_ml": 2100})
        assert r.status_code == 200
        u = r.json()["user"]
        assert u["current_streak"] == 2
        assert u["longest_streak"] >= 2
        # cleanup
        db.users.delete_one({"id": uid})
        db.water_logs.delete_many({"user_id": uid})


# ---------- Users / Updates ----------
class TestUserUpdates:
    def test_put_me_recomputes_goal(self, session, test_user):
        token = test_user["token"]
        # change weight to 80 + activity active -> 80*35*1.2 = 3360
        r = session.put(f"{API}/users/me", headers=auth_headers(token),
                        json={"weight_kg": 80, "activity_level": "active"})
        assert r.status_code == 200
        assert r.json()["daily_goal_ml"] == 3360

    def test_put_me_explicit_goal_kept(self, session, test_user):
        token = test_user["token"]
        r = session.put(f"{API}/users/me", headers=auth_headers(token),
                        json={"daily_goal_ml": 3000})
        assert r.json()["daily_goal_ml"] == 3000


# ---------- Level Info ----------
class TestLevelInfo:
    def test_level_info_shape(self, session, test_user):
        r = session.get(f"{API}/users/level-info", headers=auth_headers(test_user["token"]))
        assert r.status_code == 200
        d = r.json()
        for k in ("level", "name", "icon", "xp_total", "current_threshold", "next_threshold", "progress"):
            assert k in d
        assert d["name"] == "Semente"
        assert 0 <= d["progress"] <= 1
