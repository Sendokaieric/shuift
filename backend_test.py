"""HydroQuest Phase 5 Backend E2E Test Suite.

Tests the new endpoints added in Bloco 5A:
  - /api/avatars (catalog + unlock state)
  - /api/themes  (catalog + unlock state)
  - /api/users/me/color-theme (PUT)
  - /api/users/me/avatar (PUT, unlock enforcement)
  - /api/weather (OpenWeatherMap integration, cache, factor)
  - /api/groups/* (create, join, mine, detail, feed, leave)
  - regression smoke on /api/water/log
"""

from __future__ import annotations

import sys
import uuid
import traceback
from typing import Any, Dict, List

import requests

# ---------- Setup ----------
FRONTEND_ENV = "/app/frontend/.env"
BACKEND_URL = None
with open(FRONTEND_ENV, "r") as f:
    for line in f:
        if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
            BACKEND_URL = line.split("=", 1)[1].strip().strip('"')
            break

assert BACKEND_URL, "EXPO_PUBLIC_BACKEND_URL not found"
API = BACKEND_URL.rstrip("/") + "/api"
print(f"[setup] API base: {API}")

results: List[Dict[str, Any]] = []
failures: List[str] = []


def record(name: str, passed: bool, detail: str = ""):
    status = "PASS" if passed else "FAIL"
    line = f"[{status}] {name}" + (f" — {detail}" if detail else "")
    print(line)
    results.append({"name": name, "passed": passed, "detail": detail})
    if not passed:
        failures.append(line)


def auth_headers(token: str) -> Dict[str, str]:
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def register_user(name_seed: str) -> Dict[str, Any]:
    suffix = uuid.uuid4().hex[:8]
    email = f"phase5.{name_seed}.{suffix}@hydroquest.app"
    payload = {"email": email, "password": "Test1234!", "name": f"Phase5 {name_seed.title()}"}
    r = requests.post(f"{API}/auth/register", json=payload, timeout=15)
    if r.status_code != 200:
        raise RuntimeError(f"register failed [{r.status_code}]: {r.text[:200]}")
    body = r.json()
    return {"token": body["token"], "user": body["user"], "email": email}


def onboard_user(token: str) -> Dict[str, Any]:
    payload = {
        "weight_kg": 70,
        "activity_level": "moderate",
        "tz_offset_minutes": -180,
    }
    r = requests.post(f"{API}/users/onboarding", json=payload, headers=auth_headers(token), timeout=15)
    assert r.status_code == 200, f"onboarding failed: {r.status_code} {r.text[:200]}"
    return r.json()


def main():
    print("\n=== Phase 5 E2E ===\n")

    try:
        a = register_user("alice")
        b = register_user("bruno")
        c = register_user("carla")
        d = register_user("diego")
        record("auth.register x4", True,
               f"A:{a['user']['id'][:8]} B:{b['user']['id'][:8]} C:{c['user']['id'][:8]} D:{d['user']['id'][:8]}")
    except Exception as e:
        record("auth.register x4", False, str(e))
        return

    for label, u in (("A", a), ("B", b), ("C", c), ("D", d)):
        try:
            user_after = onboard_user(u["token"])
            u["user"] = user_after
            record(f"onboarding.{label}", True, f"daily_goal_ml={user_after.get('daily_goal_ml')}")
        except Exception as e:
            record(f"onboarding.{label}", False, str(e))
            return

    # ---------- 1. Avatars catalog ----------
    try:
        r = requests.get(f"{API}/avatars", headers=auth_headers(a["token"]), timeout=10)
        assert r.status_code == 200, f"status={r.status_code} body={r.text[:200]}"
        body = r.json()
        avatars = body.get("avatars")
        metrics = body.get("metrics")
        assert isinstance(avatars, list) and len(avatars) == 8, f"expected 8 avatars, got {len(avatars) if avatars else 0}"
        required_keys = {"id", "label", "icon", "description", "unlock_type", "unlock_value", "unlocked", "selected"}
        for av in avatars:
            missing = required_keys - set(av.keys())
            assert not missing, f"avatar {av.get('id')} missing keys {missing}"
        unlocked = [av for av in avatars if av["unlocked"]]
        assert len(unlocked) == 1 and unlocked[0]["id"] == "drop", \
            f"only drop should be unlocked, got {[u['id'] for u in unlocked]}"
        selected = [av for av in avatars if av["selected"]]
        assert len(selected) == 1 and selected[0]["id"] == "drop", \
            f"default selected should be drop, got {[s['id'] for s in selected]}"
        assert isinstance(metrics, dict), "metrics missing"
        for mk in ("level", "longest_streak", "missions_completed", "epic_achievements", "max_league"):
            assert mk in metrics, f"metrics missing {mk}"
        record("GET /api/avatars", True, "8 avatars; only drop unlocked; metrics keys ok")
    except Exception as e:
        record("GET /api/avatars", False, str(e))

    # ---------- 2. Themes catalog ----------
    try:
        r = requests.get(f"{API}/themes", headers=auth_headers(a["token"]), timeout=10)
        assert r.status_code == 200, f"status={r.status_code}"
        body = r.json()
        themes = body.get("themes")
        assert isinstance(themes, list) and len(themes) == 4, \
            f"expected 4 themes, got {len(themes) if themes else 0}"
        ids = sorted([t["id"] for t in themes])
        assert ids == ["blue", "gold", "green", "purple"], f"bad theme ids: {ids}"
        unlocked_ids = [t["id"] for t in themes if t["unlocked"]]
        assert unlocked_ids == ["green"], f"only green should be unlocked, got {unlocked_ids}"
        record("GET /api/themes", True, "4 themes; only green unlocked")
    except Exception as e:
        record("GET /api/themes", False, str(e))

    try:
        r = requests.put(f"{API}/users/me/color-theme", json={"color_theme": "blue"},
                         headers=auth_headers(a["token"]), timeout=10)
        assert r.status_code == 403, f"expected 403 got {r.status_code}: {r.text[:200]}"
        body = r.json()
        assert body.get("detail") == "Tema bloqueado", f"bad detail: {body}"
        record("PUT /color-theme blue (locked)", True, "403 'Tema bloqueado'")
    except Exception as e:
        record("PUT /color-theme blue (locked)", False, str(e))

    try:
        r = requests.put(f"{API}/users/me/color-theme", json={"color_theme": "green"},
                         headers=auth_headers(a["token"]), timeout=10)
        assert r.status_code == 200, f"expected 200 got {r.status_code}: {r.text[:200]}"
        body = r.json()
        assert body.get("ok") is True and body.get("color_theme") == "green", f"bad body: {body}"
        record("PUT /color-theme green", True, "200 ok")
    except Exception as e:
        record("PUT /color-theme green", False, str(e))

    try:
        r = requests.put(f"{API}/users/me/color-theme", json={"color_theme": "rainbow"},
                         headers=auth_headers(a["token"]), timeout=10)
        assert r.status_code == 422, f"expected 422 got {r.status_code}: {r.text[:200]}"
        record("PUT /color-theme rainbow (invalid)", True, "422")
    except Exception as e:
        record("PUT /color-theme rainbow (invalid)", False, str(e))

    # ---------- 3. Avatar update enforcement ----------
    try:
        r = requests.put(f"{API}/users/me/avatar", json={"avatar_id": "shark"},
                         headers=auth_headers(a["token"]), timeout=10)
        assert r.status_code == 403, f"expected 403 got {r.status_code}: {r.text[:200]}"
        body = r.json()
        assert body.get("detail") == "Avatar bloqueado", f"bad detail: {body}"
        record("PUT /avatar shark (locked)", True, "403 'Avatar bloqueado'")
    except Exception as e:
        record("PUT /avatar shark (locked)", False, str(e))

    try:
        r = requests.put(f"{API}/users/me/avatar", json={"avatar_id": "drop"},
                         headers=auth_headers(a["token"]), timeout=10)
        assert r.status_code == 200, f"expected 200 got {r.status_code}: {r.text[:200]}"
        body = r.json()
        assert body.get("ok") is True, f"bad body: {body}"
        record("PUT /avatar drop", True, "200 ok")
    except Exception as e:
        record("PUT /avatar drop", False, str(e))

    try:
        r = requests.get(f"{API}/avatars", headers=auth_headers(a["token"]), timeout=10)
        body = r.json()
        sel = [av for av in body["avatars"] if av["selected"]]
        assert len(sel) == 1 and sel[0]["id"] == "drop", \
            f"selected not reflecting drop: {[(s['id'], s['selected']) for s in body['avatars']]}"
        record("GET /avatars reflects selected:drop", True)
    except Exception as e:
        record("GET /avatars reflects selected:drop", False, str(e))

    # ---------- 4. Weather endpoint ----------
    try:
        r = requests.get(f"{API}/weather", params={"lat": -23.55, "lon": -46.63},
                         headers=auth_headers(a["token"]), timeout=20)
        assert r.status_code == 200, f"status={r.status_code} body={r.text[:200]}"
        body = r.json()
        assert body.get("available") is True, f"available!=True: {body}"
        for k in ("city", "temp", "feels_like", "humidity", "icon_code", "description",
                  "base_goal_ml", "adjusted_goal_ml", "goal_factor", "is_hot", "is_very_hot"):
            assert k in body, f"missing key {k}: {body}"
        gf = body["goal_factor"]
        assert gf in (1.0, 1.05, 1.10, 1.15, 1.20), f"unexpected goal_factor: {gf}"
        expected_adj = round(body["base_goal_ml"] * gf)
        assert abs(body["adjusted_goal_ml"] - expected_adj) <= 1, \
            f"adjusted_goal_ml mismatch: {body['adjusted_goal_ml']} vs {expected_adj}"
        record("GET /weather lat/lon", True,
               f"city={body['city']} temp={body['temp']} factor={gf} base={body['base_goal_ml']} adj={body['adjusted_goal_ml']}")
    except Exception as e:
        record("GET /weather lat/lon", False, str(e))

    try:
        r = requests.get(f"{API}/weather", headers=auth_headers(a["token"]), timeout=20)
        assert r.status_code == 200, f"status={r.status_code} body={r.text[:200]}"
        body = r.json()
        assert body.get("available") is True, f"available!=True: {body}"
        record("GET /weather (cached)", True, f"city={body.get('city')}")
    except Exception as e:
        record("GET /weather (cached)", False, str(e))

    # ---------- 5. Group challenges ----------
    a_goal = a["user"].get("daily_goal_ml")
    b_goal = b["user"].get("daily_goal_ml")

    group_id = None
    invite_code = None
    try:
        r = requests.post(f"{API}/groups/create",
                          json={"name": "Test Squad", "duration_days": 7,
                                "member_ids": [b["user"]["id"]]},
                          headers=auth_headers(a["token"]), timeout=15)
        assert r.status_code == 200, f"status={r.status_code} body={r.text[:200]}"
        body = r.json()
        group_id = body.get("id")
        invite_code = body.get("invite_code")
        assert group_id, "missing id"
        assert invite_code and invite_code.startswith("HYDRO"), f"bad invite_code: {invite_code}"
        expected_goal = (a_goal + b_goal) * 7
        assert body["goal_total_ml"] == expected_goal, \
            f"goal_total_ml mismatch: {body['goal_total_ml']} vs expected {expected_goal} (a={a_goal} b={b_goal})"
        assert body["status"] == "active"
        assert body["percent"] == 0
        member_ids = {m["user_id"] for m in body["members"]}
        assert {a["user"]["id"], b["user"]["id"]} <= member_ids, \
            f"members missing A or B: {member_ids}"
        record("POST /groups/create", True,
               f"id={group_id[:8]} code={invite_code} goal={expected_goal}")
    except Exception as e:
        record("POST /groups/create", False, str(e))

    if invite_code:
        try:
            r = requests.post(f"{API}/groups/join", json={"invite_code": invite_code},
                              headers=auth_headers(c["token"]), timeout=15)
            assert r.status_code == 200, f"status={r.status_code} body={r.text[:200]}"
            body = r.json()
            assert len(body["members"]) == 3, f"expected 3 members, got {len(body['members'])}"
            record("POST /groups/join (C)", True, "members=3")
        except Exception as e:
            record("POST /groups/join (C)", False, str(e))

    try:
        r = requests.post(f"{API}/groups/join", json={"invite_code": "INVALID9"},
                          headers=auth_headers(d["token"]), timeout=10)
        assert r.status_code == 404, f"expected 404 got {r.status_code}: {r.text[:200]}"
        record("POST /groups/join INVALID9", True, "404")
    except Exception as e:
        record("POST /groups/join INVALID9", False, str(e))

    if group_id:
        for label, u in (("A", a), ("B", b), ("C", c)):
            try:
                r = requests.get(f"{API}/groups/mine", headers=auth_headers(u["token"]), timeout=10)
                assert r.status_code == 200, f"status={r.status_code}"
                body = r.json()
                ids = [g["id"] for g in body["groups"]]
                assert group_id in ids, f"group {group_id} not in {label}'s list: {ids}"
                record(f"GET /groups/mine ({label})", True, "sees group")
            except Exception as e:
                record(f"GET /groups/mine ({label})", False, str(e))

    if group_id:
        try:
            r = requests.get(f"{API}/groups/{group_id}", headers=auth_headers(d["token"]), timeout=10)
            assert r.status_code == 403, f"expected 403 got {r.status_code}: {r.text[:200]}"
            body = r.json()
            assert body.get("detail") == "Você não faz parte deste grupo", f"bad detail: {body}"
            record("GET /groups/{id} non-member D", True, "403")
        except Exception as e:
            record("GET /groups/{id} non-member D", False, str(e))

    if group_id:
        try:
            r = requests.post(f"{API}/water/log", json={"amount_ml": 1500},
                              headers=auth_headers(a["token"]), timeout=15)
            assert r.status_code == 200, f"status={r.status_code} body={r.text[:200]}"
            record("POST /water/log A 1500ml", True, "200")
        except Exception as e:
            record("POST /water/log A 1500ml", False, str(e))

        try:
            r = requests.get(f"{API}/groups/{group_id}", headers=auth_headers(a["token"]), timeout=10)
            assert r.status_code == 200, f"status={r.status_code}"
            body = r.json()
            assert body["current_total_ml"] >= 1500, f"current_total_ml={body['current_total_ml']} < 1500"
            mine = next((m for m in body["members"] if m["user_id"] == a["user"]["id"]), None)
            assert mine and mine["total_ml_contributed"] >= 1500, f"A contribution wrong: {mine}"
            record("GET /groups/{id} after log A", True,
                   f"total={body['current_total_ml']} A_contrib={mine['total_ml_contributed']}")
        except Exception as e:
            record("GET /groups/{id} after log A", False, str(e))

        try:
            r = requests.get(f"{API}/groups/{group_id}/feed", headers=auth_headers(a["token"]), timeout=10)
            assert r.status_code == 200, f"status={r.status_code}"
            body = r.json()
            events = body.get("events") or []
            assert len(events) >= 1, f"feed empty: {events}"
            record("GET /groups/{id}/feed", True, f"{len(events)} events")
        except Exception as e:
            record("GET /groups/{id}/feed", False, str(e))

        try:
            r = requests.delete(f"{API}/groups/{group_id}/leave",
                                headers=auth_headers(c["token"]), timeout=10)
            assert r.status_code == 200, f"status={r.status_code} body={r.text[:200]}"
            body = r.json()
            assert body.get("ok") is True and body.get("left") is True, f"bad body: {body}"
            record("DELETE /groups/{id}/leave (C)", True, "left=True")
        except Exception as e:
            record("DELETE /groups/{id}/leave (C)", False, str(e))

        try:
            r = requests.get(f"{API}/groups/{group_id}", headers=auth_headers(c["token"]), timeout=10)
            assert r.status_code == 403, f"expected 403 got {r.status_code}"
            record("GET /groups/{id} after C left -> 403", True)
        except Exception as e:
            record("GET /groups/{id} after C left -> 403", False, str(e))

        try:
            r = requests.delete(f"{API}/groups/{group_id}/leave",
                                headers=auth_headers(a["token"]), timeout=10)
            assert r.status_code == 200, f"status={r.status_code}"
            body = r.json()
            assert body.get("ok") is True and body.get("cancelled") is True, f"bad body: {body}"
            record("DELETE /groups/{id}/leave (A creator)", True, "cancelled=True")
        except Exception as e:
            record("DELETE /groups/{id}/leave (A creator)", False, str(e))

        try:
            r = requests.get(f"{API}/groups/{group_id}", headers=auth_headers(b["token"]), timeout=10)
            assert r.status_code == 200, f"expected 200 got {r.status_code}: {r.text[:200]}"
            body = r.json()
            assert body.get("status") == "cancelled", \
                f"expected status=cancelled got {body.get('status')}"
            record("GET /groups/{id} (B) after cancel", True, "status=cancelled")
        except Exception as e:
            record("GET /groups/{id} (B) after cancel", False, str(e))

    # ---------- 6. Regression smoke ----------
    try:
        r = requests.post(f"{API}/water/log", json={"amount_ml": 250},
                          headers=auth_headers(b["token"]), timeout=15)
        assert r.status_code == 200, f"status={r.status_code} body={r.text[:200]}"
        record("POST /water/log B 250ml (smoke)", True)
    except Exception as e:
        record("POST /water/log B 250ml (smoke)", False, str(e))

    try:
        r = requests.get(f"{API}/water/today", headers=auth_headers(b["token"]), timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body["total_ml"] >= 250, f"B's total_ml={body['total_ml']} < 250"
        record("GET /water/today reflects new B total", True, f"total_ml={body['total_ml']}")
    except Exception as e:
        record("GET /water/today reflects new B total", False, str(e))

    print(f"\n=== SUMMARY: {sum(1 for r in results if r['passed'])}/{len(results)} passed ===")
    if failures:
        print("\nFailures:")
        for f in failures:
            print(f"  {f}")
        return 1
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        traceback.print_exc()
        sys.exit(2)
