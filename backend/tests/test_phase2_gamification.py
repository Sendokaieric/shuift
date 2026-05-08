"""HydroQuest Phase 2 — gamification (missions / achievements / league / streak risk) tests."""
import os
import uuid
import pytest
import requests
from pymongo import MongoClient

BASE_URL = (os.environ.get("EXPO_PUBLIC_BACKEND_URL") or "https://hydro-foundation.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"
MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "hydroquest")


def _db():
    return MongoClient(MONGO_URL)[DB_NAME]


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def fresh_user(session):
    """Register + onboard a fresh user, return token/id. Cleanup at end."""
    email = f"phase2_{uuid.uuid4().hex[:8]}@hq.app"
    r = session.post(f"{API}/auth/register",
                     json={"email": email, "password": "Test1234!", "name": "Phase2 User"})
    assert r.status_code == 200, r.text
    token = r.json()["token"]
    uid = r.json()["user"]["id"]
    r2 = session.post(f"{API}/users/onboarding", headers=_auth(token),
                      json={"weight_kg": 70, "activity_level": "moderate",
                            "wake_time": "07:00", "sleep_time": "23:00", "city": "SP"})
    assert r2.status_code == 200, r2.text
    yield {"email": email, "token": token, "id": uid, "user": r2.json()}
    db = _db()
    db.users.delete_one({"id": uid})
    db.water_logs.delete_many({"user_id": uid})
    db.user_missions.delete_many({"user_id": uid})
    db.user_achievements.delete_many({"user_id": uid})
    db.league_members.delete_many({"user_id": uid})


# ---------- Missions ----------
class TestMissions:
    def test_daily_missions_auto_generate(self, session, fresh_user):
        r = session.get(f"{API}/missions/daily", headers=_auth(fresh_user["token"]))
        assert r.status_code == 200
        missions = r.json()["missions"]
        assert len(missions) == 5, f"expected 5 daily missions, got {len(missions)}"
        ids = [m["mission_id"] for m in missions]
        assert "daily_goal" in ids
        assert "morning_glass" in ids
        # All have required fields
        for m in missions:
            for k in ("id", "title", "description", "type", "xp_reward", "completed",
                      "progress", "current", "target"):
                assert k in m, f"missing key {k} in {m}"
            assert m["type"] == "daily"

    def test_daily_missions_idempotent(self, session, fresh_user):
        r1 = session.get(f"{API}/missions/daily", headers=_auth(fresh_user["token"])).json()["missions"]
        r2 = session.get(f"{API}/missions/daily", headers=_auth(fresh_user["token"])).json()["missions"]
        ids1 = sorted([m["mission_id"] for m in r1])
        ids2 = sorted([m["mission_id"] for m in r2])
        assert ids1 == ids2

    def test_weekly_missions(self, session, fresh_user):
        r = session.get(f"{API}/missions/weekly", headers=_auth(fresh_user["token"]))
        assert r.status_code == 200
        missions = r.json()["missions"]
        assert len(missions) >= 1
        for m in missions:
            assert m["type"] == "weekly"

    def test_special_missions(self, session, fresh_user):
        r = session.get(f"{API}/missions/special", headers=_auth(fresh_user["token"]))
        assert r.status_code == 200
        missions = r.json()["missions"]
        ids = [m["mission_id"] for m in missions]
        assert "special_first" in ids

    def test_summary_shape(self, session, fresh_user):
        r = session.get(f"{API}/missions/summary", headers=_auth(fresh_user["token"]))
        assert r.status_code == 200
        d = r.json()
        assert "daily_completed" in d and "daily_total" in d
        assert d["daily_total"] == 5

    def test_featured_returns_a_mission(self, session, fresh_user):
        r = session.get(f"{API}/missions/featured", headers=_auth(fresh_user["token"]))
        assert r.status_code == 200
        m = r.json()["mission"]
        assert m is not None
        assert "mission_id" in m and m["completed"] is False


# ---------- Water log triggers achievement + mission XP ----------
class TestWaterLogPhase2Hooks:
    def test_first_log_triggers_first_drop_and_special_first(self, session):
        # New isolated user to avoid prior achievements
        email = f"phase2_{uuid.uuid4().hex[:8]}@hq.app"
        reg = session.post(f"{API}/auth/register",
                           json={"email": email, "password": "Test1234!", "name": "Trigger"}).json()
        token, uid = reg["token"], reg["user"]["id"]
        session.post(f"{API}/users/onboarding", headers=_auth(token),
                     json={"weight_kg": 70, "activity_level": "moderate",
                           "wake_time": "07:00", "sleep_time": "23:00", "city": "SP"})
        # Pre-seed daily missions to ensure special_first exists in user_missions before /water/log
        session.get(f"{API}/missions/daily", headers=_auth(token))
        session.get(f"{API}/missions/special", headers=_auth(token))

        r = session.post(f"{API}/water/log", headers=_auth(token), json={"amount_ml": 250})
        assert r.status_code == 200, r.text
        data = r.json()
        # Required Phase 2 fields
        for k in ("completed_missions", "new_achievements", "mission_xp",
                  "achievement_xp", "level_name", "leveled_up", "base_xp", "xp_gained"):
            assert k in data, f"missing key {k} in response"
        # First drop achievement
        new_ach_ids = [a["id"] for a in data["new_achievements"]]
        assert "first_drop" in new_ach_ids, f"first_drop not unlocked: {new_ach_ids}"
        # special_first mission completed
        completed_mission_ids = [m["id"] for m in data["completed_missions"]]
        assert "special_first" in completed_mission_ids, f"special_first not in completed: {completed_mission_ids}"
        # XP breakdown
        assert data["base_xp"] == 5
        assert data["achievement_xp"] >= 20  # first_drop = +20
        assert data["mission_xp"] >= 20  # special_first = +20
        assert data["xp_gained"] == data["base_xp"] + data["achievement_xp"] + data["mission_xp"]
        # level_name shape
        assert "name" in data["level_name"] and "icon" in data["level_name"]

        # Cleanup
        db = _db()
        db.users.delete_one({"id": uid})
        db.water_logs.delete_many({"user_id": uid})
        db.user_missions.delete_many({"user_id": uid})
        db.user_achievements.delete_many({"user_id": uid})
        db.league_members.delete_many({"user_id": uid})


# ---------- Achievements ----------
class TestAchievements:
    def test_list_returns_15(self, session, fresh_user):
        r = session.get(f"{API}/achievements", headers=_auth(fresh_user["token"]))
        assert r.status_code == 200
        d = r.json()
        assert d["total"] == 15
        assert len(d["achievements"]) == 15
        for a in d["achievements"]:
            for k in ("id", "title", "description", "xp_reward", "icon", "rarity", "unlocked"):
                assert k in a

    def test_pending_then_seen_flow(self, session, fresh_user):
        # trigger first_drop on this user
        session.get(f"{API}/missions/daily", headers=_auth(fresh_user["token"]))
        session.post(f"{API}/water/log", headers=_auth(fresh_user["token"]),
                     json={"amount_ml": 200})
        r = session.get(f"{API}/achievements/pending", headers=_auth(fresh_user["token"]))
        assert r.status_code == 200
        pending = r.json()["pending"]
        ids = [a["id"] for a in pending]
        assert "first_drop" in ids
        # mark seen
        rs = session.post(f"{API}/achievements/seen", headers=_auth(fresh_user["token"]))
        assert rs.status_code == 200
        # pending should now be empty for first_drop
        r2 = session.get(f"{API}/achievements/pending", headers=_auth(fresh_user["token"])).json()
        ids2 = [a["id"] for a in r2["pending"]]
        assert "first_drop" not in ids2


# ---------- League ----------
class TestLeague:
    def test_league_me_shape_8_members(self, session, fresh_user):
        r = session.get(f"{API}/league/me", headers=_auth(fresh_user["token"]))
        assert r.status_code == 200
        d = r.json()
        for k in ("league_name", "icon", "members", "days_left", "user_position", "zone"):
            assert k in d, f"missing {k}"
        assert len(d["members"]) == 8
        assert d["zone"] in ("promote", "stay", "demote")
        you = [m for m in d["members"] if m.get("is_you")]
        assert len(you) == 1
        assert you[0]["position"] == d["user_position"]

    def test_league_xp_increments_after_log(self, session, fresh_user):
        token = fresh_user["token"]
        before = session.get(f"{API}/league/me", headers=_auth(token)).json()
        you_before = next(m for m in before["members"] if m.get("is_you"))
        wxp_before = you_before["week_xp"]
        session.post(f"{API}/water/log", headers=_auth(token), json={"amount_ml": 150})
        after = session.get(f"{API}/league/me", headers=_auth(token)).json()
        you_after = next(m for m in after["members"] if m.get("is_you"))
        assert you_after["week_xp"] >= wxp_before + 5, (
            f"week_xp did not grow: before={wxp_before}, after={you_after['week_xp']}"
        )


# ---------- Streak Risk ----------
class TestStreakRisk:
    def test_streak_risk_shape(self, session, fresh_user):
        r = session.get(f"{API}/streak/risk", headers=_auth(fresh_user["token"]))
        assert r.status_code == 200
        d = r.json()
        for k in ("at_risk", "current_streak", "remaining_ml", "hours_left"):
            assert k in d
        assert isinstance(d["at_risk"], bool)
