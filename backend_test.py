"""
Phase 4 E2E Backend Tests for HydroQuest.
Tests the new endpoints introduced in Phase 4 only.
"""
import os
import sys
import json
import time
import uuid
import requests
from datetime import datetime, timezone

BASE_URL = "https://hydro-foundation.preview.emergentagent.com/api"

# colors
G = "\033[92m"
R = "\033[91m"
Y = "\033[93m"
B = "\033[94m"
N = "\033[0m"

results = []


def log(ok, name, detail=""):
    tag = f"{G}PASS{N}" if ok else f"{R}FAIL{N}"
    print(f"[{tag}] {name}{(' — ' + detail) if detail else ''}")
    results.append((ok, name, detail))


def request(method, path, token=None, **kw):
    headers = kw.pop("headers", {})
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return requests.request(method, BASE_URL + path, headers=headers, timeout=30, **kw)


def register_fresh_user(prefix="qa"):
    email = f"{prefix}_{uuid.uuid4().hex[:10]}@hydroquest.app"
    pw = "Hydro1234!"
    r = request("POST", "/auth/register", json={"email": email, "password": pw, "name": "Maria QA"})
    if r.status_code != 200:
        raise RuntimeError(f"register failed: {r.status_code} {r.text}")
    data = r.json()
    return email, pw, data["token"], data["user"]


def onboard(token, tz=-180):
    r = request("POST", "/users/onboarding", token=token, json={
        "weight_kg": 70, "activity_level": "moderate",
        "wake_time": "07:00", "sleep_time": "23:00",
        "tz_offset_minutes": tz,
    })
    return r


def seed_logs(token, amounts=(250, 300, 400)):
    ids = []
    for a in amounts:
        r = request("POST", "/water/log", token=token, json={"amount_ml": a})
        if r.status_code == 200:
            ids.append(r.json()["log"]["id"])
        else:
            raise RuntimeError(f"seed log failed: {r.status_code} {r.text}")
    return ids


# ==============================================================
# Setup
# ==============================================================
print(f"\n{B}=== Phase 4 E2E Setup ==={N}")
email, pw, token, user = register_fresh_user()
print(f"  Registered: {email}  uid={user['id']}")
r = onboard(token, tz=-180)
log(r.status_code == 200, "Onboarding (tz=-180)", f"status={r.status_code}")

# Seed logs
log_ids = seed_logs(token, (250, 300, 400))
log(len(log_ids) == 3, "Seed water logs", f"got {len(log_ids)} ids")

# Other user, used for ownership checks
email2, pw2, token2, user2 = register_fresh_user(prefix="qb")
onboard(token2, tz=-180)
other_log_ids = seed_logs(token2, (200,))
print(f"  Other user: {email2}  uid={user2['id']}")


# ==============================================================
# 1. Water log mutations
# ==============================================================
print(f"\n{B}=== 1. Water log mutations ==={N}")

# PUT edit
r = request("PUT", f"/water/log/{log_ids[0]}", token=token, json={"amount_ml": 500})
log(r.status_code == 200 and r.json().get("ok") is True,
    "PUT /water/log/{id} edit own", f"status={r.status_code} body={r.text[:120]}")

# verify total reflects the edit (500 + 300 + 400 = 1200)
r = request("GET", "/water/today", token=token)
total_today = r.json().get("total_ml") if r.status_code == 200 else None
log(r.status_code == 200 and total_today == 1200,
    "GET /water/today reflects edit (1200ml)", f"got total={total_today}")

# DELETE own
r = request("DELETE", f"/water/log/{log_ids[1]}", token=token)
log(r.status_code == 200 and r.json().get("ok") is True,
    "DELETE /water/log/{id} own", f"status={r.status_code}")

# DELETE same id again -> 404
r = request("DELETE", f"/water/log/{log_ids[1]}", token=token)
log(r.status_code == 404 and r.json().get("detail") == "Registro não encontrado",
    "DELETE same id again returns 404", f"status={r.status_code} body={r.text[:120]}")

# Edit other user's log -> 404
r = request("PUT", f"/water/log/{other_log_ids[0]}", token=token, json={"amount_ml": 999})
log(r.status_code == 404, "PUT other user's log returns 404", f"status={r.status_code} body={r.text[:120]}")

# Delete other user's log -> 404
r = request("DELETE", f"/water/log/{other_log_ids[0]}", token=token)
log(r.status_code == 404, "DELETE other user's log returns 404", f"status={r.status_code} body={r.text[:120]}")


# ==============================================================
# 2. History endpoints
# ==============================================================
print(f"\n{B}=== 2. History endpoints ==={N}")

# Week current
r = request("GET", "/history/week?week_offset=0", token=token)
ok = r.status_code == 200
body = r.json() if ok else {}
required = ["week_start", "days", "total_ml", "average_ml", "goal_hits", "best_day", "pct_change_vs_prev"]
missing = [k for k in required if k not in body]
days_ok = isinstance(body.get("days"), list) and len(body.get("days", [])) == 7
day_keys_ok = all(set(d.keys()) >= {"date", "total_ml", "goal_ml", "percent"} for d in body.get("days", []))
log(ok and not missing and days_ok and day_keys_ok,
    "GET /history/week?week_offset=0",
    f"status={r.status_code} missing={missing} days_len={len(body.get('days',[]))}")

# Week previous - totals 0
r = request("GET", "/history/week?week_offset=1", token=token)
ok = r.status_code == 200 and r.json().get("total_ml") == 0
log(ok, "GET /history/week?week_offset=1 totals=0", f"status={r.status_code} total={r.json().get('total_ml') if r.status_code==200 else 'n/a'}")

# Month
r = request("GET", "/history/month?year=2026&month=5", token=token)
ok = r.status_code == 200
body = r.json() if ok else {}
days_ok = isinstance(body.get("days"), list) and len(body.get("days", [])) == 31  # May = 31
status_ok = all(d.get("status") in {"none", "low", "partial", "full"} for d in body.get("days", []))
keys_ok = all(set(d.keys()) >= {"date", "total_ml", "status"} for d in body.get("days", []))
top_keys_ok = all(k in body for k in ("goal_hits", "total_ml", "goal_ml"))
log(ok and days_ok and status_ok and keys_ok and top_keys_ok,
    "GET /history/month 2026-5 (31 days)",
    f"status={r.status_code} days_len={len(body.get('days',[]))} top_keys_ok={top_keys_ok}")

# Month invalid
r = request("GET", "/history/month?year=2026&month=13", token=token)
log(r.status_code == 400, "GET /history/month month=13 -> 400", f"status={r.status_code}")

# Year
r = request("GET", "/history/year?year=2026", token=token)
ok = r.status_code == 200
body = r.json() if ok else {}
cells_ok = isinstance(body.get("cells"), list) and len(body.get("cells", [])) in (365, 366)
intensity_ok = all(c.get("intensity") in (0, 1, 2, 3, 4) for c in body.get("cells", []))
top_keys_ok = all(k in body for k in ("total_ml", "goal_hits", "best_month", "best_month_ml"))
best_month_format_ok = isinstance(body.get("best_month"), str)  # may be empty string when no data
log(ok and cells_ok and intensity_ok and top_keys_ok,
    "GET /history/year 2026 (cells len 365/366, intensity 0..4)",
    f"status={r.status_code} cells_len={len(body.get('cells',[]))} top={top_keys_ok}")

# Day today
today_iso = datetime.now(timezone.utc).date().isoformat()
r = request("GET", f"/history/day?date={today_iso}", token=token)
ok = r.status_code == 200
body = r.json() if ok else {}
keys_ok = set(body.keys()) >= {"date", "total_ml", "goal_ml", "logs"}
logs_count_ok = isinstance(body.get("logs"), list) and len(body.get("logs", [])) == 2  # we deleted 1 of 3
log(ok and keys_ok and logs_count_ok,
    "GET /history/day?date=today",
    f"status={r.status_code} logs={len(body.get('logs',[]))}")

# Day invalid
r = request("GET", "/history/day?date=banana", token=token)
log(r.status_code == 400, "GET /history/day?date=banana -> 400", f"status={r.status_code}")


# ==============================================================
# 3. Wrapped weekly
# ==============================================================
print(f"\n{B}=== 3. Wrapped weekly ==={N}")
r = request("GET", "/wrapped/weekly", token=token)
ok = r.status_code == 200
body = r.json() if ok else {}
required = ["week_start", "total_ml", "pct_change_vs_prev", "top3_days",
            "missions_completed", "achievements_unlocked", "league_position",
            "current_streak", "level", "level_info", "name"]
missing = [k for k in required if k not in body]
log(ok and not missing,
    "GET /wrapped/weekly returns all keys",
    f"status={r.status_code} missing={missing}")


# ==============================================================
# 4. User export (CSV) and delete account
# ==============================================================
print(f"\n{B}=== 4. Users me export & delete ==={N}")
r = request("GET", "/users/me/export", token=token)
ct = r.headers.get("content-type", "")
header_ok = r.text.startswith("id,amount_ml,logged_at")
# remaining seeded logs after delete: log_ids[0] (edited) + log_ids[2]
contains_remaining = (log_ids[0] in r.text) and (log_ids[2] in r.text)
contains_deleted = log_ids[1] in r.text
log(r.status_code == 200 and "text/csv" in ct and header_ok and contains_remaining and not contains_deleted,
    "GET /users/me/export CSV",
    f"status={r.status_code} ct={ct} header_ok={header_ok} contains_remaining={contains_remaining} contains_deleted={contains_deleted}")

# Notif & avatar tests must run BEFORE delete, do them on user2 ... but spec says verify with /auth/me
# We'll do notif/avatar on user2 to keep things separate.

# DELETE account
r = request("DELETE", "/users/me", token=token)
log(r.status_code == 200 and r.json().get("ok") is True,
    "DELETE /users/me", f"status={r.status_code}")

# After delete, /auth/me should fail
r = request("GET", "/auth/me", token=token)
log(r.status_code in (401, 404),
    "GET /auth/me after delete returns 401/404", f"status={r.status_code} body={r.text[:120]}")

# Re-register with same email
r = request("POST", "/auth/register", json={"email": email, "password": pw, "name": "Maria QA"})
log(r.status_code == 200, "Re-register with same email after delete", f"status={r.status_code} body={r.text[:120]}")


# ==============================================================
# 5. Notification settings (use user2)
# ==============================================================
print(f"\n{B}=== 5. Notification settings ==={N}")
r = request("PUT", "/users/me/notif", token=token2, json={
    "notif_water": True,
    "notif_frequency_min": 90,
    "notif_tone": "funny",
    "quiet_start": "22:00",
    "quiet_end": "07:00",
    "notif_social": True,
    "notif_gamification": True,
})
log(r.status_code == 200 and r.json().get("ok") is True,
    "PUT /users/me/notif valid", f"status={r.status_code} body={r.text[:120]}")

# /auth/me should not error
r = request("GET", "/auth/me", token=token2)
log(r.status_code == 200, "GET /auth/me after notif update", f"status={r.status_code}")

# Re-run with different valid values
r = request("PUT", "/users/me/notif", token=token2, json={
    "notif_water": False, "notif_frequency_min": 240, "notif_tone": "motivational"
})
log(r.status_code == 200, "PUT /users/me/notif different values", f"status={r.status_code}")

# Invalid tone
r = request("PUT", "/users/me/notif", token=token2, json={"notif_tone": "banana"})
log(r.status_code == 422, "PUT /users/me/notif invalid tone -> 422", f"status={r.status_code}")

# Invalid frequencies
r = request("PUT", "/users/me/notif", token=token2, json={"notif_frequency_min": 10})
log(r.status_code == 422, "PUT /users/me/notif freq=10 -> 422", f"status={r.status_code}")

r = request("PUT", "/users/me/notif", token=token2, json={"notif_frequency_min": 999})
log(r.status_code == 422, "PUT /users/me/notif freq=999 -> 422", f"status={r.status_code}")


# ==============================================================
# 6. Avatar update
# ==============================================================
print(f"\n{B}=== 6. Avatar update ==={N}")
r = request("PUT", "/users/me/avatar", token=token2, json={"avatar_id": "wave"})
log(r.status_code == 200 and r.json().get("ok") is True,
    "PUT /users/me/avatar avatar_id=wave", f"status={r.status_code}")

# Verify via /auth/me
r = request("GET", "/auth/me", token=token2)
ok = r.status_code == 200 and r.json().get("avatar_id") == "wave"
log(ok, "/auth/me returns avatar_id=wave", f"status={r.status_code} avatar={r.json().get('avatar_id') if r.status_code==200 else 'n/a'}")

# Avatar b64
r = request("PUT", "/users/me/avatar", token=token2, json={"avatar_b64": "data:image/png;base64,iVBORw0KGgo="})
log(r.status_code == 200 and r.json().get("ok") is True,
    "PUT /users/me/avatar avatar_b64", f"status={r.status_code}")


# ==============================================================
# 7. Onboarding tz_offset_minutes persistence
# ==============================================================
print(f"\n{B}=== 7. Onboarding tz_offset_minutes ==={N}")
r = onboard(token2, tz=-300)
log(r.status_code == 200, "POST /users/onboarding tz=-300", f"status={r.status_code} body={r.text[:200]}")


# ==============================================================
# Summary
# ==============================================================
print(f"\n{B}=== SUMMARY ==={N}")
passed = sum(1 for ok, *_ in results if ok)
failed = sum(1 for ok, *_ in results if not ok)
print(f"  {G}PASSED:{N} {passed}")
print(f"  {R}FAILED:{N} {failed}")
if failed:
    print(f"\n{R}Failures:{N}")
    for ok, name, detail in results:
        if not ok:
            print(f"  - {name}  ::  {detail}")
sys.exit(0 if failed == 0 else 1)
