from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import uuid
import logging
import bcrypt
import jwt
from datetime import datetime, timedelta, timezone, date
from typing import Optional, List

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

# ---------- Config ----------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_DAYS = 30  # mobile-friendly long-lived token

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
    # after level 10: each level requires 1500 XP additional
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


class WaterLogIn(BaseModel):
    amount_ml: int = Field(gt=0, le=5000)


class WaterLogOut(BaseModel):
    id: str
    amount_ml: int
    logged_at: datetime


class WaterLogResponse(BaseModel):
    log: WaterLogOut
    user: UserOut
    xp_gained: int
    leveled_up: bool
    goal_reached: bool


# ---------- Serialization ----------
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
        # fallback to cookie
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


# ---------- Streak / XP Logic ----------
async def recompute_today_progress(user: dict):
    """Returns total_ml_today and percent_today using user's local date in UTC."""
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
    """If user just reached goal today and hadn't already, update streak."""
    today = datetime.now(timezone.utc).date().isoformat()
    if user.get("last_goal_date") == today:
        return user  # already counted

    if not hit_goal_today_now:
        return user

    yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
    last = user.get("last_goal_date")
    if last == yesterday:
        new_streak = user.get("current_streak", 0) + 1
    else:
        new_streak = 1
    longest = max(user.get("longest_streak", 0), new_streak)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"current_streak": new_streak, "longest_streak": longest, "last_goal_date": today}},
    )
    user["current_streak"] = new_streak
    user["longest_streak"] = longest
    user["last_goal_date"] = today
    return user


# ---------- Routes ----------
@api.get("/")
async def root():
    return {"message": "HydroQuest API", "version": "1.0"}


# ----- Auth -----
@api.post("/auth/register", response_model=AuthOut)
async def register(payload: RegisterIn):
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="E-mail já cadastrado")

    user_id = str(uuid.uuid4())
    # generate username from name with random suffix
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
    # Auto-recalculate goal if weight or activity changed and daily_goal_ml not in payload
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
    await db.users.update_one({"id": user["id"]}, {"$set": update})
    user.update(update)
    return serialize_user(user)


# ----- Water Logging -----
@api.post("/water/log", response_model=WaterLogResponse)
async def log_water(payload: WaterLogIn, user: dict = Depends(get_current_user)):
    if not user.get("onboarded"):
        raise HTTPException(status_code=400, detail="Complete o onboarding primeiro")

    log_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    log_doc = {
        "id": log_id,
        "user_id": user["id"],
        "amount_ml": payload.amount_ml,
        "logged_at": now,
    }
    await db.water_logs.insert_one(log_doc)

    # Today's totals BEFORE this log
    total_before, _ = await recompute_today_progress(user)
    total_before -= payload.amount_ml  # we already inserted; subtract back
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
    leveled_up = new_level > old_level

    set_doc = {"xp_total": new_xp, "level": new_level}
    if crossed_50:
        set_doc["last_50_date"] = today_str
    if crossed_100:
        set_doc["last_100_date"] = today_str
    await db.users.update_one({"id": user["id"]}, {"$set": set_doc})
    user.update(set_doc)

    if crossed_100:
        user = await update_streak(user, True)

    return {
        "log": {"id": log_id, "amount_ml": payload.amount_ml, "logged_at": now},
        "user": serialize_user(user),
        "xp_gained": xp_gained,
        "leveled_up": leveled_up,
        "goal_reached": total_after >= goal,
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
        "logs": [
            {"id": l["id"], "amount_ml": l["amount_ml"], "logged_at": l["logged_at"]}
            for l in logs_sorted
        ],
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
    cursor = db.water_logs.find(
        {"user_id": user["id"], "logged_at": {"$gte": start}}, {"_id": 0}
    )
    logs = await cursor.to_list(length=10000)
    by_day = {}
    for l in logs:
        day = l["logged_at"].date().isoformat()
        by_day.setdefault(day, 0)
        by_day[day] += l["amount_ml"]
    return {"days": [{"date": d, "total_ml": v} for d, v in sorted(by_day.items())]}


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
    await db.water_logs.create_index([("user_id", 1), ("logged_at", -1)])
    logger.info("HydroQuest API ready")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
