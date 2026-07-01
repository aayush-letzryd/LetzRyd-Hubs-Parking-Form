import os
import psycopg2
from psycopg2 import pool
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Any
import logging

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="LetzRyd Partner Hubs API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────────────────────────────────────
# Connection Pool
# ─────────────────────────────────────────────────────────
try:
    postgreSQL_pool = psycopg2.pool.SimpleConnectionPool(
        1, 20,
        user=os.environ.get("DB_USER", "postgres"),
        password=os.environ.get("DB_PASS", r"8S5]U3@L^Xz)\FH}"),
        host=os.environ.get("DB_HOST", "35.200.196.113"),
        port=os.environ.get("DB_PORT", "5432"),
        database=os.environ.get("DB_NAME", "postgres")
    )
    if postgreSQL_pool:
        print("[OK] Connection pool created successfully")
except (Exception, psycopg2.DatabaseError) as error:
    print("[ERROR] Error connecting to PostgreSQL:", error)

# ─────────────────────────────────────────────────────────
# Startup — Tables + Seed Data
# ─────────────────────────────────────────────────────────
@app.on_event("startup")
def startup_event():
    conn = postgreSQL_pool.getconn()
    try:
        cur = conn.cursor()
        
        # ── cities ──────────────────────────────────────
        cur.execute("CREATE TABLE IF NOT EXISTS cities (id SERIAL PRIMARY KEY, name VARCHAR(255) NOT NULL UNIQUE);")
        cur.execute("SELECT COUNT(*) FROM cities;")
        if cur.fetchone()[0] == 0:
            cur.execute("INSERT INTO cities (name) VALUES ('Hyderabad'), ('Bangalore'), ('Mumbai'), ('Chennai'), ('Delhi') ON CONFLICT (name) DO NOTHING;")
            print("[OK] Cities seeded")

        # ── hubs_parking ───────────────────────────
        cur.execute("""
            CREATE TABLE IF NOT EXISTS hubs_parking (
                id SERIAL PRIMARY KEY,
                hub_name VARCHAR(255),
                city_name VARCHAR(100),
                address TEXT,
                pincode VARCHAR(20),
                facility_type VARCHAR(100),
                total_capacity VARCHAR(50),
                ev_charging VARCHAR(10),
                security_cctv VARCHAR(10),
                hub_manager VARCHAR(255),
                manager_phone VARCHAR(50),
                operating_hours VARCHAR(100),
                hub_photo TEXT,
                is_migrated BOOLEAN NULL,
                created_at TIMESTAMP DEFAULT NOW()
            );
        """)
        conn.commit()
        cur.close()
        print("[OK] Database setup complete - hubs_parking table ready")
    except Exception as e:
        print(f"[ERROR] Startup error: {e}")
        conn.rollback()
    finally:
        postgreSQL_pool.putconn(conn)

# ─────────────────────────────────────────────────────────
# Models
# ─────────────────────────────────────────────────────────
class HubData(BaseModel):
    hub_name: str
    city_name: str
    address: str
    pincode: str
    facility_type: str
    total_capacity: str
    ev_charging: Optional[str] = None
    security_cctv: Optional[str] = None
    hub_manager: Optional[str] = None
    manager_phone: Optional[str] = None
    operating_hours: Optional[str] = None
    hub_photo: Optional[Any] = None

def extract_image(val: Any) -> Optional[str]:
    if val is None: return None
    if isinstance(val, list) and len(val) > 0:
        first = val[0]
        return first.get("content") if isinstance(first, dict) else str(first)
    return val if isinstance(val, str) and val.startswith("data:") else None

# ─────────────────────────────────────────────────────────
# Cities API
# ─────────────────────────────────────────────────────────
@app.get("/api/cities")
def get_all_cities():
    conn = postgreSQL_pool.getconn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT id, name FROM cities ORDER BY id;")
        return [{"value": r[1], "text": r[1]} for r in cur.fetchall()]
    except Exception as e:
        logger.error(f"Error: {e}")
        return [] 
    finally:
        postgreSQL_pool.putconn(conn)

# ─────────────────────────────────────────────────────────
# Hub API: List
# ─────────────────────────────────────────────────────────
@app.get("/api/hub")
def get_all_hubs():
    conn = postgreSQL_pool.getconn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM hubs_parking ORDER BY id DESC;")
        cols = [d[0] for d in cur.description]
        result = [dict(zip(cols, row)) for row in cur.fetchall()]
        return result
    finally:
        postgreSQL_pool.putconn(conn)

# ─────────────────────────────────────────────────────────
# Hub API: Single
# ─────────────────────────────────────────────────────────
@app.get("/api/hub/{id}")
def get_hub(id: int):
    conn = postgreSQL_pool.getconn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM hubs_parking WHERE id = %s;", (id,))
        r = cur.fetchone()
        if not r: raise HTTPException(status_code=404, detail="Record not found")
        cols = [d[0] for d in cur.description]
        return dict(zip(cols, r))
    finally:
        postgreSQL_pool.putconn(conn)

# ─────────────────────────────────────────────────────────
# Hub API: Create
# ─────────────────────────────────────────────────────────
@app.post("/api/hub")
def create_hub(data: HubData):
    conn = postgreSQL_pool.getconn()
    try:
        cur = conn.cursor()
        cur.execute("""
            INSERT INTO hubs_parking (
                hub_name, city_name, address, pincode, 
                facility_type, total_capacity, ev_charging, security_cctv, 
                hub_manager, manager_phone, operating_hours, hub_photo
            ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
            RETURNING id;
        """, (
            data.hub_name, data.city_name, data.address, data.pincode,
            data.facility_type, data.total_capacity, data.ev_charging, data.security_cctv,
            data.hub_manager, data.manager_phone, data.operating_hours, extract_image(data.hub_photo)
        ))
        new_id = cur.fetchone()[0]
        conn.commit()
        return {"success": True, "id": new_id}
    finally:
        postgreSQL_pool.putconn(conn)

# ─────────────────────────────────────────────────────────
#// Update/Put API (Standard requirement)
# ─────────────────────────────────────────────────────────
@app.put("/api/hub/{id}")
def update_hub(id: int, data: HubData):
    conn = postgreSQL_pool.getconn()
    try:
        cur = conn.cursor()
        cur.execute("""
            UPDATE hubs_parking SET 
                hub_name=%s, city_name=%s, address=%s, pincode=%s, 
                facility_type=%s, total_capacity=%s, ev_charging=%s, security_cctv=%s, 
                hub_manager=%s, manager_phone=%s, operating_hours=%s, hub_photo=%s
            WHERE id = %s;
        """, (
            data.hub_name, data.city_name, data.address, data.pincode,
            data.facility_type, data.total_capacity, data.ev_charging, data.security_cctv,
            data.hub_manager, data.manager_phone, data.operating_hours, extract_image(data.hub_photo),
            id
        ))
        conn.commit()
        return {"success": True}
    finally:
        postgreSQL_pool.putconn(conn)

# ─────────────────────────────────────────────────────────
# Static files
# ─────────────────────────────────────────────────────────
app.mount("/", StaticFiles(directory=".", html=True), name="static")