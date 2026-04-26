from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import User, Sale, Expense, Inventory
from datetime import date, datetime, timedelta
from sqlalchemy import text
from werkzeug.security import generate_password_hash
import platform, sys, time, json, secrets, threading
from collections import deque

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")

START_TIME = time.time()

# ── In-memory API metrics (last 500 requests to admin endpoints) ─────────
_metrics_lock = threading.Lock()
_api_log       = deque(maxlen=500)   # (ts, endpoint, status_code, duration_ms)

@admin_bp.before_request
def _mark_start():
    request._start_ms = time.time()

@admin_bp.after_request
def _record_metrics(response):
    t   = getattr(request, '_start_ms', None)
    dur = round((time.time() - t) * 1000) if t else 0
    ep  = request.endpoint or 'unknown'
    with _metrics_lock:
        _api_log.append((time.time(), ep, response.status_code, dur))
    return response

# ── Lazy table creation for config/category tables ───────────────────────
_tables_ready = False

def _ensure_tables():
    global _tables_ready
    if _tables_ready:
        return
    stmts = [
        """CREATE TABLE IF NOT EXISTS platform_config (
               key        VARCHAR(100) PRIMARY KEY,
               value      TEXT,
               updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
           )""",
        """CREATE TABLE IF NOT EXISTS expense_categories (
               id         SERIAL PRIMARY KEY,
               name       VARCHAR(100) UNIQUE NOT NULL,
               icon       VARCHAR(10)  DEFAULT '📦',
               is_active  BOOLEAN      DEFAULT true,
               created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
           )""",
        """CREATE TABLE IF NOT EXISTS inventory_units (
               id           SERIAL PRIMARY KEY,
               name         VARCHAR(50) UNIQUE NOT NULL,
               abbreviation VARCHAR(10),
               is_active    BOOLEAN    DEFAULT true
           )""",
    ]
    seed_cats  = [("Supplies","🛒"),("Rent","🏠"),("Transport","🚗"),("Marketing","📣"),
                  ("Utilities","💡"),("Food","🍱"),("Salaries","👷"),("Equipment","⚙️"),("Other","📌")]
    seed_units = [("Kilogram","kg"),("Gram","g"),("Litre","L"),("Millilitre","mL"),
                  ("Piece","pcs"),("Dozen","doz"),("Box","box"),("Bag","bag"),("Metre","m")]
    try:
        for s in stmts:
            db.session.execute(text(s))
        c = db.session.execute(text("SELECT COUNT(*) FROM expense_categories")).scalar()
        if not c:
            for name, icon in seed_cats:
                db.session.execute(text(
                    "INSERT INTO expense_categories (name,icon) VALUES (:n,:i) ON CONFLICT DO NOTHING"
                ), {"n": name, "i": icon})
        c = db.session.execute(text("SELECT COUNT(*) FROM inventory_units")).scalar()
        if not c:
            for name, abbr in seed_units:
                db.session.execute(text(
                    "INSERT INTO inventory_units (name,abbreviation) VALUES (:n,:a) ON CONFLICT DO NOTHING"
                ), {"n": name, "a": abbr})
        db.session.commit()
        _tables_ready = True
    except Exception:
        db.session.rollback()

# ── Auth guard ────────────────────────────────────────────────────────────
def require_admin():
    uid  = int(get_jwt_identity())
    user = User.query.get(uid)
    if not user or user.role != 'admin':
        return None, jsonify({"error": "Admin access required"}), 403
    return user, None, None


# ═══════════════════════════════════════════════════════════════════════════
# OVERVIEW STATS
# ═══════════════════════════════════════════════════════════════════════════
@admin_bp.route("/stats", methods=["GET"])
@jwt_required()
def admin_stats():
    user, err, code = require_admin()
    if err: return err, code

    total_users   = User.query.count()
    vendors       = User.query.filter_by(role='street_vendor').count()
    entrepreneurs = User.query.filter_by(role='solo_entrepreneur').count()
    admins        = User.query.filter_by(role='admin').count()

    week_ago      = date.today() - timedelta(days=7)
    new_this_week = User.query.filter(User.created_at >= week_ago).count()

    seven_ago  = date.today() - timedelta(days=7)
    thirty_ago = date.today() - timedelta(days=30)

    active_7d  = db.session.execute(
        text("SELECT COUNT(DISTINCT user_id) FROM sales WHERE transaction_date>=:d"), {"d": seven_ago}
    ).scalar() or 0
    active_30d = db.session.execute(
        text("SELECT COUNT(DISTINCT user_id) FROM sales WHERE transaction_date>=:d"), {"d": thirty_ago}
    ).scalar() or 0

    total_sales   = db.session.execute(text("SELECT COUNT(*) FROM sales")).scalar()
    total_exp_cnt = db.session.execute(text("SELECT COUNT(*) FROM expenses")).scalar()
    total_revenue = db.session.execute(text("SELECT COALESCE(SUM(total_revenue),0) FROM sales")).scalar()
    total_profit  = db.session.execute(text("SELECT COALESCE(SUM(profit),0) FROM sales")).scalar()

    daily_signups = []
    for i in range(6, -1, -1):
        d = date.today() - timedelta(days=i)
        daily_signups.append({"date": d.strftime("%a"),
                              "count": User.query.filter(db.func.date(User.created_at)==d).count()})

    return jsonify({
        "users": {
            "total": total_users, "vendors": vendors, "entrepreneurs": entrepreneurs,
            "admins": admins, "active_7d": int(active_7d), "active_30d": int(active_30d),
            "new_this_week": new_this_week,
        },
        "platform": {
            "total_sales": int(total_sales or 0), "total_expenses": int(total_exp_cnt or 0),
            "total_revenue": float(total_revenue or 0), "total_profit": float(total_profit or 0),
        },
        "daily_signups": daily_signups,
    })


# ═══════════════════════════════════════════════════════════════════════════
# USER MANAGEMENT
# ═══════════════════════════════════════════════════════════════════════════
@admin_bp.route("/users", methods=["GET"])
@jwt_required()
def list_users():
    user, err, code = require_admin()
    if err: return err, code

    search = request.args.get("search", "").strip()
    role   = request.args.get("role", "")
    page   = int(request.args.get("page", 1))
    per    = 20

    q = User.query
    if search:
        q = q.filter(db.or_(User.name.ilike(f"%{search}%"), User.email.ilike(f"%{search}%"),
                             User.business_name.ilike(f"%{search}%")))
    if role:
        q = q.filter_by(role=role)

    total = q.count()
    users = q.order_by(User.created_at.desc()).offset((page-1)*per).limit(per).all()

    result = []
    for u in users:
        revenue   = db.session.execute(text("SELECT COALESCE(SUM(total_revenue),0) FROM sales WHERE user_id=:uid"), {"uid":u.id}).scalar()
        last_sale = Sale.query.filter_by(user_id=u.id).order_by(Sale.transaction_date.desc()).first()
        result.append({
            "id": u.id, "name": u.name or "", "email": u.email,
            "business_name": u.business_name or "", "role": u.role,
            "created_at": u.created_at.isoformat() if u.created_at else None,
            "sales_count": Sale.query.filter_by(user_id=u.id).count(),
            "total_revenue": float(revenue or 0),
            "last_active": str(last_sale.transaction_date) if last_sale else None,
        })
    return jsonify({"users": result, "total": total, "page": page, "pages": (total+per-1)//per})


@admin_bp.route("/users", methods=["POST"])
@jwt_required()
def create_user():
    user, err, code = require_admin()
    if err: return err, code
    data = request.get_json()
    if User.query.filter_by(email=data["email"]).first():
        return jsonify({"error": "Email already exists"}), 400
    new_user = User(name=data.get("name",""), email=data["email"],
                    password_hash=generate_password_hash(data["password"]),
                    business_name=data.get("business_name",""),
                    role=data.get("role","street_vendor"), created_at=datetime.utcnow())
    db.session.add(new_user)
    db.session.commit()
    return jsonify({"message": "User created", "id": new_user.id}), 201


@admin_bp.route("/users/<int:uid>", methods=["PUT"])
@jwt_required()
def update_user(uid):
    user, err, code = require_admin()
    if err: return err, code
    target = User.query.get_or_404(uid)
    data   = request.get_json()
    if "name"          in data: target.name          = data["name"]
    if "email"         in data: target.email         = data["email"]
    if "business_name" in data: target.business_name = data["business_name"]
    if "role"          in data: target.role          = data["role"]
    if "password"      in data and data["password"]:
        target.password_hash = generate_password_hash(data["password"])
    db.session.commit()
    return jsonify({"message": "User updated"})


@admin_bp.route("/users/<int:uid>", methods=["DELETE"])
@jwt_required()
def delete_user(uid):
    user, err, code = require_admin()
    if err: return err, code
    target = User.query.get_or_404(uid)
    db.session.delete(target)
    db.session.commit()
    return jsonify({"message": "User deleted"})


@admin_bp.route("/users/<int:uid>/reset-password", methods=["PUT"])
@jwt_required()
def reset_user_password(uid):
    """Admin resets a user's password — returns temp password so admin can share it."""
    user, err, code = require_admin()
    if err: return err, code
    target  = User.query.get_or_404(uid)
    data    = request.get_json(silent=True) or {}
    new_pw  = data.get("new_password") or secrets.token_urlsafe(8)
    target.password_hash = generate_password_hash(new_pw)
    db.session.commit()
    return jsonify({"message": "Password reset", "temp_password": new_pw,
                    "note": "Share this with the user — they should change it on first login."})


# ═══════════════════════════════════════════════════════════════════════════
# ANALYTICS
# ═══════════════════════════════════════════════════════════════════════════
@admin_bp.route("/analytics", methods=["GET"])
@jwt_required()
def analytics():
    user, err, code = require_admin()
    if err: return err, code

    monthly = []
    for i in range(5, -1, -1):
        d   = (date.today().replace(day=1) - timedelta(days=i*28)).replace(day=1)
        end = date.today() if i==0 else ((d.replace(day=28)+timedelta(days=4)).replace(day=1)-timedelta(days=1))
        rev  = db.session.execute(text("SELECT COALESCE(SUM(total_revenue),0) FROM sales WHERE transaction_date BETWEEN :s AND :e"), {"s":d,"e":end}).scalar()
        prof = db.session.execute(text("SELECT COALESCE(SUM(profit),0) FROM sales WHERE transaction_date BETWEEN :s AND :e"), {"s":d,"e":end}).scalar()
        txns = db.session.execute(text("SELECT COUNT(*) FROM sales WHERE transaction_date BETWEEN :s AND :e"), {"s":d,"e":end}).scalar()
        monthly.append({"month":d.strftime("%b"),"revenue":float(rev or 0),"profit":float(prof or 0),"txns":int(txns or 0)})

    top_raw = db.session.execute(text("""
        SELECT u.id,u.name,u.email,u.business_name,u.role,
               COALESCE(SUM(s.total_revenue),0) as revenue,
               COALESCE(SUM(s.profit),0) as profit, COUNT(s.id) as txns
        FROM users u LEFT JOIN sales s ON s.user_id=u.id
        GROUP BY u.id,u.name,u.email,u.business_name,u.role
        ORDER BY revenue DESC LIMIT 10
    """)).fetchall()
    top_users = [{"id":r[0],"name":r[1] or r[2],"business":r[3] or "–","role":r[4],
                  "revenue":float(r[5]),"profit":float(r[6]),"txns":int(r[7])} for r in top_raw]

    exp_cats = db.session.execute(text(
        "SELECT category,COALESCE(SUM(amount),0) as total FROM expenses GROUP BY category ORDER BY total DESC LIMIT 8"
    )).fetchall()

    return jsonify({
        "monthly_trend":       monthly,
        "top_users":           top_users,
        "expense_by_category": [{"category":r[0],"amount":float(r[1])} for r in exp_cats],
    })


@admin_bp.route("/benchmarks", methods=["GET"])
@jwt_required()
def benchmarks():
    """Anonymized aggregate metrics by role for community benchmarking (IR Chapter 4)."""
    user, err, code = require_admin()
    if err: return err, code

    thirty_ago = date.today() - timedelta(days=30)
    rows = db.session.execute(text("""
        SELECT
            u.role,
            COUNT(DISTINCT u.id)                                          AS user_count,
            COALESCE(AVG(sub.revenue),0)                                  AS avg_revenue,
            COALESCE(AVG(sub.profit),0)                                   AS avg_profit,
            COALESCE(AVG(sub.txns),0)                                     AS avg_txns,
            COALESCE(AVG(sub.margin),0)                                   AS avg_margin,
            COALESCE(MAX(sub.revenue),0)                                  AS top_revenue,
            COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP
                     (ORDER BY sub.revenue),0)                            AS median_revenue
        FROM users u
        LEFT JOIN (
            SELECT user_id,
                   COALESCE(SUM(total_revenue),0) AS revenue,
                   COALESCE(SUM(profit),0)         AS profit,
                   COUNT(*)                        AS txns,
                   COALESCE(AVG(profit_margin),0)  AS margin
            FROM sales WHERE transaction_date >= :since
            GROUP BY user_id
        ) sub ON sub.user_id = u.id
        WHERE u.role IN ('street_vendor','solo_entrepreneur')
        GROUP BY u.role
    """), {"since": thirty_ago}).fetchall()

    result = [{"role":r[0],"user_count":int(r[1]),"avg_revenue":round(float(r[2]),2),
               "avg_profit":round(float(r[3]),2),"avg_txns":round(float(r[4]),1),
               "avg_margin_pct":round(float(r[5]),1),"top_revenue":round(float(r[6]),2),
               "median_revenue":round(float(r[7]),2)} for r in rows]
    return jsonify({"benchmarks": result, "period_days": 30})


@admin_bp.route("/feature-usage", methods=["GET"])
@jwt_required()
def feature_usage():
    user, err, code = require_admin()
    if err: return err, code

    period = request.args.get("period", "30")
    since  = date.today() - timedelta(days=int(period))
    try:
        rows = db.session.execute(text("""
            SELECT feature,COUNT(*) as cnt,COUNT(DISTINCT user_id) as users
            FROM feature_logs WHERE created_at::date>=:since GROUP BY feature ORDER BY cnt DESC
        """), {"since": since}).fetchall()
        total = sum(r[1] for r in rows)
        usage = [{"feature":r[0],"count":int(r[1]),"unique_users":int(r[2]),
                  "pct":round(r[1]/total*100,1) if total>0 else 0} for r in rows]
    except:
        usage = []
    return jsonify({"usage": usage, "period_days": int(period)})


# ═══════════════════════════════════════════════════════════════════════════
# SYSTEM HEALTH
# ═══════════════════════════════════════════════════════════════════════════
@admin_bp.route("/system", methods=["GET"])
@jwt_required()
def system_health():
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()

    uptime_secs = int(time.time() - START_TIME)
    h, rem      = divmod(uptime_secs, 3600)
    m, s        = divmod(rem, 60)
    uptime_str  = f"{h}h {m}m {s}s"

    table_stats = {}
    for t in ["users", "sales", "expenses", "inventory", "inventory_alerts"]:
        try:
            table_stats[t] = int(db.session.execute(text(f"SELECT COUNT(*) FROM {t}")).scalar() or 0)
        except:
            table_stats[t] = 0

    try:
        t0      = time.time()
        db_size = db.session.execute(text("SELECT pg_size_pretty(pg_database_size(current_database()))")).scalar()
        db_ms   = round((time.time()-t0)*1000, 1)
    except:
        db_size, db_ms = "N/A", 0

    today_sales = int(db.session.execute(
        text("SELECT COUNT(*) FROM sales WHERE transaction_date=:d"), {"d": date.today()}
    ).scalar() or 0)

    # AI service status
    ai_status, ai_model, ai_models = "offline", "N/A", []
    try:
        import requests as http_req
        r = http_req.get("http://localhost:11434/api/tags", timeout=2)
        if r.status_code == 200:
            ai_status  = "online"
            ai_models  = [m["name"] for m in r.json().get("models", [])]
    except:
        pass
    try:
        row = db.session.execute(text("SELECT value FROM platform_config WHERE key='ai_model'")).fetchone()
        ai_model = row[0] if row else (ai_models[0] if ai_models else "llama3.2")
    except:
        ai_model = "llama3.2"

    # In-memory API metrics (last hour)
    with _metrics_lock:
        snapshot = list(_api_log)
    recent    = [x for x in snapshot if time.time()-x[0] < 3600]
    times_ms  = [x[3] for x in recent if x[3] > 0]
    avg_ms    = round(sum(times_ms)/len(times_ms),1) if times_ms else 0
    max_ms    = max(times_ms) if times_ms else 0
    err_4xx   = sum(1 for x in recent if 400 <= x[2] < 500)
    err_5xx   = sum(1 for x in recent if x[2] >= 500)
    err_by_ep = {}
    for x in recent:
        if x[2] >= 400:
            ep = x[1].split('.')[-1]
            err_by_ep[ep] = err_by_ep.get(ep,0) + 1
    top_errors = sorted([{"endpoint":k,"count":v} for k,v in err_by_ep.items()], key=lambda x:-x["count"])[:5]

    return jsonify({
        "uptime": uptime_str, "python_version": sys.version.split()[0],
        "platform": platform.system(), "database_size": db_size,
        "db_response_ms": db_ms, "table_counts": table_stats, "today_sales": today_sales,
        "ai": {"status": ai_status, "active_model": ai_model, "available_models": ai_models},
        "api_metrics": {"requests_last_hour": len(recent), "avg_response_ms": avg_ms,
                        "max_response_ms": max_ms, "errors_4xx": err_4xx,
                        "errors_5xx": err_5xx, "top_errors": top_errors},
        "status": "healthy" if ai_status=="online" else "degraded",
    })


# ═══════════════════════════════════════════════════════════════════════════
# AI MODEL MANAGEMENT
# ═══════════════════════════════════════════════════════════════════════════
_DEFAULT_PROMPT = (
    "You are a helpful business advisor for small vendors and entrepreneurs in Nepal. "
    "Analyze the business data provided and give clear, actionable insights. "
    "Focus on practical advice that helps the vendor improve sales, reduce costs, and grow profit. "
    "Keep responses concise and easy to understand. "
    "When lang=ne, respond entirely in Nepali (Devanagari script)."
)

def _cfg_get(key, default=""):
    try:
        row = db.session.execute(text("SELECT value FROM platform_config WHERE key=:k"), {"k":key}).fetchone()
        return row[0] if row else default
    except:
        return default

def _cfg_set(key, value):
    db.session.execute(text("""
        INSERT INTO platform_config (key,value,updated_at) VALUES (:k,:v,NOW())
        ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=NOW()
    """), {"k":key, "v":value})


@admin_bp.route("/ai/config", methods=["GET"])
@jwt_required()
def get_ai_config():
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()

    available = []
    try:
        import requests as http_req
        r = http_req.get("http://localhost:11434/api/tags", timeout=2)
        if r.status_code == 200:
            available = [m["name"] for m in r.json().get("models",[])]
    except:
        pass

    return jsonify({
        "active_model":     _cfg_get("ai_model",  "llama3.2"),
        "system_prompt":    _cfg_get("ai_prompt", _DEFAULT_PROMPT),
        "available_models": available,
        "ollama_online":    len(available) > 0,
    })


@admin_bp.route("/ai/config", methods=["PUT"])
@jwt_required()
def update_ai_config():
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()

    data = request.get_json(silent=True) or {}
    if "active_model"  in data: _cfg_set("ai_model",  data["active_model"])
    if "system_prompt" in data: _cfg_set("ai_prompt", data["system_prompt"])
    db.session.commit()
    return jsonify({"message": "AI config updated"})


@admin_bp.route("/ai/prompt", methods=["GET"])
def get_active_prompt():
    """No auth — called internally by insights.py to fetch the live prompt."""
    _ensure_tables()
    return jsonify({"prompt": _cfg_get("ai_prompt", _DEFAULT_PROMPT)})


# ═══════════════════════════════════════════════════════════════════════════
# PLATFORM ANNOUNCEMENT BANNER
# ═══════════════════════════════════════════════════════════════════════════
@admin_bp.route("/announcement", methods=["GET"])
@jwt_required()
def get_announcement():
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()
    raw  = _cfg_get("announcement")
    data = json.loads(raw) if raw else {"text":"","active":False,"type":"info"}
    return jsonify(data)


@admin_bp.route("/announcement", methods=["PUT"])
@jwt_required()
def update_announcement():
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()

    data = request.get_json(silent=True) or {}
    _cfg_set("announcement", json.dumps({
        "text":   data.get("text",""),
        "active": bool(data.get("active",False)),
        "type":   data.get("type","info"),   # info | warning | success
    }))
    db.session.commit()
    return jsonify({"message": "Announcement updated"})


@admin_bp.route("/announcement/public", methods=["GET"])
def public_announcement():
    """No auth — all dashboards call this to display the banner."""
    _ensure_tables()
    raw  = _cfg_get("announcement")
    data = json.loads(raw) if raw else {"text":"","active":False,"type":"info"}
    return jsonify(data)


# ═══════════════════════════════════════════════════════════════════════════
# EXPENSE CATEGORIES
# ═══════════════════════════════════════════════════════════════════════════
@admin_bp.route("/expense-categories", methods=["GET"])
@jwt_required()
def list_expense_categories():
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()
    rows = db.session.execute(text("SELECT id,name,icon,is_active FROM expense_categories ORDER BY name")).fetchall()
    return jsonify({"categories": [{"id":r[0],"name":r[1],"icon":r[2],"is_active":r[3]} for r in rows]})


@admin_bp.route("/expense-categories", methods=["POST"])
@jwt_required()
def create_expense_category():
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()
    data = request.get_json(silent=True) or {}
    name, icon = (data.get("name") or "").strip(), (data.get("icon") or "📦").strip()
    if not name: return jsonify({"error":"Name required"}), 422
    try:
        db.session.execute(text("INSERT INTO expense_categories (name,icon) VALUES (:n,:i)"), {"n":name,"i":icon})
        db.session.commit()
    except:
        db.session.rollback()
        return jsonify({"error":"Category already exists"}), 409
    return jsonify({"message":"Category created"}), 201


@admin_bp.route("/expense-categories/<int:cid>", methods=["PUT"])
@jwt_required()
def update_expense_category(cid):
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()
    data = request.get_json(silent=True) or {}
    db.session.execute(text("""
        UPDATE expense_categories SET name=COALESCE(:name,name), icon=COALESCE(:icon,icon),
        is_active=COALESCE(:active,is_active) WHERE id=:id
    """), {"name":data.get("name"),"icon":data.get("icon"),"active":data.get("is_active"),"id":cid})
    db.session.commit()
    return jsonify({"message":"Updated"})


@admin_bp.route("/expense-categories/<int:cid>", methods=["DELETE"])
@jwt_required()
def delete_expense_category(cid):
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()
    db.session.execute(text("DELETE FROM expense_categories WHERE id=:id"), {"id":cid})
    db.session.commit()
    return jsonify({"message":"Deleted"})


@admin_bp.route("/expense-categories/public", methods=["GET"])
def public_expense_categories():
    """No auth — expense pages call this to populate dropdowns."""
    _ensure_tables()
    try:
        rows = db.session.execute(text(
            "SELECT name,icon FROM expense_categories WHERE is_active=true ORDER BY name"
        )).fetchall()
        return jsonify({"categories":[{"name":r[0],"icon":r[1]} for r in rows]})
    except:
        return jsonify({"categories":[]})


# ═══════════════════════════════════════════════════════════════════════════
# INVENTORY UNITS
# ═══════════════════════════════════════════════════════════════════════════
@admin_bp.route("/inventory-units", methods=["GET"])
@jwt_required()
def list_inventory_units():
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()
    rows = db.session.execute(text("SELECT id,name,abbreviation,is_active FROM inventory_units ORDER BY name")).fetchall()
    return jsonify({"units":[{"id":r[0],"name":r[1],"abbreviation":r[2],"is_active":r[3]} for r in rows]})


@admin_bp.route("/inventory-units", methods=["POST"])
@jwt_required()
def create_inventory_unit():
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()
    data = request.get_json(silent=True) or {}
    name, abbr = (data.get("name") or "").strip(), (data.get("abbreviation") or "").strip()
    if not name: return jsonify({"error":"Name required"}), 422
    try:
        db.session.execute(text("INSERT INTO inventory_units (name,abbreviation) VALUES (:n,:a)"), {"n":name,"a":abbr})
        db.session.commit()
    except:
        db.session.rollback()
        return jsonify({"error":"Unit already exists"}), 409
    return jsonify({"message":"Unit created"}), 201


@admin_bp.route("/inventory-units/<int:uid>", methods=["PUT"])
@jwt_required()
def update_inventory_unit(uid):
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()
    data = request.get_json(silent=True) or {}
    db.session.execute(text("""
        UPDATE inventory_units SET name=COALESCE(:name,name),
        abbreviation=COALESCE(:abbr,abbreviation), is_active=COALESCE(:active,is_active) WHERE id=:id
    """), {"name":data.get("name"),"abbr":data.get("abbreviation"),"active":data.get("is_active"),"id":uid})
    db.session.commit()
    return jsonify({"message":"Updated"})


@admin_bp.route("/inventory-units/<int:uid>", methods=["DELETE"])
@jwt_required()
def delete_inventory_unit(uid):
    user, err, code = require_admin()
    if err: return err, code
    _ensure_tables()
    db.session.execute(text("DELETE FROM inventory_units WHERE id=:id"), {"id":uid})
    db.session.commit()
    return jsonify({"message":"Deleted"})


@admin_bp.route("/inventory-units/public", methods=["GET"])
def public_inventory_units():
    """No auth — inventory pages call this for unit dropdowns."""
    _ensure_tables()
    try:
        rows = db.session.execute(text(
            "SELECT name,abbreviation FROM inventory_units WHERE is_active=true ORDER BY name"
        )).fetchall()
        return jsonify({"units":[{"name":r[0],"abbreviation":r[1]} for r in rows]})
    except:
        return jsonify({"units":[]})


# ═══════════════════════════════════════════════════════════════════════════
# COMPLAINTS / ISSUES
# ═══════════════════════════════════════════════════════════════════════════
@admin_bp.route("/complaints", methods=["GET"])
@jwt_required()
def list_complaints():
    user, err, code = require_admin()
    if err: return err, code
    status = request.args.get("status","")
    try:
        q = ("SELECT c.id,c.user_id,u.name,u.email,c.title,c.description,"
             "c.category,c.status,c.admin_notes,c.created_at "
             "FROM complaints c JOIN users u ON u.id=c.user_id")
        params = {}
        if status: q += " WHERE c.status=:status"; params["status"]=status
        q += " ORDER BY c.created_at DESC"
        rows = db.session.execute(text(q), params).fetchall()
        complaints = [{"id":r[0],"user_id":r[1],"user_name":r[2] or r[3],"user_email":r[3],
                       "title":r[4],"description":r[5],"category":r[6],"status":r[7],
                       "admin_notes":r[8],"created_at":r[9].isoformat() if r[9] else None} for r in rows]
    except:
        complaints = []
    return jsonify({"complaints": complaints})


@admin_bp.route("/complaints/<int:cid>", methods=["PUT"])
@jwt_required()
def update_complaint(cid):
    user, err, code = require_admin()
    if err: return err, code
    data = request.get_json()
    try:
        db.session.execute(text("""
            UPDATE complaints SET status=:status, admin_notes=:notes, updated_at=NOW() WHERE id=:id
        """), {"status":data.get("status"),"notes":data.get("admin_notes",""),"id":cid})
        db.session.commit()
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    return jsonify({"message": "Complaint updated"})


# ═══════════════════════════════════════════════════════════════════════════
# USER-FACING: Submit Complaint
# ═══════════════════════════════════════════════════════════════════════════
complaints_bp = Blueprint("complaints", __name__, url_prefix="/api/complaints")

@complaints_bp.route("", methods=["POST"])
@jwt_required()
def submit_complaint():
    uid  = int(get_jwt_identity())
    data = request.get_json()
    if not data.get("title") or not data.get("description"):
        return jsonify({"error":"Title and description required"}), 400
    try:
        db.session.execute(text("""
            INSERT INTO complaints (user_id,title,description,category,status,created_at,updated_at)
            VALUES (:uid,:title,:desc,:cat,'open',NOW(),NOW())
        """), {"uid":uid,"title":data["title"],"desc":data["description"],"cat":data.get("category","general")})
        db.session.commit()
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    return jsonify({"message": "Complaint submitted successfully"}), 201


# ═══════════════════════════════════════════════════════════════════════════
# USER-FACING: Track Feature Usage
# ═══════════════════════════════════════════════════════════════════════════
track_bp = Blueprint("track", __name__, url_prefix="/api/track")

@track_bp.route("", methods=["POST"])
@jwt_required()
def track_feature():
    uid     = int(get_jwt_identity())
    feature = (request.get_json() or {}).get("feature","")
    if not feature: return jsonify({}), 200
    try:
        db.session.execute(text("INSERT INTO feature_logs (user_id,feature,created_at) VALUES (:uid,:f,NOW())"),
                           {"uid":uid,"f":feature})
        db.session.commit()
    except:
        pass
    return jsonify({}), 200