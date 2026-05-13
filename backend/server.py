from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import uuid
import logging
import random
import bcrypt
import jwt
from datetime import datetime, timedelta, timezone
from typing import Optional, List

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, WebSocket, WebSocketDisconnect, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
import asyncio
import httpx

# ---------- Config ----------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_DAYS = 30

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="HydroQuest API")
api = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("hydroquest")


# ---------- Helpers ----------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_DAYS),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


# Level thresholds
LEVEL_THRESHOLDS = [0, 150, 350, 600, 900, 1300, 1800, 2500, 3400, 4500]


def xp_for_level(level: int) -> int:
    if level <= 1:
        return 0
    if level <= 10:
        return LEVEL_THRESHOLDS[level - 1]
    return LEVEL_THRESHOLDS[9] + (level - 10) * 1500


def level_from_xp(xp: int) -> int:
    lvl = 1
    while xp >= xp_for_level(lvl + 1):
        lvl += 1
        if lvl > 100:
            break
    return lvl


LEVEL_NAMES = [
    (1, 2, "Semente", "🌱"),
    (3, 4, "Broto", "🌿"),
    (5, 6, "Riacho", "💧"),
    (7, 9, "Surfista", "🌊"),
    (10, 12, "Cristal", "💎"),
    (13, 16, "Maré Alta", "⚡"),
    (17, 20, "Tempestade", "⛈️"),
    (21, 999, "Oceano", "👑"),
]


def level_name(level: int):
    for lo, hi, name, icon in LEVEL_NAMES:
        if lo <= level <= hi:
            return {"name": name, "icon": icon}
    return {"name": "Semente", "icon": "🌱"}


def calc_daily_goal(weight_kg: float, activity: str) -> int:
    factor = {"sedentary": 1.0, "moderate": 1.1, "active": 1.2, "athlete": 1.35}.get(activity, 1.1)
    return int(round(weight_kg * 35 * factor))


# ---------- Phase 2: Catalogs ----------
ACHIEVEMENTS = [
    {"id": "first_drop", "title": "Primeira Gota", "description": "Registre seu primeiro copo de água", "xp_reward": 20, "icon": "💧", "rarity": "common"},
    {"id": "morning_bird", "title": "Madrugador", "description": "Registre água antes das 7h por 5 dias", "xp_reward": 100, "icon": "🌅", "rarity": "rare"},
    {"id": "streak_7", "title": "Semana Perfeita", "description": "7 dias seguidos batendo a meta", "xp_reward": 200, "icon": "🔥", "rarity": "rare"},
    {"id": "streak_30", "title": "Inabalável", "description": "30 dias seguidos batendo a meta", "xp_reward": 1000, "icon": "💪", "rarity": "epic"},
    {"id": "streak_100", "title": "Lendário", "description": "100 dias de streak", "xp_reward": 5000, "icon": "👑", "rarity": "legendary"},
    {"id": "level_10", "title": "Veterano", "description": "Chegue ao nível 10", "xp_reward": 500, "icon": "🏅", "rarity": "rare"},
    {"id": "level_20", "title": "Mestre da Água", "description": "Chegue ao nível 20", "xp_reward": 1500, "icon": "🌊", "rarity": "epic"},
    {"id": "total_100l", "title": "Cem Litros", "description": "Beba 100L no total", "xp_reward": 300, "icon": "🎯", "rarity": "rare"},
    {"id": "total_1000l", "title": "Oceano Pessoal", "description": "Beba 1.000L no total", "xp_reward": 2000, "icon": "🌊", "rarity": "epic"},
    {"id": "flash", "title": "Flash Hidratado", "description": "Beba 500ml em menos de 1 hora", "xp_reward": 150, "icon": "⚡", "rarity": "rare"},
    {"id": "king_rank", "title": "Rei do Ranking", "description": "Fique #1 entre amigos por 7 dias", "xp_reward": 500, "icon": "👑", "rarity": "epic"},
    {"id": "invite_1", "title": "Recrutador", "description": "Convide 1 amigo que se cadastre", "xp_reward": 100, "icon": "🤝", "rarity": "common"},
    {"id": "invite_5", "title": "Influencer Hidratado", "description": "Convide 5 amigos", "xp_reward": 500, "icon": "📣", "rarity": "rare"},
    {"id": "missions_30", "title": "Missão Cumprida", "description": "Complete 30 missões diárias", "xp_reward": 400, "icon": "✅", "rarity": "rare"},
    {"id": "league_legend", "title": "Liga Lendária", "description": "Chegue à liga Lendária", "xp_reward": 1000, "icon": "🏆", "rarity": "epic"},
]

MISSIONS = [
    # Daily
    {"id": "morning_glass", "title": "Copo Matinal", "description": "Registre água antes das 9h", "type": "daily", "xp_reward": 30, "condition_type": "before_hour", "condition_value": 9},
    {"id": "night_glass", "title": "Hidratação Noturna", "description": "Registre água antes de dormir", "type": "daily", "xp_reward": 20, "condition_type": "before_sleep", "condition_value": None},
    {"id": "daily_goal", "title": "Meta Batida", "description": "Complete 100% da meta do dia", "type": "daily", "xp_reward": 50, "condition_type": "goal_100", "condition_value": None},
    {"id": "consistency", "title": "Constante", "description": "Registre em pelo menos 6 horários diferentes", "type": "daily", "xp_reward": 40, "condition_type": "unique_hours", "condition_value": 6},
    {"id": "turbo", "title": "Modo Turbo", "description": "Beba 500ml em menos de 1 hora", "type": "daily", "xp_reward": 60, "condition_type": "speed_500ml", "condition_value": 60},
    {"id": "super_goal", "title": "Além do Limite", "description": "Beba 150% da meta", "type": "daily", "xp_reward": 80, "condition_type": "goal_150", "condition_value": None},
    # Weekly
    {"id": "week_streak", "title": "Imparável", "description": "Bata a meta 7 dias seguidos", "type": "weekly", "xp_reward": 300, "condition_type": "streak", "condition_value": 7},
    {"id": "week_5goals", "title": "Semana Produtiva", "description": "Bata a meta pelo menos 5x na semana", "type": "weekly", "xp_reward": 200, "condition_type": "goals_week", "condition_value": 5},
    # Special
    {"id": "special_first", "title": "Primeira Gota", "description": "Faça seu primeiro registro", "type": "special", "xp_reward": 20, "condition_type": "first_log", "condition_value": None},
    {"id": "special_invite", "title": "Recruta", "description": "Convide um amigo", "type": "special", "xp_reward": 150, "condition_type": "invite", "condition_value": 1},
]

ACH_BY_ID = {a["id"]: a for a in ACHIEVEMENTS}
MIS_BY_ID = {m["id"]: m for m in MISSIONS}

LEAGUES = ["bronze", "prata", "ouro", "platina", "diamante", "lendaria"]
LEAGUE_ICONS = {"bronze": "🥉", "prata": "🥈", "ouro": "🥇", "platina": "💠", "diamante": "💎", "lendaria": "🏆"}
BOT_NAMES = ["Aqua", "Hydro", "Splash", "River", "Ocean", "Wave", "Marina", "Tide", "Stream", "Brook", "Lagoa", "Maré"]


def week_start_iso(now: Optional[datetime] = None) -> str:
    """Returns Monday of the current week as YYYY-MM-DD."""
    now = now or datetime.now(timezone.utc)
    monday = (now - timedelta(days=now.weekday())).date()
    return monday.isoformat()


# ---------- Models ----------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=100)
    name: str = Field(min_length=1, max_length=80)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: str
    email: EmailStr
    name: str
    username: str
    weight_kg: Optional[float] = None
    activity_level: str = "moderate"
    daily_goal_ml: int = 2000
    wake_time: str = "07:00"
    sleep_time: str = "23:00"
    level: int = 1
    xp_total: int = 0
    current_streak: int = 0
    longest_streak: int = 0
    streak_protectors: int = 0
    avatar_id: str = "drop"
    theme: str = "dark"
    city: Optional[str] = None
    onboarded: bool = False
    color_theme: str = "green"
    lat: Optional[float] = None
    lon: Optional[float] = None
    weather_adjusted_goal_ml: Optional[int] = None
    weather_adjusted_date: Optional[str] = None
    weather_temp: Optional[float] = None
    tz_offset_minutes: int = -180
    created_at: datetime


class AuthOut(BaseModel):
    token: str
    user: UserOut


class OnboardingIn(BaseModel):
    weight_kg: float = Field(gt=20, lt=300)
    activity_level: str = Field(pattern="^(sedentary|moderate|active|athlete)$")
    wake_time: str = "07:00"
    sleep_time: str = "23:00"
    city: Optional[str] = None
    tz_offset_minutes: Optional[int] = Field(default=None, ge=-720, le=840)


class UserUpdateIn(BaseModel):
    name: Optional[str] = None
    weight_kg: Optional[float] = None
    activity_level: Optional[str] = Field(default=None, pattern="^(sedentary|moderate|active|athlete)$")
    wake_time: Optional[str] = None
    sleep_time: Optional[str] = None
    city: Optional[str] = None
    theme: Optional[str] = Field(default=None, pattern="^(dark|light)$")
    avatar_id: Optional[str] = None
    daily_goal_ml: Optional[int] = None
    tz_offset_minutes: Optional[int] = Field(default=None, ge=-720, le=840)


class WaterLogIn(BaseModel):
    amount_ml: int = Field(gt=0, le=5000)


def serialize_user(doc: dict) -> dict:
    return {
        "id": doc["id"],
        "email": doc["email"],
        "name": doc["name"],
        "username": doc["username"],
        "weight_kg": doc.get("weight_kg"),
        "activity_level": doc.get("activity_level", "moderate"),
        "daily_goal_ml": doc.get("daily_goal_ml", 2000),
        "wake_time": doc.get("wake_time", "07:00"),
        "sleep_time": doc.get("sleep_time", "23:00"),
        "level": doc.get("level", 1),
        "xp_total": doc.get("xp_total", 0),
        "current_streak": doc.get("current_streak", 0),
        "longest_streak": doc.get("longest_streak", 0),
        "streak_protectors": doc.get("streak_protectors", 0),
        "avatar_id": doc.get("avatar_id", "drop"),
        "theme": doc.get("theme", "dark"),
        "city": doc.get("city"),
        "onboarded": doc.get("onboarded", False),
        "color_theme": doc.get("color_theme", "green"),
        "lat": doc.get("lat"),
        "lon": doc.get("lon"),
        "weather_adjusted_goal_ml": doc.get("weather_adjusted_goal_ml"),
        "weather_adjusted_date": doc.get("weather_adjusted_date"),
        "weather_temp": doc.get("weather_temp"),
        "tz_offset_minutes": doc.get("tz_offset_minutes", -180),
        "created_at": doc.get("created_at", datetime.now(timezone.utc)),
    }


# ---------- Auth Dependency ----------
async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> dict:
    token = None
    if credentials and credentials.scheme.lower() == "bearer":
        token = credentials.credentials
    if not token:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Não autenticado")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Usuário não encontrado")
    return user


# ---------- Streak / Progress ----------
async def recompute_today_progress(user: dict):
    today = datetime.now(timezone.utc).date()
    start = datetime.combine(today, datetime.min.time(), tzinfo=timezone.utc)
    end = start + timedelta(days=1)
    cursor = db.water_logs.find(
        {"user_id": user["id"], "logged_at": {"$gte": start, "$lt": end}}, {"_id": 0}
    )
    logs = await cursor.to_list(length=1000)
    total = sum(l["amount_ml"] for l in logs)
    return total, logs


async def update_streak(user: dict, hit_goal_today_now: bool):
    today = datetime.now(timezone.utc).date().isoformat()
    if user.get("last_goal_date") == today:
        return user
    if not hit_goal_today_now:
        return user
    yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
    last = user.get("last_goal_date")
    new_streak = user.get("current_streak", 0) + 1 if last == yesterday else 1
    longest = max(user.get("longest_streak", 0), new_streak)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"current_streak": new_streak, "longest_streak": longest, "last_goal_date": today}},
    )
    user["current_streak"] = new_streak
    user["longest_streak"] = longest
    user["last_goal_date"] = today
    return user


# ---------- Phase 2: Mission Evaluation ----------
async def get_today_logs(user_id: str):
    today = datetime.now(timezone.utc).date()
    start = datetime.combine(today, datetime.min.time(), tzinfo=timezone.utc)
    end = start + timedelta(days=1)
    return await db.water_logs.find(
        {"user_id": user_id, "logged_at": {"$gte": start, "$lt": end}}, {"_id": 0}
    ).to_list(length=2000)


async def get_week_goal_hits(user_id: str, goal_ml: int):
    """Counts days this week (Mon-Sun in UTC) when total >= goal_ml."""
    today = datetime.now(timezone.utc).date()
    monday = today - timedelta(days=today.weekday())
    start = datetime.combine(monday, datetime.min.time(), tzinfo=timezone.utc)
    end = start + timedelta(days=7)
    logs = await db.water_logs.find(
        {"user_id": user_id, "logged_at": {"$gte": start, "$lt": end}}, {"_id": 0}
    ).to_list(length=10000)
    by_day = {}
    for l in logs:
        d = l["logged_at"].date().isoformat()
        by_day[d] = by_day.get(d, 0) + l["amount_ml"]
    return sum(1 for v in by_day.values() if v >= goal_ml)


def hit_speed_500ml(logs):
    """True if any 60-min sliding window contains >=500ml."""
    times = sorted([(l["logged_at"], l["amount_ml"]) for l in logs])
    for i, (t1, _) in enumerate(times):
        total = 0
        for t2, ml in times[i:]:
            if (t2 - t1).total_seconds() <= 3600:
                total += ml
            else:
                break
        if total >= 500:
            return True
    return False


def parse_hhmm(s: str) -> int:
    """'23:00' -> 23"""
    try:
        return int(s.split(":")[0])
    except Exception:
        return 23


async def compute_mission_progress(user: dict, mission: dict, today_logs=None, week_hits=None):
    """Returns (progress: float 0..1+, target: int, current: int)."""
    ctype = mission["condition_type"]
    cval = mission.get("condition_value")
    goal = user.get("daily_goal_ml", 2000)
    today_logs = today_logs if today_logs is not None else await get_today_logs(user["id"])
    total_today = sum(l["amount_ml"] for l in today_logs)

    if ctype == "before_hour":
        hit = any(l["logged_at"].hour < cval for l in today_logs)
        return (1.0 if hit else 0.0, 1, 1 if hit else 0)
    if ctype == "before_sleep":
        sleep_h = parse_hhmm(user.get("sleep_time", "23:00"))
        hit = any(l["logged_at"].hour < sleep_h for l in today_logs)
        return (1.0 if hit else 0.0, 1, 1 if hit else 0)
    if ctype == "goal_100":
        return (min(1.0, total_today / goal), goal, total_today)
    if ctype == "goal_150":
        target = int(goal * 1.5)
        return (min(1.0, total_today / target), target, total_today)
    if ctype == "unique_hours":
        hours = len({l["logged_at"].hour for l in today_logs})
        return (min(1.0, hours / cval), cval, hours)
    if ctype == "speed_500ml":
        hit = hit_speed_500ml(today_logs)
        return (1.0 if hit else 0.0, 1, 1 if hit else 0)
    if ctype == "streak":
        cs = user.get("current_streak", 0)
        return (min(1.0, cs / cval), cval, cs)
    if ctype == "goals_week":
        w = week_hits if week_hits is not None else await get_week_goal_hits(user["id"], goal)
        return (min(1.0, w / cval), cval, w)
    if ctype == "first_log":
        cnt = await db.water_logs.count_documents({"user_id": user["id"]})
        return (1.0 if cnt >= 1 else 0.0, 1, 1 if cnt >= 1 else 0)
    if ctype == "invite":
        return (0.0, cval or 1, 0)
    return (0.0, 1, 0)


async def ensure_daily_missions(user: dict):
    """Generates today's daily missions if not yet generated."""
    today_str = datetime.now(timezone.utc).date().isoformat()
    existing = await db.user_missions.find(
        {"user_id": user["id"], "mission_type": "daily", "assigned_date": today_str}, {"_id": 0}
    ).to_list(length=20)
    if existing:
        return existing

    daily = [m for m in MISSIONS if m["type"] == "daily"]
    must_include = ["daily_goal", "morning_glass"]
    chosen = [m for m in daily if m["id"] in must_include]
    rest = [m for m in daily if m["id"] not in must_include]
    extras = random.sample(rest, k=min(3, len(rest)))
    chosen.extend(extras)

    docs = []
    for m in chosen:
        docs.append({
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "mission_id": m["id"],
            "mission_type": "daily",
            "completed": False,
            "progress": 0,
            "assigned_date": today_str,
            "completed_at": None,
        })
    if docs:
        await db.user_missions.insert_many(docs)
    return docs


async def ensure_weekly_missions(user: dict):
    week = week_start_iso()
    existing = await db.user_missions.find(
        {"user_id": user["id"], "mission_type": "weekly", "week_start": week}, {"_id": 0}
    ).to_list(length=10)
    if existing:
        return existing
    weekly = [m for m in MISSIONS if m["type"] == "weekly"]
    docs = []
    for m in weekly:
        docs.append({
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "mission_id": m["id"],
            "mission_type": "weekly",
            "completed": False,
            "progress": 0,
            "assigned_date": datetime.now(timezone.utc).date().isoformat(),
            "week_start": week,
            "completed_at": None,
        })
    if docs:
        await db.user_missions.insert_many(docs)
    return docs


async def evaluate_user_missions(user: dict):
    """Evaluates all incomplete missions for the user. Returns list of newly completed missions and total xp gained."""
    await ensure_daily_missions(user)
    await ensure_weekly_missions(user)

    today_logs = await get_today_logs(user["id"])
    goal = user.get("daily_goal_ml", 2000)
    week_hits = await get_week_goal_hits(user["id"], goal)

    incomplete = await db.user_missions.find(
        {"user_id": user["id"], "completed": False}, {"_id": 0}
    ).to_list(length=200)

    newly = []
    xp_total = 0
    for um in incomplete:
        cat = MIS_BY_ID.get(um["mission_id"])
        if not cat:
            continue
        progress, target, current = await compute_mission_progress(user, cat, today_logs, week_hits)
        completed = progress >= 1.0
        await db.user_missions.update_one(
            {"id": um["id"]},
            {"$set": {
                "progress": current,
                "completed": completed,
                "completed_at": datetime.now(timezone.utc) if completed else None,
            }},
        )
        if completed:
            newly.append({**cat, "user_mission_id": um["id"]})
            xp_total += cat["xp_reward"]
    return newly, xp_total


# ---------- Phase 2: Achievement Evaluation ----------
async def evaluate_achievements(user: dict):
    """Returns list of newly unlocked achievements with their xp."""
    user_id = user["id"]
    already = await db.user_achievements.find({"user_id": user_id}, {"_id": 0}).to_list(length=200)
    already_ids = {a["achievement_id"] for a in already}

    # Stats
    log_count = await db.water_logs.count_documents({"user_id": user_id})
    total_ml_agg = await db.water_logs.aggregate([
        {"$match": {"user_id": user_id}},
        {"$group": {"_id": None, "sum": {"$sum": "$amount_ml"}}},
    ]).to_list(length=1)
    total_ml = total_ml_agg[0]["sum"] if total_ml_agg else 0

    # morning_bird: distinct dates with logs before 7h
    morning_logs = await db.water_logs.find(
        {"user_id": user_id}, {"_id": 0, "logged_at": 1}
    ).to_list(length=10000)
    morning_dates = {l["logged_at"].date().isoformat() for l in morning_logs if l["logged_at"].hour < 7}

    # flash: speed 500ml in any 60min window across all logs
    flash_hit = False
    if morning_logs:
        all_logs = await db.water_logs.find({"user_id": user_id}, {"_id": 0}).to_list(length=10000)
        flash_hit = hit_speed_500ml(all_logs)

    # missions completed count
    missions_done = await db.user_missions.count_documents(
        {"user_id": user_id, "completed": True, "mission_type": "daily"}
    )

    cs = user.get("current_streak", 0)
    lvl = user.get("level", 1)

    checks = {
        "first_drop": log_count >= 1,
        "morning_bird": len(morning_dates) >= 5,
        "streak_7": cs >= 7,
        "streak_30": cs >= 30,
        "streak_100": cs >= 100,
        "level_10": lvl >= 10,
        "level_20": lvl >= 20,
        "total_100l": total_ml >= 100_000,
        "total_1000l": total_ml >= 1_000_000,
        "flash": flash_hit,
        "missions_30": missions_done >= 30,
        # placeholders - not auto-triggered yet
        "king_rank": False,
        "invite_1": False,
        "invite_5": False,
        "league_legend": False,
    }

    newly = []
    xp_total = 0
    for ach_id, ok in checks.items():
        if ok and ach_id not in already_ids:
            ach = ACH_BY_ID[ach_id]
            await db.user_achievements.insert_one({
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "achievement_id": ach_id,
                "unlocked_at": datetime.now(timezone.utc),
                "seen": False,
            })
            newly.append(ach)
            xp_total += ach["xp_reward"]
    return newly, xp_total


# ---------- Phase 2: League ----------
def league_index(name: str) -> int:
    try:
        return LEAGUES.index(name)
    except ValueError:
        return 0


async def ensure_league_entry(user: dict):
    week = week_start_iso()
    entry = await db.league_members.find_one(
        {"user_id": user["id"], "week_start": week}, {"_id": 0}
    )
    if entry:
        return entry
    # Use last week's league or default to bronze
    last = await db.league_members.find({"user_id": user["id"]}).sort("week_start", -1).limit(1).to_list(1)
    league_name = last[0].get("league_name", "bronze") if last else "bronze"
    entry = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "league_name": league_name,
        "week_xp": 0,
        "week_start": week,
        "final_position": None,
    }
    await db.league_members.insert_one(entry)
    return entry


async def add_league_xp(user_id: str, amount: int):
    week = week_start_iso()
    await db.league_members.update_one(
        {"user_id": user_id, "week_start": week},
        {"$inc": {"week_xp": amount}},
        upsert=False,
    )


async def league_with_bots(user: dict):
    """Returns user entry + 7 deterministic bot members for the same league/week."""
    entry = await ensure_league_entry(user)
    seed_str = f"{entry['user_id']}:{entry['week_start']}"
    rng = random.Random(seed_str)
    league = entry["league_name"]
    base = {"bronze": 100, "prata": 250, "ouro": 500, "platina": 900, "diamante": 1500, "lendaria": 2500}.get(league, 100)
    members = [
        {
            "user_id": entry["user_id"],
            "name": user["name"],
            "username": user["username"],
            "week_xp": entry["week_xp"],
            "is_you": True,
        }
    ]
    for i in range(7):
        members.append({
            "user_id": f"bot_{seed_str}_{i}",
            "name": f"{rng.choice(BOT_NAMES)} {rng.choice(['Bot','Pro','Star','X','Master'])}",
            "username": f"bot{i}#{rng.randint(1000,9999):04d}",
            "week_xp": max(0, int(rng.gauss(base, base * 0.4))),
            "is_you": False,
        })
    members.sort(key=lambda m: m["week_xp"], reverse=True)
    for i, m in enumerate(members):
        m["position"] = i + 1
    return {
        "league_name": league,
        "icon": LEAGUE_ICONS.get(league, "🏅"),
        "week_start": entry["week_start"],
        "members": members,
    }


# ---------- Routes ----------
@api.get("/")
async def root():
    return {"message": "HydroQuest API", "version": "2.0"}


# ----- Auth -----
@api.post("/auth/register", response_model=AuthOut)
async def register(payload: RegisterIn):
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="E-mail já cadastrado")
    user_id = str(uuid.uuid4())
    base = "".join(c for c in payload.name.lower().replace(" ", "") if c.isalnum())[:16] or "user"
    suffix = uuid.uuid4().hex[:4]
    username = f"{base}#{suffix}"
    doc = {
        "id": user_id,
        "email": email,
        "password_hash": hash_password(payload.password),
        "name": payload.name.strip(),
        "username": username,
        "weight_kg": None,
        "activity_level": "moderate",
        "daily_goal_ml": 2000,
        "wake_time": "07:00",
        "sleep_time": "23:00",
        "level": 1,
        "xp_total": 0,
        "current_streak": 0,
        "longest_streak": 0,
        "streak_protectors": 0,
        "avatar_id": "drop",
        "theme": "dark",
        "city": None,
        "onboarded": False,
        "last_goal_date": None,
        "last_50_date": None,
        "last_100_date": None,
        "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(doc)
    token = create_token(user_id, email)
    return {"token": token, "user": serialize_user(doc)}


@api.post("/auth/login", response_model=AuthOut)
async def login(payload: LoginIn):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="E-mail ou senha inválidos")
    token = create_token(user["id"], email)
    return {"token": token, "user": serialize_user(user)}


@api.get("/auth/me", response_model=UserOut)
async def me(user: dict = Depends(get_current_user)):
    return serialize_user(user)


@api.post("/auth/logout")
async def logout():
    return {"ok": True}


# ----- Users -----
@api.put("/users/me", response_model=UserOut)
async def update_me(payload: UserUpdateIn, user: dict = Depends(get_current_user)):
    update = {k: v for k, v in payload.dict(exclude_unset=True).items() if v is not None}
    if not update:
        return serialize_user(user)
    if ("weight_kg" in update or "activity_level" in update) and "daily_goal_ml" not in update:
        weight = update.get("weight_kg", user.get("weight_kg") or 70)
        activity = update.get("activity_level", user.get("activity_level", "moderate"))
        update["daily_goal_ml"] = calc_daily_goal(weight, activity)
    await db.users.update_one({"id": user["id"]}, {"$set": update})
    user.update(update)
    return serialize_user(user)


@api.post("/users/onboarding", response_model=UserOut)
async def complete_onboarding(payload: OnboardingIn, user: dict = Depends(get_current_user)):
    goal = calc_daily_goal(payload.weight_kg, payload.activity_level)
    update = {
        "weight_kg": payload.weight_kg,
        "activity_level": payload.activity_level,
        "wake_time": payload.wake_time,
        "sleep_time": payload.sleep_time,
        "city": payload.city,
        "daily_goal_ml": goal,
        "onboarded": True,
    }
    if payload.tz_offset_minutes is not None:
        update["tz_offset_minutes"] = payload.tz_offset_minutes
    await db.users.update_one({"id": user["id"]}, {"$set": update})
    user.update(update)
    return serialize_user(user)


@api.get("/users/level-info")
async def level_info(user: dict = Depends(get_current_user)):
    lvl = user.get("level", 1)
    xp = user.get("xp_total", 0)
    current_threshold = xp_for_level(lvl)
    next_threshold = xp_for_level(lvl + 1)
    progress = (xp - current_threshold) / max(1, (next_threshold - current_threshold))
    info = level_name(lvl)
    return {
        "level": lvl,
        "name": info["name"],
        "icon": info["icon"],
        "xp_total": xp,
        "current_threshold": current_threshold,
        "next_threshold": next_threshold,
        "progress": round(progress, 4),
    }


# ----- Water Logging -----
@api.post("/water/log")
async def log_water(payload: WaterLogIn, user: dict = Depends(get_current_user)):
    if not user.get("onboarded"):
        raise HTTPException(status_code=400, detail="Complete o onboarding primeiro")

    log_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    log_doc = {"id": log_id, "user_id": user["id"], "amount_ml": payload.amount_ml, "logged_at": now}
    await db.water_logs.insert_one(log_doc)

    total_before, _ = await recompute_today_progress(user)
    total_before -= payload.amount_ml
    total_after = total_before + payload.amount_ml
    goal = user.get("daily_goal_ml", 2000)

    today_str = now.date().isoformat()
    xp_gained = 5
    crossed_50 = (total_before < goal * 0.5 <= total_after) and user.get("last_50_date") != today_str
    crossed_100 = (total_before < goal <= total_after) and user.get("last_100_date") != today_str
    if crossed_50:
        xp_gained += 20
    if crossed_100:
        xp_gained += 50

    new_xp = user.get("xp_total", 0) + xp_gained
    old_level = user.get("level", 1)
    new_level = level_from_xp(new_xp)

    set_doc = {"xp_total": new_xp, "level": new_level}
    if crossed_50:
        set_doc["last_50_date"] = today_str
    if crossed_100:
        set_doc["last_100_date"] = today_str
    await db.users.update_one({"id": user["id"]}, {"$set": set_doc})
    user.update(set_doc)

    if crossed_100:
        user = await update_streak(user, True)

    # League XP
    await ensure_league_entry(user)
    await add_league_xp(user["id"], xp_gained)

    # Mission evaluation (may award XP)
    completed_missions, mission_xp = await evaluate_user_missions(user)
    if mission_xp > 0:
        new_xp += mission_xp
        new_level = level_from_xp(new_xp)
        await db.users.update_one({"id": user["id"]}, {"$set": {"xp_total": new_xp, "level": new_level}})
        await add_league_xp(user["id"], mission_xp)
        user["xp_total"] = new_xp
        user["level"] = new_level

    # Achievement check
    new_achievements, ach_xp = await evaluate_achievements(user)
    if ach_xp > 0:
        new_xp += ach_xp
        new_level = level_from_xp(new_xp)
        await db.users.update_one({"id": user["id"]}, {"$set": {"xp_total": new_xp, "level": new_level}})
        await add_league_xp(user["id"], ach_xp)
        user["xp_total"] = new_xp
        user["level"] = new_level

    leveled_up = new_level > old_level
    total_xp_gained = xp_gained + mission_xp + ach_xp

    # Phase 3: update active duels and broadcast ranking changes
    await add_ml_to_duels(user["id"], payload.amount_ml)
    await broadcast_ranking_update(user["id"])
    # Phase 5: credit active group challenges
    await credit_water_to_active_groups(user, payload.amount_ml, now)
    # Notify level up to friends if leveled up
    if leveled_up:
        friend_ids = await get_accepted_friend_ids(user["id"])
        for fid in friend_ids:
            asyncio.create_task(create_notification(
                fid, "friend_levelup",
                f"🎉 {user['name']} subiu de nível!",
                f"Agora é Nível {new_level} — {level_name(new_level)['name']} {level_name(new_level)['icon']}",
                {"friend_id": user["id"], "level": new_level},
                push=False,
            ))

    return {
        "log": {"id": log_id, "amount_ml": payload.amount_ml, "logged_at": now},
        "user": serialize_user(user),
        "xp_gained": total_xp_gained,
        "base_xp": xp_gained,
        "mission_xp": mission_xp,
        "achievement_xp": ach_xp,
        "leveled_up": leveled_up,
        "old_level": old_level,
        "new_level": new_level,
        "level_name": level_name(new_level),
        "goal_reached": total_after >= goal,
        "completed_missions": [{"id": m["id"], "title": m["title"], "xp_reward": m["xp_reward"], "icon": "🎯"} for m in completed_missions],
        "new_achievements": new_achievements,
    }


@api.get("/water/today")
async def water_today(user: dict = Depends(get_current_user)):
    total, logs = await recompute_today_progress(user)
    goal = user.get("daily_goal_ml", 2000)
    logs_sorted = sorted(logs, key=lambda l: l["logged_at"], reverse=True)
    return {
        "total_ml": total,
        "goal_ml": goal,
        "percent": min(100, int((total / goal) * 100)) if goal else 0,
        "logs": [{"id": l["id"], "amount_ml": l["amount_ml"], "logged_at": l["logged_at"]} for l in logs_sorted],
    }


@api.delete("/water/log/{log_id}")
async def delete_log(log_id: str, user: dict = Depends(get_current_user)):
    res = await db.water_logs.delete_one({"id": log_id, "user_id": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    return {"ok": True}


@api.get("/water/history")
async def water_history(days: int = 7, user: dict = Depends(get_current_user)):
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=days)
    cursor = db.water_logs.find({"user_id": user["id"], "logged_at": {"$gte": start}}, {"_id": 0})
    logs = await cursor.to_list(length=10000)
    by_day = {}
    for l in logs:
        day = l["logged_at"].date().isoformat()
        by_day[day] = by_day.get(day, 0) + l["amount_ml"]
    return {"days": [{"date": d, "total_ml": v} for d, v in sorted(by_day.items())]}


# ----- Phase 2: Missions -----
async def serialize_user_mission(um: dict, user: dict, today_logs=None, week_hits=None):
    cat = MIS_BY_ID.get(um["mission_id"], {})
    progress, target, current = await compute_mission_progress(user, cat, today_logs, week_hits)
    return {
        "id": um["id"],
        "mission_id": um["mission_id"],
        "title": cat.get("title", ""),
        "description": cat.get("description", ""),
        "type": cat.get("type", um.get("mission_type", "daily")),
        "xp_reward": cat.get("xp_reward", 0),
        "icon": {"daily": "🎯", "weekly": "📅", "special": "⭐"}.get(cat.get("type"), "🎯"),
        "completed": um.get("completed", False),
        "progress": progress,
        "current": current,
        "target": target,
        "completed_at": um.get("completed_at"),
    }


@api.get("/missions/daily")
async def get_daily_missions(user: dict = Depends(get_current_user)):
    await ensure_daily_missions(user)
    today_str = datetime.now(timezone.utc).date().isoformat()
    today_logs = await get_today_logs(user["id"])
    items = await db.user_missions.find(
        {"user_id": user["id"], "mission_type": "daily", "assigned_date": today_str}, {"_id": 0}
    ).to_list(length=20)
    return {"missions": [await serialize_user_mission(m, user, today_logs=today_logs) for m in items]}


@api.get("/missions/weekly")
async def get_weekly_missions(user: dict = Depends(get_current_user)):
    await ensure_weekly_missions(user)
    week = week_start_iso()
    goal = user.get("daily_goal_ml", 2000)
    week_hits = await get_week_goal_hits(user["id"], goal)
    items = await db.user_missions.find(
        {"user_id": user["id"], "mission_type": "weekly", "week_start": week}, {"_id": 0}
    ).to_list(length=20)
    return {"missions": [await serialize_user_mission(m, user, week_hits=week_hits) for m in items]}


@api.get("/missions/special")
async def get_special_missions(user: dict = Depends(get_current_user)):
    """Special missions are persistent. Auto-create if missing."""
    specials = [m for m in MISSIONS if m["type"] == "special"]
    today_str = datetime.now(timezone.utc).date().isoformat()
    items = []
    for m in specials:
        existing = await db.user_missions.find_one(
            {"user_id": user["id"], "mission_id": m["id"], "mission_type": "special"}, {"_id": 0}
        )
        if not existing:
            existing = {
                "id": str(uuid.uuid4()),
                "user_id": user["id"],
                "mission_id": m["id"],
                "mission_type": "special",
                "completed": False,
                "progress": 0,
                "assigned_date": today_str,
                "completed_at": None,
            }
            await db.user_missions.insert_one(existing)
        items.append(await serialize_user_mission(existing, user))
    return {"missions": items}


@api.get("/missions/summary")
async def missions_summary(user: dict = Depends(get_current_user)):
    today_str = datetime.now(timezone.utc).date().isoformat()
    daily_items = await db.user_missions.find(
        {"user_id": user["id"], "mission_type": "daily", "assigned_date": today_str}, {"_id": 0}
    ).to_list(length=20)
    completed = sum(1 for m in daily_items if m.get("completed"))
    return {"daily_completed": completed, "daily_total": len(daily_items)}


@api.get("/missions/featured")
async def featured_mission(user: dict = Depends(get_current_user)):
    """Returns the mission closest to completion (incomplete, highest progress)."""
    await ensure_daily_missions(user)
    today_str = datetime.now(timezone.utc).date().isoformat()
    today_logs = await get_today_logs(user["id"])
    items = await db.user_missions.find(
        {"user_id": user["id"], "mission_type": "daily", "assigned_date": today_str, "completed": False},
        {"_id": 0},
    ).to_list(length=20)
    best = None
    best_progress = -1.0
    for um in items:
        cat = MIS_BY_ID.get(um["mission_id"])
        if not cat:
            continue
        progress, target, current = await compute_mission_progress(user, cat, today_logs)
        if progress > best_progress:
            best_progress = progress
            best = await serialize_user_mission(um, user, today_logs=today_logs)
    return {"mission": best}


# ----- Phase 2: Achievements -----
@api.get("/achievements")
async def list_achievements(user: dict = Depends(get_current_user)):
    unlocked = await db.user_achievements.find({"user_id": user["id"]}, {"_id": 0}).to_list(length=200)
    by_id = {u["achievement_id"]: u for u in unlocked}
    out = []
    for ach in ACHIEVEMENTS:
        u = by_id.get(ach["id"])
        out.append({
            **ach,
            "unlocked": bool(u),
            "unlocked_at": u["unlocked_at"] if u else None,
        })
    return {"achievements": out, "unlocked_count": len(unlocked), "total": len(ACHIEVEMENTS)}


@api.get("/achievements/pending")
async def pending_achievements(user: dict = Depends(get_current_user)):
    """Recent unlocks not yet shown to user."""
    pending = await db.user_achievements.find(
        {"user_id": user["id"], "seen": False}, {"_id": 0}
    ).to_list(length=50)
    out = []
    for p in pending:
        ach = ACH_BY_ID.get(p["achievement_id"])
        if ach:
            out.append({**ach, "unlocked_at": p["unlocked_at"]})
    return {"pending": out}


@api.post("/achievements/seen")
async def mark_achievements_seen(user: dict = Depends(get_current_user)):
    await db.user_achievements.update_many({"user_id": user["id"], "seen": False}, {"$set": {"seen": True}})
    return {"ok": True}


# ----- Phase 2: League -----
@api.get("/league/me")
async def league_me(user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).date()
    sunday = today + timedelta(days=(6 - today.weekday()))
    days_left = max(0, (sunday - today).days)
    data = await league_with_bots(user)
    # Compute zone for current user
    members = data["members"]
    user_pos = next((m["position"] for m in members if m.get("is_you")), None)
    zone = "stay"
    if user_pos and user_pos <= 3:
        zone = "promote"
    elif user_pos and user_pos >= 6:
        zone = "demote"
    return {**data, "days_left": days_left, "user_position": user_pos, "zone": zone}


@api.get("/league/history")
async def league_history(user: dict = Depends(get_current_user)):
    items = await db.league_members.find(
        {"user_id": user["id"], "final_position": {"$ne": None}}, {"_id": 0}
    ).sort("week_start", -1).limit(4).to_list(length=4)
    return {"history": items}


# ----- Phase 2: Streak Risk -----
@api.get("/streak/risk")
async def streak_risk(user: dict = Depends(get_current_user)):
    total, _ = await recompute_today_progress(user)
    goal = user.get("daily_goal_ml", 2000)
    now = datetime.now(timezone.utc)
    midnight = (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=1))
    seconds_left = (midnight - now).total_seconds()
    hours_left = seconds_left / 3600
    cs = user.get("current_streak", 0)
    at_risk = cs > 0 and total < goal and hours_left < 3
    return {
        "at_risk": at_risk,
        "current_streak": cs,
        "remaining_ml": max(0, goal - total),
        "hours_left": round(hours_left, 2),
    }


# ---------- App Setup ----------
# ===== Phase 3: Connection Manager (WebSockets) =====
class ConnectionManager:
    def __init__(self):
        self.active: dict[str, list[WebSocket]] = {}

    async def connect(self, user_id: str, ws: WebSocket):
        await ws.accept()
        self.active.setdefault(user_id, []).append(ws)

    def disconnect(self, user_id: str, ws: WebSocket):
        if user_id in self.active:
            try:
                self.active[user_id].remove(ws)
            except ValueError:
                pass
            if not self.active[user_id]:
                del self.active[user_id]

    async def send_to_user(self, user_id: str, payload: dict):
        for ws in list(self.active.get(user_id, [])):
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(user_id, ws)


manager = ConnectionManager()


# ===== Phase 3: Push helper =====
async def send_expo_push(token: str, title: str, body: str, data: dict = None):
    if not token or not token.startswith("ExponentPushToken"):
        return
    payload = {"to": token, "sound": "default", "title": title, "body": body, "data": data or {}}
    try:
        async with httpx.AsyncClient(timeout=10) as cx:
            await cx.post("https://exp.host/--/api/v2/push/send", json=payload)
    except Exception as e:
        logger.warning(f"push failed: {e}")


# ===== Phase 3: Notifications =====
async def create_notification(user_id: str, ntype: str, title: str, body: str, data: dict = None, push: bool = True):
    notif = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "type": ntype,
        "title": title,
        "body": body,
        "data": data or {},
        "read": False,
        "created_at": datetime.now(timezone.utc),
    }
    await db.notifications.insert_one(notif)
    notif_clean = {**notif, "created_at": notif["created_at"].isoformat()}
    notif_clean.pop("_id", None)
    await manager.send_to_user(user_id, {"event": "notification", "data": notif_clean})
    if push:
        tok_doc = await db.push_tokens.find_one({"user_id": user_id}, {"_id": 0})
        if tok_doc and tok_doc.get("token"):
            asyncio.create_task(send_expo_push(tok_doc["token"], title, body, {"type": ntype, **(data or {})}))
    return notif


# ===== Phase 3: Friendship helpers =====
async def get_accepted_friend_ids(user_id: str) -> list:
    cursor = db.friendships.find(
        {"$or": [{"requester_id": user_id}, {"receiver_id": user_id}], "status": "accepted"},
        {"_id": 0},
    )
    rows = await cursor.to_list(length=500)
    ids = []
    for r in rows:
        ids.append(r["receiver_id"] if r["requester_id"] == user_id else r["requester_id"])
    return ids


async def serialize_friend_user(u: dict, percent: int = 0, total_ml: int = 0):
    return {
        "id": u["id"],
        "name": u["name"],
        "username": u["username"],
        "level": u.get("level", 1),
        "xp_total": u.get("xp_total", 0),
        "current_streak": u.get("current_streak", 0),
        "avatar_id": u.get("avatar_id", "drop"),
        "daily_goal_ml": u.get("daily_goal_ml", 2000),
        "percent": percent,
        "total_ml": total_ml,
    }


# ===== Phase 3: Duel helpers =====
async def get_active_duels_for_user(user_id: str):
    return await db.duels.find(
        {"$or": [{"challenger_id": user_id}, {"opponent_id": user_id}], "status": "active"},
        {"_id": 0},
    ).to_list(length=20)


async def add_ml_to_duels(user_id: str, ml: int):
    duels = await get_active_duels_for_user(user_id)
    now = datetime.now(timezone.utc)
    for d in duels:
        # Auto-finalize if past ends_at
        ends = d.get("ends_at")
        if ends and isinstance(ends, datetime) and ends.tzinfo is None:
            ends = ends.replace(tzinfo=timezone.utc)
        if ends and ends <= now:
            await finalize_duel(d["id"])
            continue
        field = "challenger_ml" if d["challenger_id"] == user_id else "opponent_ml"
        await db.duels.update_one({"id": d["id"]}, {"$inc": {field: ml}})
        # Broadcast updated duel to both
        updated = await db.duels.find_one({"id": d["id"]}, {"_id": 0})
        if updated:
            updated_clean = serialize_duel(updated)
            await manager.send_to_user(d["challenger_id"], {"event": "duel_update", "data": updated_clean})
            await manager.send_to_user(d["opponent_id"], {"event": "duel_update", "data": updated_clean})


async def finalize_duel(duel_id: str):
    d = await db.duels.find_one({"id": duel_id, "status": "active"}, {"_id": 0})
    if not d:
        return
    cml = d.get("challenger_ml", 0)
    oml = d.get("opponent_ml", 0)
    winner_id = None
    if cml > oml:
        winner_id = d["challenger_id"]
    elif oml > cml:
        winner_id = d["opponent_id"]
    await db.duels.update_one({"id": duel_id}, {"$set": {"status": "finished", "winner_id": winner_id}})
    # Award XP to winner
    if winner_id:
        await db.users.update_one({"id": winner_id}, {"$inc": {"xp_total": 150}})
        # recompute level
        u = await db.users.find_one({"id": winner_id}, {"_id": 0})
        if u:
            await db.users.update_one({"id": winner_id}, {"$set": {"level": level_from_xp(u["xp_total"])}})
        loser_id = d["opponent_id"] if winner_id == d["challenger_id"] else d["challenger_id"]
        winner = await db.users.find_one({"id": winner_id}, {"_id": 0})
        loser = await db.users.find_one({"id": loser_id}, {"_id": 0})
        await create_notification(
            winner_id, "duel_won",
            f"🏆 Você venceu o duelo!",
            f"Vitória contra {loser['name'] if loser else 'oponente'}: {max(cml,oml)}ml × {min(cml,oml)}ml. +150 XP",
            {"duel_id": duel_id},
        )
        await create_notification(
            loser_id, "duel_lost",
            f"😅 Você perdeu o duelo",
            f"{winner['name'] if winner else 'Oponente'} venceu por {max(cml,oml)}ml × {min(cml,oml)}ml. Bora de revanche?",
            {"duel_id": duel_id},
        )
    else:
        # Tie
        for uid in [d["challenger_id"], d["opponent_id"]]:
            await create_notification(uid, "duel_tie", "🤝 Empate técnico!", "O duelo terminou empatado.", {"duel_id": duel_id})


def serialize_duel(d: dict) -> dict:
    return {
        "id": d["id"],
        "challenger_id": d["challenger_id"],
        "opponent_id": d["opponent_id"],
        "status": d["status"],
        "duration_hours": d.get("duration_hours", 24),
        "challenger_ml": d.get("challenger_ml", 0),
        "opponent_ml": d.get("opponent_ml", 0),
        "winner_id": d.get("winner_id"),
        "started_at": d.get("started_at").isoformat() if d.get("started_at") else None,
        "ends_at": d.get("ends_at").isoformat() if d.get("ends_at") else None,
        "created_at": d.get("created_at").isoformat() if d.get("created_at") else None,
    }


# ===== Phase 3: Ranking helpers =====
async def compute_ranking(user_ids: list, period: str):
    """period: today|week|alltime — returns list of {user_id, total_ml}"""
    now = datetime.now(timezone.utc)
    match = {"user_id": {"$in": user_ids}}
    if period == "today":
        start = datetime.combine(now.date(), datetime.min.time(), tzinfo=timezone.utc)
        match["logged_at"] = {"$gte": start, "$lt": start + timedelta(days=1)}
    elif period == "week":
        match["logged_at"] = {"$gte": now - timedelta(days=7)}
    pipeline = [
        {"$match": match},
        {"$group": {"_id": "$user_id", "total": {"$sum": "$amount_ml"}}},
    ]
    rows = await db.water_logs.aggregate(pipeline).to_list(length=1000)
    return {r["_id"]: r["total"] for r in rows}


async def broadcast_ranking_update(user_id: str):
    """When user logs water, notify all friends to refresh their rankings."""
    friend_ids = await get_accepted_friend_ids(user_id)
    for fid in friend_ids:
        await manager.send_to_user(fid, {"event": "ranking_update", "data": {"by": user_id}})


# ---------- Phase 3 Models ----------
class FriendRequestIn(BaseModel):
    username: str = Field(min_length=3, max_length=80)


class DuelCreateIn(BaseModel):
    opponent_id: str
    duration_hours: int = Field(default=24, ge=1, le=168)


class PokeIn(BaseModel):
    type: str = Field(default="poke", pattern="^(poke|cheer|trash_talk)$")


class PushTokenIn(BaseModel):
    token: str


# ---------- Phase 3 Routes ----------
# ----- Friends -----
@api.get("/friends/search")
async def friends_search(q: str = "", user: dict = Depends(get_current_user)):
    q = q.strip().lower()
    if len(q) < 2:
        return {"results": []}
    cursor = db.users.find(
        {"username": {"$regex": q.replace("@", ""), "$options": "i"}, "id": {"$ne": user["id"]}},
        {"_id": 0, "id": 1, "name": 1, "username": 1, "level": 1, "avatar_id": 1},
    ).limit(10)
    rows = await cursor.to_list(length=10)
    return {"results": rows}


@api.post("/friends/request")
async def friends_request(payload: FriendRequestIn, user: dict = Depends(get_current_user)):
    target_username = payload.username.lstrip("@").strip()
    target = await db.users.find_one({"username": {"$regex": f"^{target_username}$", "$options": "i"}}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    if target["id"] == user["id"]:
        raise HTTPException(status_code=400, detail="Você não pode adicionar a si mesmo")
    # Check existing
    existing = await db.friendships.find_one({
        "$or": [
            {"requester_id": user["id"], "receiver_id": target["id"]},
            {"requester_id": target["id"], "receiver_id": user["id"]},
        ]
    }, {"_id": 0})
    if existing:
        if existing["status"] == "accepted":
            raise HTTPException(status_code=400, detail="Vocês já são amigos")
        if existing["status"] == "pending":
            raise HTTPException(status_code=400, detail="Pedido já enviado ou pendente")
    fid = str(uuid.uuid4())
    await db.friendships.insert_one({
        "id": fid,
        "requester_id": user["id"],
        "receiver_id": target["id"],
        "status": "pending",
        "created_at": datetime.now(timezone.utc),
    })
    await create_notification(
        target["id"], "friend_request",
        f"🤝 {user['name']} quer ser seu amigo",
        f"@{user['username']} enviou um pedido de amizade",
        {"friendship_id": fid, "from_user_id": user["id"]},
    )
    return {"ok": True, "friendship_id": fid}


@api.get("/friends/pending")
async def friends_pending(user: dict = Depends(get_current_user)):
    cursor = db.friendships.find({"receiver_id": user["id"], "status": "pending"}, {"_id": 0})
    rows = await cursor.to_list(length=100)
    out = []
    for r in rows:
        u = await db.users.find_one({"id": r["requester_id"]}, {"_id": 0})
        if u:
            out.append({
                "friendship_id": r["id"],
                "user": {"id": u["id"], "name": u["name"], "username": u["username"], "level": u.get("level", 1), "avatar_id": u.get("avatar_id", "drop")},
                "created_at": r["created_at"].isoformat(),
            })
    return {"pending": out}


@api.post("/friends/{friendship_id}/accept")
async def friends_accept(friendship_id: str, user: dict = Depends(get_current_user)):
    f = await db.friendships.find_one({"id": friendship_id, "receiver_id": user["id"], "status": "pending"}, {"_id": 0})
    if not f:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    await db.friendships.update_one({"id": friendship_id}, {"$set": {"status": "accepted"}})
    requester = await db.users.find_one({"id": f["requester_id"]}, {"_id": 0})
    if requester:
        await create_notification(
            f["requester_id"], "friend_accepted",
            f"✅ {user['name']} aceitou seu pedido",
            "Vocês agora são amigos!",
            {"friend_id": user["id"]},
        )
    return {"ok": True}


@api.post("/friends/{friendship_id}/decline")
async def friends_decline(friendship_id: str, user: dict = Depends(get_current_user)):
    res = await db.friendships.delete_one({"id": friendship_id, "receiver_id": user["id"], "status": "pending"})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    return {"ok": True}


@api.delete("/friends/{friend_id}")
async def friends_remove(friend_id: str, user: dict = Depends(get_current_user)):
    await db.friendships.delete_many({
        "$or": [
            {"requester_id": user["id"], "receiver_id": friend_id},
            {"requester_id": friend_id, "receiver_id": user["id"]},
        ]
    })
    return {"ok": True}


@api.get("/friends")
async def friends_list(user: dict = Depends(get_current_user)):
    fids = await get_accepted_friend_ids(user["id"])
    if not fids:
        return {"friends": []}
    cursor = db.users.find({"id": {"$in": fids}}, {"_id": 0})
    rows = await cursor.to_list(length=500)
    return {"friends": [await serialize_friend_user(u) for u in rows]}


# ----- Ranking -----
@api.get("/ranking")
async def ranking(period: str = "today", user: dict = Depends(get_current_user)):
    if period not in ("today", "week", "alltime"):
        raise HTTPException(status_code=400, detail="period inválido")
    fids = await get_accepted_friend_ids(user["id"])
    all_ids = list(set(fids + [user["id"]]))
    totals = await compute_ranking(all_ids, period)
    cursor = db.users.find({"id": {"$in": all_ids}}, {"_id": 0})
    rows = await cursor.to_list(length=500)
    out = []
    for u in rows:
        total = totals.get(u["id"], 0)
        goal = u.get("daily_goal_ml", 2000)
        percent = min(100, int((total / goal) * 100)) if period == "today" and goal else 0
        out.append({
            **(await serialize_friend_user(u, percent, total)),
            "is_you": u["id"] == user["id"],
        })
    # Sort: by total_ml desc for week/alltime, by percent desc for today
    if period == "today":
        out.sort(key=lambda x: (x["percent"], x["total_ml"]), reverse=True)
    else:
        out.sort(key=lambda x: x["total_ml"], reverse=True)
    for i, m in enumerate(out):
        m["position"] = i + 1
    return {"period": period, "ranking": out}


# ----- Duels -----
@api.post("/duels")
async def duels_create(payload: DuelCreateIn, user: dict = Depends(get_current_user)):
    if payload.opponent_id == user["id"]:
        raise HTTPException(status_code=400, detail="Não pode duelar consigo mesmo")
    fids = await get_accepted_friend_ids(user["id"])
    if payload.opponent_id not in fids:
        raise HTTPException(status_code=400, detail="Você só pode duelar com amigos")
    # Check no active duel between them
    active = await db.duels.find_one({
        "$or": [
            {"challenger_id": user["id"], "opponent_id": payload.opponent_id},
            {"challenger_id": payload.opponent_id, "opponent_id": user["id"]},
        ],
        "status": {"$in": ["pending", "active"]},
    })
    if active:
        raise HTTPException(status_code=400, detail="Já existe um duelo ativo/pendente entre vocês")
    did = str(uuid.uuid4())
    duel = {
        "id": did,
        "challenger_id": user["id"],
        "opponent_id": payload.opponent_id,
        "status": "pending",
        "duration_hours": payload.duration_hours,
        "challenger_ml": 0,
        "opponent_ml": 0,
        "winner_id": None,
        "started_at": None,
        "ends_at": None,
        "created_at": datetime.now(timezone.utc),
    }
    await db.duels.insert_one(duel)
    await create_notification(
        payload.opponent_id, "duel_received",
        f"⚔️ {user['name']} te desafiou!",
        f"Duelo de {payload.duration_hours}h. Aceita?",
        {"duel_id": did},
    )
    return {"ok": True, "duel": serialize_duel(duel)}


@api.post("/duels/{duel_id}/accept")
async def duels_accept(duel_id: str, user: dict = Depends(get_current_user)):
    d = await db.duels.find_one({"id": duel_id, "opponent_id": user["id"], "status": "pending"}, {"_id": 0})
    if not d:
        raise HTTPException(status_code=404, detail="Duelo não encontrado")
    now = datetime.now(timezone.utc)
    ends = now + timedelta(hours=d["duration_hours"])
    await db.duels.update_one(
        {"id": duel_id},
        {"$set": {"status": "active", "started_at": now, "ends_at": ends}},
    )
    updated = await db.duels.find_one({"id": duel_id}, {"_id": 0})
    await create_notification(
        d["challenger_id"], "duel_accepted",
        f"⚔️ {user['name']} aceitou o duelo!",
        "Que vença o mais hidratado 💧",
        {"duel_id": duel_id},
    )
    duel_data = serialize_duel(updated)
    await manager.send_to_user(d["challenger_id"], {"event": "duel_update", "data": duel_data})
    await manager.send_to_user(d["opponent_id"], {"event": "duel_update", "data": duel_data})
    return {"ok": True, "duel": duel_data}


@api.post("/duels/{duel_id}/decline")
async def duels_decline(duel_id: str, user: dict = Depends(get_current_user)):
    d = await db.duels.find_one({"id": duel_id, "opponent_id": user["id"], "status": "pending"}, {"_id": 0})
    if not d:
        raise HTTPException(status_code=404, detail="Duelo não encontrado")
    await db.duels.update_one({"id": duel_id}, {"$set": {"status": "declined"}})
    await create_notification(
        d["challenger_id"], "duel_declined",
        f"😅 {user['name']} recusou o duelo",
        "Talvez na próxima!",
        {"duel_id": duel_id},
    )
    return {"ok": True}


async def enrich_duel(d: dict, my_id: str) -> dict:
    base = serialize_duel(d)
    other_id = d["opponent_id"] if d["challenger_id"] == my_id else d["challenger_id"]
    other = await db.users.find_one({"id": other_id}, {"_id": 0, "id": 1, "name": 1, "username": 1, "level": 1, "avatar_id": 1})
    base["opponent"] = other
    base["my_role"] = "challenger" if d["challenger_id"] == my_id else "opponent"
    base["my_ml"] = d.get("challenger_ml", 0) if base["my_role"] == "challenger" else d.get("opponent_ml", 0)
    base["opp_ml"] = d.get("opponent_ml", 0) if base["my_role"] == "challenger" else d.get("challenger_ml", 0)
    return base


@api.get("/duels/active")
async def duels_active_route(user: dict = Depends(get_current_user)):
    rows = await get_active_duels_for_user(user["id"])
    out = [await enrich_duel(d, user["id"]) for d in rows]
    return {"duels": out}


@api.get("/duels/pending")
async def duels_pending_route(user: dict = Depends(get_current_user)):
    rows = await db.duels.find(
        {"$or": [{"challenger_id": user["id"]}, {"opponent_id": user["id"]}], "status": "pending"},
        {"_id": 0},
    ).to_list(length=20)
    out = [await enrich_duel(d, user["id"]) for d in rows]
    return {"duels": out}


@api.get("/duels/history")
async def duels_history(user: dict = Depends(get_current_user)):
    rows = await db.duels.find(
        {"$or": [{"challenger_id": user["id"]}, {"opponent_id": user["id"]}], "status": {"$in": ["finished", "declined"]}},
        {"_id": 0},
    ).sort("created_at", -1).limit(20).to_list(length=20)
    out = [await enrich_duel(d, user["id"]) for d in rows]
    wins = sum(1 for d in rows if d.get("winner_id") == user["id"])
    losses = sum(1 for d in rows if d.get("winner_id") and d["winner_id"] != user["id"])
    return {"duels": out, "wins": wins, "losses": losses}


# ----- Pokes -----
@api.post("/pokes/{user_id}")
async def pokes_send(user_id: str, payload: PokeIn, user: dict = Depends(get_current_user)):
    if user_id == user["id"]:
        raise HTTPException(status_code=400, detail="Você não pode cutucar a si mesmo")
    target = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    # Rate limit: 1 poke per friend per 2h
    cutoff = datetime.now(timezone.utc) - timedelta(hours=2)
    recent = await db.pokes.find_one({
        "sender_id": user["id"], "receiver_id": user_id, "type": payload.type,
        "sent_at": {"$gte": cutoff},
    })
    if recent:
        raise HTTPException(status_code=429, detail="Aguarde 2h antes de cutucar de novo")
    await db.pokes.insert_one({
        "id": str(uuid.uuid4()),
        "sender_id": user["id"],
        "receiver_id": user_id,
        "type": payload.type,
        "sent_at": datetime.now(timezone.utc),
    })
    msgs = {
        "poke": (f"👉 {user['name']} te cutucou!", "Vai beber água ou vai ficar pra trás? 😂"),
        "cheer": (f"💪 {user['name']} está torcendo por você!", "Vai lá beber água, você consegue!"),
        "trash_talk": (f"😎 {user['name']} mandou recado", "Tá na sua frente! Bora correr atrás 🔥"),
    }
    title, body = msgs.get(payload.type, msgs["poke"])
    await create_notification(user_id, "poke", title, body, {"from_user_id": user["id"], "poke_type": payload.type})
    return {"ok": True}


# ----- Notifications -----
@api.get("/notifications")
async def notifications_list(user: dict = Depends(get_current_user)):
    rows = await db.notifications.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(length=50)
    unread = sum(1 for n in rows if not n.get("read"))
    return {"notifications": rows, "unread_count": unread}


@api.get("/notifications/unread-count")
async def notifications_unread(user: dict = Depends(get_current_user)):
    count = await db.notifications.count_documents({"user_id": user["id"], "read": False})
    return {"unread_count": count}


@api.post("/notifications/read-all")
async def notifications_read_all(user: dict = Depends(get_current_user)):
    await db.notifications.update_many({"user_id": user["id"], "read": False}, {"$set": {"read": True}})
    return {"ok": True}


@api.post("/notifications/{notif_id}/read")
async def notifications_read_one(notif_id: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"id": notif_id, "user_id": user["id"]}, {"$set": {"read": True}})
    return {"ok": True}


# ----- Push tokens -----
@api.post("/push/register")
async def push_register(payload: PushTokenIn, user: dict = Depends(get_current_user)):
    await db.push_tokens.update_one(
        {"user_id": user["id"]},
        {"$set": {"user_id": user["id"], "token": payload.token, "updated_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    return {"ok": True}


# ----- Friend Profile -----
@api.get("/users/{user_id}/profile")
async def user_profile(user_id: str, user: dict = Depends(get_current_user)):
    fids = await get_accepted_friend_ids(user["id"])
    if user_id != user["id"] and user_id not in fids:
        raise HTTPException(status_code=403, detail="Apenas amigos podem ver o perfil")
    target = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not target:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    # 7-day history
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=7)
    logs = await db.water_logs.find(
        {"user_id": user_id, "logged_at": {"$gte": start}}, {"_id": 0}
    ).to_list(length=10000)
    by_day = {}
    for l in logs:
        d = l["logged_at"].date().isoformat()
        by_day[d] = by_day.get(d, 0) + l["amount_ml"]
    history = [{"date": d, "total_ml": v} for d, v in sorted(by_day.items())]
    total_ml_agg = await db.water_logs.aggregate([
        {"$match": {"user_id": user_id}},
        {"$group": {"_id": None, "sum": {"$sum": "$amount_ml"}}},
    ]).to_list(length=1)
    total_ml = total_ml_agg[0]["sum"] if total_ml_agg else 0
    # recent achievements
    achs = await db.user_achievements.find({"user_id": user_id}, {"_id": 0}).sort("unlocked_at", -1).limit(3).to_list(length=3)
    recent_achs = []
    for a in achs:
        cat = ACH_BY_ID.get(a["achievement_id"])
        if cat:
            recent_achs.append({**cat, "unlocked_at": a["unlocked_at"].isoformat()})
    # duel history vs me
    duels = await db.duels.find({
        "$or": [
            {"challenger_id": user["id"], "opponent_id": user_id},
            {"challenger_id": user_id, "opponent_id": user["id"]},
        ],
        "status": "finished",
    }, {"_id": 0}).to_list(length=100)
    my_wins = sum(1 for d in duels if d.get("winner_id") == user["id"])
    their_wins = sum(1 for d in duels if d.get("winner_id") == user_id)
    return {
        "user": {
            "id": target["id"], "name": target["name"], "username": target["username"],
            "level": target.get("level", 1), "xp_total": target.get("xp_total", 0),
            "current_streak": target.get("current_streak", 0), "longest_streak": target.get("longest_streak", 0),
            "avatar_id": target.get("avatar_id", "drop"),
        },
        "total_ml": total_ml,
        "history_7d": history,
        "recent_achievements": recent_achs,
        "duel_record": {"my_wins": my_wins, "their_wins": their_wins},
    }


# ===== Phase 4: Smart push messages =====
PUSH_MSGS = {
    "default": {
        "funny": [
            ("Ei!", "Seu personagem tá ressecando! 🥵"),
            ("HydroQuest", "Água não vai beber sozinha, vai? 💧"),
            ("Psiu", "Tá com sede e nem sabe! Bebe água. 😌"),
            ("Lembrete", "Seus rins agradecem por antecipação 🙏"),
            ("Aviso", "Você sabia que café não conta? Vai beber água!"),
            ("HydroQuest", "Hora de dar uma de sereia e beber água! 🧜"),
        ],
        "motivational": [
            ("Você consegue!", "Cada gole te aproxima da meta 💪"),
            ("Hora da água", "Pequenos passos, grandes vitórias 🌱"),
            ("Seu corpo agradece", "Hidratação é autocuidado 💧"),
        ],
        "direct": [
            ("Hora da água", "Beba 1 copo agora."),
            ("Lembrete", "Hidrate-se."),
            ("HydroQuest", "Registre seu próximo copo de água."),
        ],
    },
    "streak_risk": [
        ("⚠️ ALERTA!", "Seu streak de {streak} dias vai acabar em {hours}h! Beba mais {ml}ml!"),
        ("🔥", "Não deixa seu streak de {streak} dias morrer agora! Faltam {ml}ml!"),
        ("😱", "Tá dormindo? Sua sequência de {streak} dias vai acabar em {hours}h!"),
    ],
    "almost_goal": [
        ("Quase lá!", "Faltam só {ml}ml para bater a meta 💪"),
        ("Reta final 🎯", "Um copo a mais e você bate a meta!"),
    ],
    "goal_done": [
        ("🎉", "Meta batida! Você é incrível hoje!"),
        ("✅", "Meta do dia concluída! Streak de {streak} dias mantido! 🔥"),
    ],
}


def parse_hhmm_min(s: str) -> int:
    try:
        h, m = s.split(":")
        return int(h) * 60 + int(m)
    except Exception:
        return 7 * 60


def user_local_now(user: dict, now_utc: datetime) -> datetime:
    """Return user's local time using stored tz_offset_minutes (default -180 = BR/UTC-3)."""
    off = int(user.get("tz_offset_minutes", -180) or -180)
    return now_utc + timedelta(minutes=off)


def user_local_day_window_utc(user: dict, now_utc: datetime):
    """Return (day_start_utc, day_end_utc) representing user's local day boundaries."""
    off = int(user.get("tz_offset_minutes", -180) or -180)
    local = now_utc + timedelta(minutes=off)
    local_day_start = datetime.combine(local.date(), datetime.min.time())
    day_start_utc = (local_day_start - timedelta(minutes=off)).replace(tzinfo=timezone.utc)
    return day_start_utc, day_start_utc + timedelta(days=1)


def in_quiet_hours(user: dict, now_utc: datetime) -> bool:
    """Quiet-hours check using the user's LOCAL time (timezone-aware)."""
    qs = user.get("quiet_start") or user.get("sleep_time", "23:00")
    qe = user.get("quiet_end") or user.get("wake_time", "07:00")
    local = user_local_now(user, now_utc)
    minute = local.hour * 60 + local.minute
    s = parse_hhmm_min(qs)
    e = parse_hhmm_min(qe)
    if s == e:
        return False
    if s < e:
        return s <= minute < e
    return minute >= s or minute < e


async def smart_push_loop():
    """Runs every 5 minutes. Sends contextual, timezone-aware notifications.

    Rules:
      * Respects per-user quiet hours (sleep/wake) in user local time
      * Respects per-user frequency (`notif_frequency_min`, default 90 min)
      * Skips users with `notif_water=False`
      * Skips if user logged water in last 30 min
      * Skips if daily goal already hit (sends a single goal_done celebration once/day)
      * Picks contextual messages by user-local time of day, streak, % of goal
    """
    while True:
        try:
            await asyncio.sleep(300)
            now = datetime.now(timezone.utc)
            cursor = db.users.find(
                {"onboarded": True, "notif_water": {"$ne": False}}, {"_id": 0}
            )
            users = await cursor.to_list(length=10000)
            for u in users:
                tok = await db.push_tokens.find_one({"user_id": u["id"]}, {"_id": 0})
                if not tok or not tok.get("token"):
                    continue
                if in_quiet_hours(u, now):
                    continue
                # Per-user frequency cap
                last_push = u.get("last_push_at")
                freq = int(u.get("notif_frequency_min", 90))
                if last_push and isinstance(last_push, datetime):
                    if last_push.tzinfo is None:
                        last_push = last_push.replace(tzinfo=timezone.utc)
                    if (now - last_push).total_seconds() < freq * 60:
                        continue
                # Last log within 30 min skip
                last_log = await db.water_logs.find_one(
                    {"user_id": u["id"]}, {"_id": 0}, sort=[("logged_at", -1)]
                )
                if last_log and last_log.get("logged_at"):
                    ll = last_log["logged_at"]
                    if ll.tzinfo is None:
                        ll = ll.replace(tzinfo=timezone.utc)
                    if (now - ll).total_seconds() < 1800:
                        continue
                # User-local day progress
                day_start, day_end = user_local_day_window_utc(u, now)
                logs = await db.water_logs.find(
                    {"user_id": u["id"], "logged_at": {"$gte": day_start, "$lt": day_end}},
                    {"_id": 0},
                ).to_list(length=200)
                total = sum(l["amount_ml"] for l in logs)
                goal = u.get("daily_goal_ml", 2000)
                local = user_local_now(u, now)
                hours_left = max(0, (day_end - now).total_seconds() / 3600)
                tone = u.get("notif_tone", "funny")
                streak = u.get("current_streak", 0)
                remaining = max(0, goal - total)
                title = body = None
                # Goal already hit — send one celebratory ping per day
                if total >= goal:
                    today_iso = local.date().isoformat()
                    if u.get("last_goal_push_date") == today_iso:
                        continue
                    pool = PUSH_MSGS["goal_done"]
                    t, b = random.choice(pool)
                    title, body = t, b.format(streak=streak)
                    await db.users.update_one(
                        {"id": u["id"]},
                        {"$set": {"last_goal_push_date": today_iso, "last_push_at": now}},
                    )
                # Streak risk: streak active, less than 3h to local midnight, still missing
                elif streak > 0 and hours_left < 3 and total < goal:
                    t, b = random.choice(PUSH_MSGS["streak_risk"])
                    title = t
                    body = b.format(streak=streak, hours=round(hours_left, 1), ml=remaining)
                # Almost there
                elif total >= goal * 0.8:
                    t, b = random.choice(PUSH_MSGS["almost_goal"])
                    title = t
                    body = b.format(ml=remaining)
                # Morning kickstart: 7-10 local & nothing logged
                elif total == 0 and 7 <= local.hour < 10:
                    title = "Bom dia! ☀️"
                    body = random.choice([
                        "Comece o dia com um copo de água 💧",
                        "Hidratar agora = energia o dia todo!",
                        "Primeiro copo do dia? Vamos lá!",
                    ])
                # Default tone-based
                else:
                    pool = PUSH_MSGS["default"].get(tone, PUSH_MSGS["default"]["funny"])
                    title, body = random.choice(pool)

                if not title or not body:
                    continue
                asyncio.create_task(
                    send_expo_push(tok["token"], title, body, {"type": "smart_water"})
                )
                await db.users.update_one(
                    {"id": u["id"]}, {"$set": {"last_push_at": now}}
                )
        except Exception as e:
            logger.warning(f"smart_push_loop error: {e}")


# ===== Phase 4: History helpers =====
async def aggregate_logs_by_day(user_id: str, start: datetime, end: datetime):
    cursor = db.water_logs.find(
        {"user_id": user_id, "logged_at": {"$gte": start, "$lt": end}}, {"_id": 0}
    )
    rows = await cursor.to_list(length=20000)
    by_day = {}
    for l in rows:
        d = l["logged_at"].date().isoformat()
        by_day[d] = by_day.get(d, 0) + l["amount_ml"]
    return by_day


class WaterLogEditIn(BaseModel):
    amount_ml: int = Field(gt=0, le=5000)


class NotifSettingsIn(BaseModel):
    notif_water: Optional[bool] = None
    notif_frequency_min: Optional[int] = Field(default=None, ge=30, le=240)
    notif_tone: Optional[str] = Field(default=None, pattern="^(motivational|funny|direct)$")
    notif_social: Optional[bool] = None
    notif_gamification: Optional[bool] = None
    quiet_start: Optional[str] = None
    quiet_end: Optional[str] = None


class AvatarIn(BaseModel):
    avatar_id: Optional[str] = None
    avatar_b64: Optional[str] = None  # base64 image data


from fastapi.responses import StreamingResponse
import io
import csv


# ----- Phase 4: History, Edit, Wrapped, Export -----
@api.put("/water/log/{log_id}")
async def edit_water_log(log_id: str, payload: WaterLogEditIn, user: dict = Depends(get_current_user)):
    res = await db.water_logs.update_one(
        {"id": log_id, "user_id": user["id"]},
        {"$set": {"amount_ml": payload.amount_ml}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Registro não encontrado")
    return {"ok": True}


@api.get("/history/week")
async def history_week(week_offset: int = 0, user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    monday = (now.date() - timedelta(days=now.weekday() + 7 * week_offset))
    start = datetime.combine(monday, datetime.min.time(), tzinfo=timezone.utc)
    end = start + timedelta(days=7)
    by_day = await aggregate_logs_by_day(user["id"], start, end)
    goal = user.get("daily_goal_ml", 2000)
    days = []
    for i in range(7):
        d = (monday + timedelta(days=i)).isoformat()
        ml = by_day.get(d, 0)
        days.append({"date": d, "total_ml": ml, "goal_ml": goal, "percent": min(100, int((ml / goal) * 100)) if goal else 0})
    # previous week
    prev_start = start - timedelta(days=7)
    prev = await aggregate_logs_by_day(user["id"], prev_start, start)
    total_now = sum(d["total_ml"] for d in days)
    total_prev = sum(prev.values())
    pct_change = round(((total_now - total_prev) / total_prev) * 100) if total_prev else 0
    hits = sum(1 for d in days if d["total_ml"] >= goal)
    avg = total_now // 7 if total_now else 0
    best = max(days, key=lambda d: d["total_ml"], default=None)
    return {
        "week_start": monday.isoformat(),
        "days": days,
        "total_ml": total_now,
        "average_ml": avg,
        "goal_hits": hits,
        "best_day": best,
        "pct_change_vs_prev": pct_change,
    }


@api.get("/history/month")
async def history_month(year: int, month: int, user: dict = Depends(get_current_user)):
    if month < 1 or month > 12:
        raise HTTPException(status_code=400, detail="month inválido")
    start = datetime(year, month, 1, tzinfo=timezone.utc)
    if month == 12:
        end = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
    else:
        end = datetime(year, month + 1, 1, tzinfo=timezone.utc)
    by_day = await aggregate_logs_by_day(user["id"], start, end)
    goal = user.get("daily_goal_ml", 2000)
    days = []
    cur = start.date()
    while cur < end.date():
        ml = by_day.get(cur.isoformat(), 0)
        status = "none" if ml == 0 else "full" if ml >= goal else "partial" if ml >= goal * 0.5 else "low"
        days.append({"date": cur.isoformat(), "total_ml": ml, "status": status})
        cur += timedelta(days=1)
    hits = sum(1 for d in days if d["status"] == "full")
    total = sum(d["total_ml"] for d in days)
    return {"year": year, "month": month, "days": days, "goal_hits": hits, "total_ml": total, "goal_ml": goal}


@api.get("/history/year")
async def history_year(year: int, user: dict = Depends(get_current_user)):
    start = datetime(year, 1, 1, tzinfo=timezone.utc)
    end = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
    by_day = await aggregate_logs_by_day(user["id"], start, end)
    goal = user.get("daily_goal_ml", 2000)
    cells = []
    cur = start.date()
    while cur < end.date():
        ml = by_day.get(cur.isoformat(), 0)
        # intensity 0..4
        ratio = ml / goal if goal else 0
        intensity = 0 if ml == 0 else 1 if ratio < 0.5 else 2 if ratio < 0.8 else 3 if ratio < 1 else 4
        cells.append({"date": cur.isoformat(), "total_ml": ml, "intensity": intensity})
        cur += timedelta(days=1)
    total = sum(c["total_ml"] for c in cells)
    hits = sum(1 for c in cells if c["intensity"] == 4)
    # best month
    by_month: dict = {}
    for c in cells:
        m = c["date"][:7]
        by_month[m] = by_month.get(m, 0) + c["total_ml"]
    best_month = max(by_month.items(), key=lambda x: x[1], default=("", 0))
    return {"year": year, "cells": cells, "total_ml": total, "goal_hits": hits, "best_month": best_month[0], "best_month_ml": best_month[1]}


@api.get("/history/day")
async def history_day(date: str, user: dict = Depends(get_current_user)):
    try:
        d = datetime.fromisoformat(date).date()
    except Exception:
        raise HTTPException(status_code=400, detail="date inválida")
    start = datetime.combine(d, datetime.min.time(), tzinfo=timezone.utc)
    end = start + timedelta(days=1)
    logs = await db.water_logs.find(
        {"user_id": user["id"], "logged_at": {"$gte": start, "$lt": end}}, {"_id": 0}
    ).sort("logged_at", 1).to_list(length=200)
    total = sum(l["amount_ml"] for l in logs)
    goal = user.get("daily_goal_ml", 2000)
    return {
        "date": d.isoformat(),
        "total_ml": total,
        "goal_ml": goal,
        "logs": [{"id": l["id"], "amount_ml": l["amount_ml"], "logged_at": l["logged_at"]} for l in logs],
    }


@api.get("/wrapped/weekly")
async def wrapped_weekly(user: dict = Depends(get_current_user)):
    """Spotify Wrapped style summary for last completed week."""
    now = datetime.now(timezone.utc)
    monday_this = now.date() - timedelta(days=now.weekday())
    monday_last = monday_this - timedelta(days=7)
    start = datetime.combine(monday_last, datetime.min.time(), tzinfo=timezone.utc)
    end = datetime.combine(monday_this, datetime.min.time(), tzinfo=timezone.utc)
    by_day = await aggregate_logs_by_day(user["id"], start, end)
    goal = user.get("daily_goal_ml", 2000)
    days = []
    for i in range(7):
        d = (monday_last + timedelta(days=i)).isoformat()
        days.append({"date": d, "total_ml": by_day.get(d, 0)})
    total = sum(d["total_ml"] for d in days)
    days_sorted = sorted(days, key=lambda x: x["total_ml"], reverse=True)
    top3 = days_sorted[:3]
    # previous week
    prev_start = start - timedelta(days=7)
    prev = await aggregate_logs_by_day(user["id"], prev_start, start)
    total_prev = sum(prev.values())
    pct_change = round(((total - total_prev) / total_prev) * 100) if total_prev else 0
    # missions completed last week
    missions_done = await db.user_missions.count_documents({
        "user_id": user["id"], "completed": True,
        "completed_at": {"$gte": start, "$lt": end},
    })
    achievements_done = await db.user_achievements.count_documents({
        "user_id": user["id"],
        "unlocked_at": {"$gte": start, "$lt": end},
    })
    # League position last week
    league = await db.league_members.find_one({"user_id": user["id"], "week_start": monday_last.isoformat()}, {"_id": 0})
    league_position = league.get("final_position") if league else None
    return {
        "week_start": monday_last.isoformat(),
        "total_ml": total,
        "pct_change_vs_prev": pct_change,
        "top3_days": top3,
        "missions_completed": missions_done,
        "achievements_unlocked": achievements_done,
        "league_position": league_position,
        "current_streak": user.get("current_streak", 0),
        "level": user.get("level", 1),
        "level_info": level_name(user.get("level", 1)),
        "name": user["name"],
    }


@api.get("/users/me/export")
async def export_me(user: dict = Depends(get_current_user)):
    logs = await db.water_logs.find({"user_id": user["id"]}, {"_id": 0}).sort("logged_at", 1).to_list(length=100000)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["id", "amount_ml", "logged_at"])
    for l in logs:
        w.writerow([l["id"], l["amount_ml"], l["logged_at"].isoformat() if hasattr(l["logged_at"], "isoformat") else l["logged_at"]])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="hydroquest_{user["username"]}.csv"'},
    )


@api.delete("/users/me")
async def delete_me(user: dict = Depends(get_current_user)):
    uid = user["id"]
    await db.users.delete_one({"id": uid})
    await db.water_logs.delete_many({"user_id": uid})
    await db.user_missions.delete_many({"user_id": uid})
    await db.user_achievements.delete_many({"user_id": uid})
    await db.league_members.delete_many({"user_id": uid})
    await db.friendships.delete_many({"$or": [{"requester_id": uid}, {"receiver_id": uid}]})
    await db.duels.delete_many({"$or": [{"challenger_id": uid}, {"opponent_id": uid}]})
    await db.notifications.delete_many({"user_id": uid})
    await db.push_tokens.delete_many({"user_id": uid})
    return {"ok": True}


@api.put("/users/me/notif")
async def update_notif_settings(payload: NotifSettingsIn, user: dict = Depends(get_current_user)):
    update = {k: v for k, v in payload.dict(exclude_unset=True).items() if v is not None}
    if update:
        await db.users.update_one({"id": user["id"]}, {"$set": update})
    return {"ok": True}


@api.put("/users/me/avatar")
async def update_avatar(payload: AvatarIn, user: dict = Depends(get_current_user)):
    update = {}
    if payload.avatar_id:
        await _avatar_check_unlock(payload.avatar_id, user)
        update["avatar_id"] = payload.avatar_id
    if payload.avatar_b64:
        update["avatar_b64"] = payload.avatar_b64[:300000]  # cap ~300kb
    if update:
        await db.users.update_one({"id": user["id"]}, {"$set": update})
    return {"ok": True}


# ===== Phase 5: Avatars, Themes, Weather, Group Challenges =====
AVATARS = [
    {"id": "drop", "label": "Gota", "icon": "💧", "unlock_type": "default", "unlock_value": None, "description": "Padrão"},
    {"id": "fish", "label": "Peixinho", "icon": "🐟", "unlock_type": "level", "unlock_value": 5, "description": "Chegue ao nível 5"},
    {"id": "shark", "label": "Tubarão", "icon": "🦈", "unlock_type": "level", "unlock_value": 10, "description": "Chegue ao nível 10"},
    {"id": "wave", "label": "Onda", "icon": "🌊", "unlock_type": "level", "unlock_value": 15, "description": "Chegue ao nível 15"},
    {"id": "whale", "label": "Baleia", "icon": "🐋", "unlock_type": "streak", "unlock_value": 30, "description": "Streak de 30 dias"},
    {"id": "starfish", "label": "Estrela-do-mar", "icon": "⭐", "unlock_type": "missions", "unlock_value": 100, "description": "Complete 100 missões"},
    {"id": "octopus", "label": "Polvo", "icon": "🐙", "unlock_type": "epic", "unlock_value": 5, "description": "5 conquistas épicas"},
    {"id": "king", "label": "Rei do Mar", "icon": "👑", "unlock_type": "league", "unlock_value": "lendaria", "description": "Liga Lendária"},
]
AVATAR_BY_ID = {a["id"]: a for a in AVATARS}

THEMES = [
    {"id": "green", "label": "Verde", "primary": "#22D3A5", "unlock_type": "default", "unlock_value": None, "description": "Padrão"},
    {"id": "blue", "label": "Azul Oceano", "primary": "#3B82F6", "unlock_type": "level", "unlock_value": 12, "description": "Chegue ao nível 12"},
    {"id": "purple", "label": "Roxo Galáxia", "primary": "#A855F7", "unlock_type": "level", "unlock_value": 20, "description": "Chegue ao nível 20"},
    {"id": "gold", "label": "Dourado Lendário", "primary": "#F59E0B", "unlock_type": "league", "unlock_value": "lendaria", "description": "Liga Lendária"},
]
THEME_BY_ID = {t["id"]: t for t in THEMES}


async def compute_user_unlocks(user: dict) -> dict:
    """Aggregate metrics used to gate avatar/theme unlocks."""
    uid = user["id"]
    missions_completed = await db.user_missions.count_documents({"user_id": uid, "completed": True})
    user_achs = await db.user_achievements.find({"user_id": uid}, {"_id": 0}).to_list(length=200)
    epic_count = 0
    for ua in user_achs:
        spec = ACH_BY_ID.get(ua.get("achievement_id"))
        if spec and spec.get("rarity") in ("epic", "legendary"):
            epic_count += 1
    # highest league ever entered
    leagues = await db.league_members.find({"user_id": uid}, {"_id": 0, "league": 1}).to_list(length=500)
    max_idx = -1
    max_league = "bronze"
    for lm in leagues:
        idx = league_index(lm.get("league", "bronze"))
        if idx > max_idx:
            max_idx = idx
            max_league = lm.get("league", "bronze")
    return {
        "level": user.get("level", 1),
        "longest_streak": user.get("longest_streak", 0),
        "missions_completed": missions_completed,
        "epic_achievements": epic_count,
        "max_league": max_league,
    }


def is_unlocked(item: dict, metrics: dict) -> bool:
    t = item.get("unlock_type")
    v = item.get("unlock_value")
    if t == "default":
        return True
    if t == "level":
        return metrics["level"] >= int(v)
    if t == "streak":
        return metrics["longest_streak"] >= int(v)
    if t == "missions":
        return metrics["missions_completed"] >= int(v)
    if t == "epic":
        return metrics["epic_achievements"] >= int(v)
    if t == "league":
        return league_index(metrics["max_league"]) >= league_index(v)
    return False


# ----- Avatars & Themes endpoints -----
@api.get("/avatars")
async def list_avatars(user: dict = Depends(get_current_user)):
    metrics = await compute_user_unlocks(user)
    out = []
    selected = user.get("avatar_id", "drop")
    for a in AVATARS:
        out.append({**a, "unlocked": is_unlocked(a, metrics), "selected": a["id"] == selected})
    return {"avatars": out, "metrics": metrics}


@api.get("/themes")
async def list_themes(user: dict = Depends(get_current_user)):
    metrics = await compute_user_unlocks(user)
    out = []
    selected = user.get("color_theme", "green")
    for t in THEMES:
        out.append({**t, "unlocked": is_unlocked(t, metrics), "selected": t["id"] == selected})
    return {"themes": out, "metrics": metrics}


class ColorThemeIn(BaseModel):
    color_theme: str = Field(pattern="^(green|blue|purple|gold)$")


@api.put("/users/me/color-theme")
async def select_color_theme(payload: ColorThemeIn, user: dict = Depends(get_current_user)):
    theme = THEME_BY_ID.get(payload.color_theme)
    if not theme:
        raise HTTPException(status_code=404, detail="Tema não existe")
    metrics = await compute_user_unlocks(user)
    if not is_unlocked(theme, metrics):
        raise HTTPException(status_code=403, detail="Tema bloqueado")
    await db.users.update_one({"id": user["id"]}, {"$set": {"color_theme": payload.color_theme}})
    return {"ok": True, "color_theme": payload.color_theme}


# Keep avatar update but enforce unlock when avatar_id is in catalog
async def _avatar_check_unlock(avatar_id: str, user: dict):
    spec = AVATAR_BY_ID.get(avatar_id)
    if not spec:
        return  # custom avatar id (e.g., user-uploaded id) — no gate
    metrics = await compute_user_unlocks(user)
    if not is_unlocked(spec, metrics):
        raise HTTPException(status_code=403, detail="Avatar bloqueado")


# ===== Phase 5: OpenWeatherMap integration =====
OPENWEATHER_API_KEY = os.environ.get("OPENWEATHER_API_KEY", "")
WEATHER_CACHE: dict = {}  # user_id -> {fetched_at, data}


def goal_factor_from_temp(temp: float) -> float:
    if temp >= 35:
        return 1.20
    if temp >= 31:
        return 1.15
    if temp >= 26:
        return 1.10
    if temp >= 20:
        return 1.05
    return 1.0


async def fetch_openweather(lat: Optional[float] = None, lon: Optional[float] = None, city: Optional[str] = None):
    if not OPENWEATHER_API_KEY:
        return None
    params = {"appid": OPENWEATHER_API_KEY, "units": "metric", "lang": "pt_br"}
    if lat is not None and lon is not None:
        params["lat"] = str(lat)
        params["lon"] = str(lon)
    elif city:
        params["q"] = city
    else:
        return None
    try:
        async with httpx.AsyncClient(timeout=8.0) as cli:
            r = await cli.get("https://api.openweathermap.org/data/2.5/weather", params=params)
            if r.status_code != 200:
                logger.info(f"openweather non-200 {r.status_code}: {r.text[:120]}")
                return None
            return r.json()
    except Exception as e:
        logger.warning(f"openweather error: {e}")
        return None


@api.get("/weather")
async def weather_today(
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    user: dict = Depends(get_current_user),
):
    """Weather + temperature-adjusted daily goal. Cached 1h per user."""
    now = datetime.now(timezone.utc)
    cached = WEATHER_CACHE.get(user["id"])
    if cached and (now - cached["fetched_at"]).total_seconds() < 3600 and lat is None:
        return cached["data"]

    data = None
    if lat is not None and lon is not None:
        data = await fetch_openweather(lat=lat, lon=lon)
        if data and data.get("name"):
            await db.users.update_one(
                {"id": user["id"]},
                {"$set": {"city": data["name"], "lat": lat, "lon": lon}},
            )
    if not data and user.get("lat") is not None and user.get("lon") is not None:
        data = await fetch_openweather(lat=user["lat"], lon=user["lon"])
    if not data and user.get("city"):
        data = await fetch_openweather(city=user["city"])

    if not data:
        return {"available": False}

    main = data.get("main") or {}
    weather_arr = data.get("weather") or []
    w0 = weather_arr[0] if weather_arr else {}
    temp = float(main.get("temp", 20))
    factor = goal_factor_from_temp(temp)
    base_goal = user.get("daily_goal_ml", 2000)
    adjusted = int(round(base_goal * factor))
    today_iso = now.date().isoformat()
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {
            "weather_adjusted_goal_ml": adjusted,
            "weather_adjusted_date": today_iso,
            "weather_temp": round(temp, 1),
            "weather_factor": factor,
        }},
    )
    result = {
        "available": True,
        "city": data.get("name") or user.get("city"),
        "temp": round(temp, 1),
        "feels_like": round(float(main.get("feels_like", temp)), 1),
        "humidity": int(main.get("humidity", 0)),
        "icon_code": w0.get("icon", "01d"),
        "description": w0.get("description", ""),
        "main": w0.get("main", "Clear"),
        "base_goal_ml": base_goal,
        "adjusted_goal_ml": adjusted,
        "goal_factor": factor,
        "is_hot": temp >= 26,
        "is_very_hot": temp >= 31,
    }
    WEATHER_CACHE[user["id"]] = {"fetched_at": now, "data": result}

    # Hot weather push: temp >= 30 & last log > 2h
    if temp >= 30:
        last = await db.water_logs.find_one(
            {"user_id": user["id"]}, {"_id": 0}, sort=[("logged_at", -1)]
        )
        last_dt = last.get("logged_at") if last else None
        if last_dt and last_dt.tzinfo is None:
            last_dt = last_dt.replace(tzinfo=timezone.utc)
        more_than_2h = (not last_dt) or (now - last_dt).total_seconds() > 7200
        last_hot = user.get("last_hot_push_date")
        if more_than_2h and last_hot != today_iso and not in_quiet_hours(user, now):
            tok = await db.push_tokens.find_one({"user_id": user["id"]}, {"_id": 0})
            if tok and tok.get("token"):
                title = "☀️ Tá quente!"
                body = f"{round(temp)}°C em {result['city']}! Seu corpo precisa de mais água. Beba agora 🥵"
                asyncio.create_task(send_expo_push(tok["token"], title, body, {"type": "hot_weather"}))
                await db.users.update_one(
                    {"id": user["id"]},
                    {"$set": {"last_hot_push_date": today_iso, "last_push_at": now}},
                )

    return result


# ===== Phase 5: Group Challenges =====
class GroupCreateIn(BaseModel):
    name: str = Field(min_length=2, max_length=40)
    duration_days: int = Field(ge=7, le=30)
    member_ids: List[str] = Field(default_factory=list)


class GroupJoinIn(BaseModel):
    invite_code: str = Field(min_length=4, max_length=12)


def gen_invite_code() -> str:
    import string
    chars = string.ascii_uppercase + string.digits
    return "HYDRO" + "".join(random.choice(chars) for _ in range(2))


async def serialize_group(g: dict, viewer_id: str) -> dict:
    members = await db.group_challenge_members.find(
        {"challenge_id": g["id"]}, {"_id": 0}
    ).to_list(length=200)
    member_ids = [m["user_id"] for m in members]
    users = await db.users.find({"id": {"$in": member_ids}}, {"_id": 0}).to_list(length=200)
    by_id = {u["id"]: u for u in users}
    members_out = []
    for m in sorted(members, key=lambda x: -x.get("total_ml_contributed", 0)):
        u = by_id.get(m["user_id"])
        if not u:
            continue
        members_out.append({
            "user_id": m["user_id"],
            "name": u.get("name"),
            "username": u.get("username"),
            "avatar_id": u.get("avatar_id", "drop"),
            "level": u.get("level", 1),
            "total_ml_contributed": m.get("total_ml_contributed", 0),
        })
    total = g.get("current_total_ml", 0)
    goal = g.get("goal_total_ml", 1)
    percent = min(100, int((total / goal) * 100)) if goal else 0
    now = datetime.now(timezone.utc)
    ends_at = g["ends_at"]
    if ends_at.tzinfo is None:
        ends_at = ends_at.replace(tzinfo=timezone.utc)
    days_left = max(0, int((ends_at - now).total_seconds() // 86400))
    hours_left = max(0, int((ends_at - now).total_seconds() // 3600))
    my_member = next((m for m in members_out if m["user_id"] == viewer_id), None)
    return {
        "id": g["id"],
        "name": g["name"],
        "creator_id": g["creator_id"],
        "goal_total_ml": goal,
        "duration_days": g["duration_days"],
        "started_at": g["started_at"],
        "ends_at": g["ends_at"],
        "status": g["status"],
        "current_total_ml": total,
        "percent": percent,
        "invite_code": g["invite_code"],
        "days_left": days_left,
        "hours_left": hours_left,
        "members": members_out,
        "my_contribution_ml": my_member["total_ml_contributed"] if my_member else 0,
        "my_contribution_percent": (
            int((my_member["total_ml_contributed"] / total) * 100)
            if my_member and total > 0 else 0
        ),
    }


async def maybe_finalize_group(g: dict):
    """Mark group won/finished when goal hit or ends_at passed."""
    if g.get("status") != "active":
        return g
    now = datetime.now(timezone.utc)
    total = g.get("current_total_ml", 0)
    goal = g.get("goal_total_ml", 1)
    ends_at = g["ends_at"]
    if ends_at.tzinfo is None:
        ends_at = ends_at.replace(tzinfo=timezone.utc)
    if total >= goal:
        await db.group_challenges.update_one(
            {"id": g["id"]}, {"$set": {"status": "won", "finished_at": now}}
        )
        g["status"] = "won"
        # award XP to all members
        members = await db.group_challenge_members.find({"challenge_id": g["id"]}, {"_id": 0}).to_list(200)
        for m in members:
            uid = m["user_id"]
            await db.users.update_one({"id": uid}, {"$inc": {"xp_total": 400}})
            await db.user_achievements.update_one(
                {"user_id": uid, "achievement_id": "team_player"},
                {"$setOnInsert": {"user_id": uid, "achievement_id": "team_player", "unlocked_at": now}},
                upsert=True,
            )
            asyncio.create_task(create_notification(
                uid, "group_won",
                f"🏆 Meta de grupo conquistada!",
                f"Vocês bateram a meta de {goal // 1000}L em '{g['name']}'! +400 XP",
                {"group_id": g["id"]},
            ))
    elif now >= ends_at:
        await db.group_challenges.update_one(
            {"id": g["id"]}, {"$set": {"status": "lost", "finished_at": now}}
        )
        g["status"] = "lost"
        members = await db.group_challenge_members.find({"challenge_id": g["id"]}, {"_id": 0}).to_list(200)
        for m in members:
            asyncio.create_task(create_notification(
                m["user_id"], "group_lost",
                "Desafio encerrado",
                f"O grupo '{g['name']}' fechou em {int((total / goal) * 100)}%. Bora pro próximo? 💪",
                {"group_id": g["id"]},
            ))
    return g


@api.post("/groups/create")
async def groups_create(payload: GroupCreateIn, user: dict = Depends(get_current_user)):
    member_ids = list({*payload.member_ids, user["id"]})
    members_users = await db.users.find({"id": {"$in": member_ids}}, {"_id": 0}).to_list(length=50)
    if len(members_users) < 1:
        raise HTTPException(status_code=400, detail="Membros inválidos")
    # Goal = sum of daily goals * duration
    goal_total = sum(u.get("daily_goal_ml", 2000) for u in members_users) * payload.duration_days
    now = datetime.now(timezone.utc)
    ends = now + timedelta(days=payload.duration_days)
    # Unique invite code
    for _ in range(8):
        code = gen_invite_code()
        if not await db.group_challenges.find_one({"invite_code": code}):
            break
    else:
        code = gen_invite_code() + str(uuid.uuid4().hex[:2]).upper()
    g_id = str(uuid.uuid4())
    g_doc = {
        "id": g_id,
        "name": payload.name.strip(),
        "creator_id": user["id"],
        "goal_total_ml": goal_total,
        "duration_days": payload.duration_days,
        "started_at": now,
        "ends_at": ends,
        "status": "active",
        "current_total_ml": 0,
        "invite_code": code,
        "created_at": now,
    }
    await db.group_challenges.insert_one(g_doc)
    for uid in member_ids:
        await db.group_challenge_members.insert_one({
            "id": str(uuid.uuid4()),
            "challenge_id": g_id,
            "user_id": uid,
            "joined_at": now,
            "total_ml_contributed": 0,
        })
        if uid != user["id"]:
            asyncio.create_task(create_notification(
                uid, "group_invite",
                f"💪 {user['name']} criou um desafio em grupo!",
                f"Junte-se ao '{payload.name}' — meta de {goal_total // 1000}L em {payload.duration_days} dias.",
                {"group_id": g_id},
            ))
    return await serialize_group(g_doc, user["id"])


@api.post("/groups/join")
async def groups_join(payload: GroupJoinIn, user: dict = Depends(get_current_user)):
    g = await db.group_challenges.find_one(
        {"invite_code": payload.invite_code.upper(), "status": "active"}, {"_id": 0}
    )
    if not g:
        raise HTTPException(status_code=404, detail="Código inválido ou desafio encerrado")
    existing = await db.group_challenge_members.find_one(
        {"challenge_id": g["id"], "user_id": user["id"]}, {"_id": 0}
    )
    if existing:
        return await serialize_group(g, user["id"])
    now = datetime.now(timezone.utc)
    await db.group_challenge_members.insert_one({
        "id": str(uuid.uuid4()),
        "challenge_id": g["id"],
        "user_id": user["id"],
        "joined_at": now,
        "total_ml_contributed": 0,
    })
    # Notify creator
    asyncio.create_task(create_notification(
        g["creator_id"], "group_member_joined",
        f"🎉 {user['name']} entrou no grupo!",
        f"Mais um aliado em '{g['name']}'.",
        {"group_id": g["id"]},
    ))
    return await serialize_group(g, user["id"])


@api.get("/groups/mine")
async def groups_mine(user: dict = Depends(get_current_user)):
    rows = await db.group_challenge_members.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).to_list(length=50)
    out = []
    for r in rows:
        g = await db.group_challenges.find_one({"id": r["challenge_id"]}, {"_id": 0})
        if g:
            g = await maybe_finalize_group(g)
            out.append(await serialize_group(g, user["id"]))
    out.sort(key=lambda x: 0 if x["status"] == "active" else 1)
    return {"groups": out}


@api.get("/groups/{group_id}")
async def groups_detail(group_id: str, user: dict = Depends(get_current_user)):
    g = await db.group_challenges.find_one({"id": group_id}, {"_id": 0})
    if not g:
        raise HTTPException(status_code=404, detail="Grupo não encontrado")
    member = await db.group_challenge_members.find_one(
        {"challenge_id": group_id, "user_id": user["id"]}, {"_id": 0}
    )
    if not member:
        raise HTTPException(status_code=403, detail="Você não faz parte deste grupo")
    g = await maybe_finalize_group(g)
    return await serialize_group(g, user["id"])


@api.delete("/groups/{group_id}/leave")
async def groups_leave(group_id: str, user: dict = Depends(get_current_user)):
    g = await db.group_challenges.find_one({"id": group_id}, {"_id": 0})
    if not g:
        raise HTTPException(status_code=404, detail="Grupo não encontrado")
    if g["creator_id"] == user["id"]:
        # Cancel for everyone
        await db.group_challenges.update_one(
            {"id": group_id}, {"$set": {"status": "cancelled", "finished_at": datetime.now(timezone.utc)}}
        )
        return {"ok": True, "cancelled": True}
    await db.group_challenge_members.delete_one(
        {"challenge_id": group_id, "user_id": user["id"]}
    )
    return {"ok": True, "left": True}


@api.get("/groups/{group_id}/feed")
async def groups_feed(group_id: str, user: dict = Depends(get_current_user)):
    member = await db.group_challenge_members.find_one(
        {"challenge_id": group_id, "user_id": user["id"]}, {"_id": 0}
    )
    if not member:
        raise HTTPException(status_code=403, detail="Sem acesso")
    events = await db.group_challenge_events.find(
        {"group_id": group_id}, {"_id": 0}
    ).sort("created_at", -1).to_list(length=50)
    return {"events": events}


async def credit_water_to_active_groups(user: dict, amount_ml: int, log_ts: datetime):
    """Distribute ml across all active groups the user belongs to."""
    rows = await db.group_challenge_members.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).to_list(length=20)
    for r in rows:
        g = await db.group_challenges.find_one(
            {"id": r["challenge_id"], "status": "active"}, {"_id": 0}
        )
        if not g:
            continue
        # Only count if log within started..ends
        ends = g["ends_at"]
        if ends.tzinfo is None:
            ends = ends.replace(tzinfo=timezone.utc)
        if log_ts > ends:
            continue
        prev_total = g.get("current_total_ml", 0)
        new_total = prev_total + amount_ml
        goal = g.get("goal_total_ml", 1)
        await db.group_challenge_members.update_one(
            {"challenge_id": g["id"], "user_id": user["id"]},
            {"$inc": {"total_ml_contributed": amount_ml}},
        )
        await db.group_challenges.update_one(
            {"id": g["id"]}, {"$inc": {"current_total_ml": amount_ml}}
        )
        await db.group_challenge_events.insert_one({
            "id": str(uuid.uuid4()),
            "group_id": g["id"],
            "user_id": user["id"],
            "user_name": user.get("name"),
            "type": "log",
            "amount_ml": amount_ml,
            "message": f"{user.get('name')} bebeu {amount_ml}ml",
            "created_at": log_ts,
        })
        # Milestones
        prev_pct = int((prev_total / goal) * 100) if goal else 0
        new_pct = int((new_total / goal) * 100) if goal else 0
        for milestone in (50, 80, 100):
            if prev_pct < milestone <= new_pct:
                members = await db.group_challenge_members.find(
                    {"challenge_id": g["id"]}, {"_id": 0}
                ).to_list(50)
                if milestone == 100:
                    g["current_total_ml"] = new_total
                    await maybe_finalize_group(g)
                else:
                    for m in members:
                        asyncio.create_task(create_notification(
                            m["user_id"], "group_milestone",
                            f"🎯 {milestone}%!",
                            f"O grupo '{g['name']}' passou dos {milestone}% da meta!",
                            {"group_id": g["id"]},
                        ))



@api.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = Query(...)):
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload["sub"]
    except Exception:
        await websocket.close(code=4401)
        return
    await manager.connect(user_id, websocket)
    try:
        while True:
            await websocket.receive_text()  # keep-alive ping
    except WebSocketDisconnect:
        manager.disconnect(user_id, websocket)
    except Exception:
        manager.disconnect(user_id, websocket)


# ---------- App Setup ----------
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.users.create_index("username")
    await db.water_logs.create_index([("user_id", 1), ("logged_at", -1)])
    await db.user_missions.create_index([("user_id", 1), ("mission_type", 1), ("assigned_date", 1)])
    await db.user_missions.create_index([("user_id", 1), ("week_start", 1)])
    await db.user_achievements.create_index([("user_id", 1), ("achievement_id", 1)], unique=True)
    await db.league_members.create_index([("user_id", 1), ("week_start", 1)], unique=True)
    await db.friendships.create_index([("requester_id", 1), ("receiver_id", 1)], unique=True)
    await db.friendships.create_index([("receiver_id", 1), ("status", 1)])
    await db.duels.create_index([("challenger_id", 1), ("status", 1)])
    await db.duels.create_index([("opponent_id", 1), ("status", 1)])
    await db.notifications.create_index([("user_id", 1), ("created_at", -1)])
    await db.push_tokens.create_index("user_id", unique=True)
    await db.group_challenges.create_index("invite_code", unique=True)
    await db.group_challenges.create_index([("status", 1), ("ends_at", 1)])
    await db.group_challenge_members.create_index([("user_id", 1)])
    await db.group_challenge_members.create_index([("challenge_id", 1), ("user_id", 1)], unique=True)
    await db.group_challenge_events.create_index([("group_id", 1), ("created_at", -1)])
    asyncio.create_task(smart_push_loop())
    logger.info("HydroQuest API ready (Phase 5)")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
