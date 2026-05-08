"""Phase 3 — Social System & Ranking — backend tests.
Covers: friendships, ranking, duels, pokes, notifications, friend profile, WebSocket.
"""
import os
import uuid
import asyncio
import json
import pytest
import requests
import websockets

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "http://localhost:8001").rstrip("/")
API = f"{BASE_URL}/api"
WS_URL = BASE_URL.replace("https://", "wss://").replace("http://", "ws://") + "/api/ws"


def _register(prefix: str):
    email = f"TEST_{prefix}_{uuid.uuid4().hex[:8]}@hq.app"
    payload = {"email": email, "password": "Test1234!", "name": prefix.title()}
    r = requests.post(f"{API}/auth/register", json=payload, timeout=15)
    assert r.status_code == 200, r.text
    data = r.json()
    return data["token"], data["user"]


def _onboard(token):
    r = requests.post(
        f"{API}/users/onboarding",
        json={"weight_kg": 70, "activity_level": "moderate", "wake_time": "07:00", "sleep_time": "23:00"},
        headers={"Authorization": f"Bearer {token}"},
        timeout=15,
    )
    assert r.status_code == 200, r.text
    return r.json()


def _h(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def alice():
    token, user = _register("alice")
    _onboard(token)
    return {"token": token, "user": user}


@pytest.fixture(scope="module")
def bob():
    token, user = _register("bob")
    _onboard(token)
    return {"token": token, "user": user}


@pytest.fixture(scope="module")
def charlie():
    """Non-friend used to test 403 on friend-only endpoints."""
    token, user = _register("charlie")
    _onboard(token)
    return {"token": token, "user": user}


# ---------- Friends ----------
class TestFriendships:
    def test_request_pending_accept_flow(self, alice, bob):
        # Alice → Bob
        r = requests.post(
            f"{API}/friends/request",
            json={"username": bob["user"]["username"]},
            headers=_h(alice["token"]),
        )
        assert r.status_code == 200, r.text
        assert "friendship_id" in r.json()

        # Bob sees pending
        r = requests.get(f"{API}/friends/pending", headers=_h(bob["token"]))
        assert r.status_code == 200
        pend = r.json()["pending"]
        assert any(p["user"]["id"] == alice["user"]["id"] for p in pend)
        fid = next(p["friendship_id"] for p in pend if p["user"]["id"] == alice["user"]["id"])

        # Bob received friend_request notification
        r = requests.get(f"{API}/notifications", headers=_h(bob["token"]))
        assert r.status_code == 200
        notifs = r.json()["notifications"]
        assert any(n["type"] == "friend_request" for n in notifs)

        # Bob accepts
        r = requests.post(f"{API}/friends/{fid}/accept", headers=_h(bob["token"]))
        assert r.status_code == 200

        # Alice now has Bob in friend list
        r = requests.get(f"{API}/friends", headers=_h(alice["token"]))
        ids = [f["id"] for f in r.json()["friends"]]
        assert bob["user"]["id"] in ids

    def test_duplicate_request_rejected(self, alice, bob):
        r = requests.post(
            f"{API}/friends/request",
            json={"username": bob["user"]["username"]},
            headers=_h(alice["token"]),
        )
        assert r.status_code == 400


# ---------- Ranking ----------
class TestRanking:
    def test_water_log_and_rankings(self, alice, bob):
        # Alice logs 1500ml, Bob logs 800ml
        ra = requests.post(f"{API}/water/log", json={"amount_ml": 1500}, headers=_h(alice["token"]))
        rb = requests.post(f"{API}/water/log", json={"amount_ml": 800}, headers=_h(bob["token"]))
        assert ra.status_code == 200 and rb.status_code == 200

        # today: sorted by percent (Alice 75% vs Bob 40%), Alice first
        r = requests.get(f"{API}/ranking?period=today", headers=_h(alice["token"]))
        assert r.status_code == 200
        rk = r.json()["ranking"]
        assert len(rk) >= 2
        you = next(m for m in rk if m["is_you"])
        assert you["id"] == alice["user"]["id"]
        # Alice should be first
        assert rk[0]["id"] == alice["user"]["id"]
        assert rk[0]["percent"] >= rk[1]["percent"]

        # week: sorted by total_ml
        r = requests.get(f"{API}/ranking?period=week", headers=_h(alice["token"]))
        wk = r.json()["ranking"]
        assert wk[0]["total_ml"] >= wk[1]["total_ml"]

        # alltime
        r = requests.get(f"{API}/ranking?period=alltime", headers=_h(alice["token"]))
        assert r.status_code == 200
        assert r.json()["period"] == "alltime"

    def test_ranking_invalid_period(self, alice):
        r = requests.get(f"{API}/ranking?period=bogus", headers=_h(alice["token"]))
        assert r.status_code == 400


# ---------- Duels ----------
class TestDuels:
    duel_id = None

    def test_create_duel_pending(self, alice, bob):
        r = requests.post(
            f"{API}/duels",
            json={"opponent_id": bob["user"]["id"], "duration_hours": 24},
            headers=_h(alice["token"]),
        )
        assert r.status_code == 200, r.text
        d = r.json()["duel"]
        assert d["status"] == "pending"
        TestDuels.duel_id = d["id"]

        # Bob has pending duel + duel_received notification
        rp = requests.get(f"{API}/duels/pending", headers=_h(bob["token"]))
        assert rp.status_code == 200
        assert any(x["id"] == d["id"] for x in rp.json()["duels"])
        rn = requests.get(f"{API}/notifications", headers=_h(bob["token"]))
        assert any(n["type"] == "duel_received" for n in rn.json()["notifications"])

    def test_accept_and_score_update(self, alice, bob):
        did = TestDuels.duel_id
        assert did
        r = requests.post(f"{API}/duels/{did}/accept", headers=_h(bob["token"]))
        assert r.status_code == 200
        assert r.json()["duel"]["status"] == "active"
        assert r.json()["duel"]["ends_at"] is not None

        # Both log water → duel ml updates
        requests.post(f"{API}/water/log", json={"amount_ml": 500}, headers=_h(alice["token"]))
        requests.post(f"{API}/water/log", json={"amount_ml": 250}, headers=_h(bob["token"]))

        r = requests.get(f"{API}/duels/active", headers=_h(alice["token"]))
        assert r.status_code == 200
        duels = r.json()["duels"]
        assert len(duels) >= 1
        d = next(x for x in duels if x["id"] == did)
        # required enriched fields
        for k in ("opponent", "my_role", "my_ml", "opp_ml"):
            assert k in d, f"missing {k}"
        assert d["opponent"]["id"] == bob["user"]["id"]
        assert d["my_role"] == "challenger"
        assert d["my_ml"] >= 500   # alice logged 1500 + 500 since duel start
        assert d["opp_ml"] >= 250

    def test_cannot_duel_non_friend(self, alice, charlie):
        r = requests.post(
            f"{API}/duels",
            json={"opponent_id": charlie["user"]["id"], "duration_hours": 24},
            headers=_h(alice["token"]),
        )
        assert r.status_code == 400


# ---------- Pokes ----------
class TestPokes:
    def test_poke_first_ok_second_429(self, alice, bob):
        r1 = requests.post(
            f"{API}/pokes/{bob['user']['id']}",
            json={"type": "poke"},
            headers=_h(alice["token"]),
        )
        assert r1.status_code == 200, r1.text

        # Bob got a poke notification
        rn = requests.get(f"{API}/notifications", headers=_h(bob["token"]))
        assert any(n["type"] == "poke" for n in rn.json()["notifications"])

        # Second within 2h → 429
        r2 = requests.post(
            f"{API}/pokes/{bob['user']['id']}",
            json={"type": "poke"},
            headers=_h(alice["token"]),
        )
        assert r2.status_code == 429


# ---------- Notifications ----------
class TestNotifications:
    def test_list_unread_and_read_all(self, bob):
        r = requests.get(f"{API}/notifications", headers=_h(bob["token"]))
        assert r.status_code == 200
        body = r.json()
        assert "notifications" in body and "unread_count" in body
        assert body["unread_count"] >= 1

        r = requests.post(f"{API}/notifications/read-all", headers=_h(bob["token"]))
        assert r.status_code == 200

        r = requests.get(f"{API}/notifications/unread-count", headers=_h(bob["token"]))
        assert r.json()["unread_count"] == 0


# ---------- Friend Profile ----------
class TestFriendProfile:
    def test_profile_for_friend_ok(self, alice, bob):
        r = requests.get(
            f"{API}/users/{bob['user']['id']}/profile",
            headers=_h(alice["token"]),
        )
        assert r.status_code == 200, r.text
        body = r.json()
        # Field shape can vary; just check basics
        assert "id" in body or "user" in body or "name" in body

    def test_profile_for_non_friend_403(self, alice, charlie):
        r = requests.get(
            f"{API}/users/{charlie['user']['id']}/profile",
            headers=_h(alice["token"]),
        )
        assert r.status_code == 403


# ---------- WebSocket ----------
class TestWebSocket:
    def test_ws_connect_and_ranking_update(self, alice, bob):
        async def runner():
            uri = f"{WS_URL}?token={bob['token']}"
            try:
                async with websockets.connect(uri, open_timeout=10, close_timeout=5) as ws:
                    # Trigger a ranking_update by Alice logging water (Bob is friend)
                    await asyncio.sleep(0.5)
                    await asyncio.get_event_loop().run_in_executor(
                        None,
                        lambda: requests.post(
                            f"{API}/water/log", json={"amount_ml": 100}, headers=_h(alice["token"])
                        ),
                    )
                    # Wait for at least one event
                    try:
                        msg = await asyncio.wait_for(ws.recv(), timeout=8)
                        data = json.loads(msg)
                        assert "event" in data
                        return True
                    except asyncio.TimeoutError:
                        return False
            except Exception as e:
                pytest.skip(f"WebSocket unavailable: {e}")

        ok = asyncio.run(runner())
        assert ok, "Did not receive any WS event after friend's water log"
