from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import Inventory, InventoryAlert, Expense, Sale
from datetime import datetime, timezone, date, timedelta
from sqlalchemy import func

inventory_bp = Blueprint("inventory", __name__, url_prefix="/api/inventory")

EXPIRY_WARN_DAYS = 3   # alert if expiring within 3 days


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _stock_status(item):
    """
    Returns one of: 'out_of_stock' | 'low_stock' | 'ok'
    out_of_stock → quantity == 0          (Red)
    low_stock    → 0 < quantity ≤ reorder (Amber)
    ok           → quantity > reorder     (Green)
    """
    qty     = float(item.quantity)
    reorder = float(item.reorder_level or 5)
    if qty == 0:
        return "out_of_stock"
    if qty <= reorder:
        return "low_stock"
    return "ok"


def check_low_stock(item, user_id):
    """Create/resolve low-stock and out-of-stock alerts."""
    status = _stock_status(item)
    item.is_low_stock = (status in ("low_stock", "out_of_stock"))

    if status in ("low_stock", "out_of_stock"):
        alert_type = status
        if status == "out_of_stock":
            msg = f"'{item.item_name}' is OUT OF STOCK. Restock immediately!"
        else:
            msg = (f"'{item.item_name}' is running low — "
                   f"{float(item.quantity)} {item.unit} left "
                   f"(reorder at {float(item.reorder_level)}).")

        existing = InventoryAlert.query.filter_by(
            user_id=user_id, inventory_id=item.id,
            is_resolved=False, alert_type=alert_type
        ).first()
        if not existing:
            db.session.add(InventoryAlert(
                user_id=user_id, inventory_id=item.id,
                alert_type=alert_type, message=msg, is_resolved=False,
            ))
        # Resolve the OTHER type if it exists (e.g., was low, now out)
        other = "low_stock" if alert_type == "out_of_stock" else "out_of_stock"
        InventoryAlert.query.filter_by(
            user_id=user_id, inventory_id=item.id,
            is_resolved=False, alert_type=other
        ).update({"is_resolved": True})
    else:
        # Stock restored — resolve all stock-level alerts
        InventoryAlert.query.filter(
            InventoryAlert.user_id     == user_id,
            InventoryAlert.inventory_id == item.id,
            InventoryAlert.is_resolved == False,
            InventoryAlert.alert_type.in_(["low_stock", "out_of_stock"])
        ).update({"is_resolved": True}, synchronize_session=False)


def check_expiry(item, user_id):
    """Create/resolve expiry alerts."""
    if not item.expiry_date:
        return
    today     = date.today()
    days_left = (item.expiry_date - today).days

    if days_left <= EXPIRY_WARN_DAYS:
        existing = InventoryAlert.query.filter_by(
            user_id=user_id, inventory_id=item.id,
            is_resolved=False, alert_type="expiry"
        ).first()
        if not existing:
            if days_left < 0:
                msg = f"⚠️ '{item.item_name}' EXPIRED {abs(days_left)} day(s) ago!"
            elif days_left == 0:
                msg = f"⚠️ '{item.item_name}' expires TODAY — sell immediately!"
            else:
                msg = f"⚠️ '{item.item_name}' expires in {days_left} day(s) — sell fast!"
            db.session.add(InventoryAlert(
                user_id=user_id, inventory_id=item.id,
                alert_type="expiry", message=msg, is_resolved=False,
            ))
    else:
        InventoryAlert.query.filter_by(
            user_id=user_id, inventory_id=item.id,
            is_resolved=False, alert_type="expiry"
        ).update({"is_resolved": True})


def create_stock_expense(user_id, item_name, quantity, unit, cost_price, expense_date):
    """Auto-log a stock purchase as an expense."""
    amount = round(float(quantity) * float(cost_price), 2)
    db.session.add(Expense(
        user_id      = user_id,
        category     = "stock",
        description  = f"Stock purchase: {quantity} {unit} of {item_name}",
        amount       = amount,
        notes        = "Auto-recorded when stock was added to inventory.",
        expense_date = expense_date,
    ))
    return amount


def get_item_stats(user_id, item_name):
    """Sales statistics and reorder recommendation for one item."""
    sales = Sale.query.filter(
        Sale.user_id == user_id,
        db.func.lower(Sale.product_name) == item_name.lower()
    ).all()

    total_invested = sum(float(s.total_cost)    for s in sales)
    total_sold     = sum(float(s.total_revenue) for s in sales)
    total_profit   = sum(float(s.profit)        for s in sales)
    qty_sold       = sum(float(s.quantity)      for s in sales)

    last_sale = db.session.query(func.max(Sale.transaction_date)).filter(
        Sale.user_id == user_id,
        db.func.lower(Sale.product_name) == item_name.lower()
    ).scalar()

    days_since_sold = (date.today() - last_sale).days if last_sale else None
    return {
        "total_invested":  round(total_invested, 2),
        "total_sold":      round(total_sold,     2),
        "total_profit":    round(total_profit,   2),
        "qty_sold":        round(qty_sold,       4),
        "days_since_sold": days_since_sold,
    }


def build_reorder_recommendation(item, stats):
    """
    Returns a recommendation dict or None.
    Logic:
      - Compute avg daily sales velocity from last 30 days
      - Estimate days of stock remaining
      - If < 7 days of stock left → recommend restock
      - If item hasn't sold in 30+ days → suggest review
    """
    today = date.today()
    thirty_days_ago = today - timedelta(days=30)

    # Sales in last 30 days for this item
    recent_sales = Sale.query.filter(
        Sale.user_id          == item.user_id,
        db.func.lower(Sale.product_name) == item.item_name.lower(),
        Sale.transaction_date >= thirty_days_ago,
    ).all()

    qty_30d      = sum(float(s.quantity) for s in recent_sales)
    daily_vel    = qty_30d / 30   # units sold per day
    current_qty  = float(item.quantity)
    reorder_lvl  = float(item.reorder_level or 5)

    if daily_vel > 0:
        days_of_stock = current_qty / daily_vel
        # Suggest restock if ≤ 7 days of stock remain
        if days_of_stock <= 7:
            urgency = "high" if days_of_stock <= 3 else "medium"
            suggested_qty = max(round(daily_vel * 14 - current_qty, 1), reorder_lvl)
            return {
                "suggest":       True,
                "urgency":       urgency,
                "daily_velocity": round(daily_vel, 2),
                "days_of_stock": round(days_of_stock, 1),
                "suggested_qty": suggested_qty,
                "reason": (
                    f"Selling ~{daily_vel:.1f} {item.unit}/day. "
                    f"Only {days_of_stock:.0f} day(s) of stock left. "
                    f"Restock {suggested_qty} {item.unit} soon."
                ),
            }
    else:
        # No recent sales — might be slow-moving stock
        if stats.get("days_since_sold") and stats["days_since_sold"] > 30:
            return {
                "suggest":        False,
                "urgency":        "low",
                "daily_velocity": 0,
                "days_of_stock":  None,
                "suggested_qty":  0,
                "reason": (
                    f"No sales in {stats['days_since_sold']} days. "
                    "Consider discounting or removing this item."
                ),
            }

    return None   # stock is fine, no recommendation needed


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/inventory
# ─────────────────────────────────────────────────────────────────────────────
@inventory_bp.route("", methods=["GET"])
@jwt_required()
def get_inventory():
    user_id = int(get_jwt_identity())
    items   = Inventory.query.filter_by(user_id=user_id).order_by(Inventory.item_name).all()
    today   = date.today()
    result  = []

    for item in items:
        d      = item.to_dict()
        stats  = get_item_stats(user_id, item.item_name)
        status = _stock_status(item)

        d["stock_status"]    = status           # 'ok' | 'low_stock' | 'out_of_stock'
        d["days_since_sold"] = stats["days_since_sold"]
        d["days_in_stock"]   = (today - item.created_at.date()).days if item.created_at else 0
        d["stats"]           = stats
        d["reorder_recommendation"] = build_reorder_recommendation(item, stats)

        # Expiry enrichment
        if item.expiry_date:
            days_left = (item.expiry_date - today).days
            d["days_until_expiry"] = days_left
            d["expiry_status"] = (
                "expired"       if days_left  < 0 else
                "today"         if days_left == 0 else
                "urgent"        if days_left <= EXPIRY_WARN_DAYS else
                "expiring_soon" if days_left <= 7 else
                "ok"
            )
        else:
            d["days_until_expiry"] = None
            d["expiry_status"]     = None

        result.append(d)

    # Sort: out_of_stock first, then low_stock, then ok (alphabetical within groups)
    order = {"out_of_stock": 0, "low_stock": 1, "ok": 2}
    result.sort(key=lambda x: (order.get(x["stock_status"], 3), x["item_name"].lower()))

    return jsonify({
        "inventory":     result,
        "total":         len(result),
        "out_of_stock":  sum(1 for i in result if i["stock_status"] == "out_of_stock"),
        "low_stock":     sum(1 for i in result if i["stock_status"] == "low_stock"),
        "in_stock":      sum(1 for i in result if i["stock_status"] == "ok"),
    })


# ─────────────────────────────────────────────────────────────────────────────
# POST /api/inventory
# ─────────────────────────────────────────────────────────────────────────────
@inventory_bp.route("", methods=["POST"])
@jwt_required()
def create_item():
    user_id = int(get_jwt_identity())
    data    = request.get_json(silent=True) or {}

    item_name = (data.get("item_name") or "").strip()
    unit      = (data.get("unit")      or "pcs").strip()

    if not item_name:
        return jsonify({"error": "Item name is required"}), 422
    if data.get("quantity") is None:
        return jsonify({"error": "Quantity is required"}), 422
    try:
        qty = float(data["quantity"])
        assert qty >= 0
    except (TypeError, ValueError, AssertionError):
        return jsonify({"error": "Quantity must be a positive number"}), 422
    try:
        cost  = float(data.get("cost_price",  0) or 0)
        sell  = float(data.get("selling_price", 0) or 0)
        reord = float(data.get("reorder_level", 5) or 5)
        assert cost > 0 and sell > 0
    except (TypeError, ValueError, AssertionError):
        return jsonify({"error": "Cost price and selling price are required"}), 422

    expiry_date = None
    if data.get("expiry_date"):
        try:
            expiry_date = date.fromisoformat(data["expiry_date"])
        except ValueError:
            pass

    item = Inventory(
        user_id       = user_id,
        item_name     = item_name,
        quantity      = qty,
        unit          = unit,
        cost_price    = cost,
        selling_price = sell,
        reorder_level = reord,
        stock_value   = round(qty * cost, 2),
        expiry_date   = expiry_date,
    )
    db.session.add(item)
    db.session.flush()

    check_low_stock(item, user_id)
    check_expiry(item, user_id)

    expense_amount = None
    if qty > 0 and cost > 0:
        expense_amount = create_stock_expense(
            user_id, item.item_name, qty, unit, cost, str(date.today())
        )

    db.session.commit()

    resp = {"message": "Item added", "item": item.to_dict()}
    if expense_amount:
        resp["expense_created"] = {
            "description": f"Stock purchase: {qty} {unit} of {item_name}",
            "amount":      expense_amount,
        }
    return jsonify(resp), 201


# ─────────────────────────────────────────────────────────────────────────────
# PUT /api/inventory/<id>
# ─────────────────────────────────────────────────────────────────────────────
@inventory_bp.route("/<int:item_id>", methods=["PUT"])
@jwt_required()
def update_item(item_id):
    user_id = int(get_jwt_identity())
    item    = Inventory.query.filter_by(id=item_id, user_id=user_id).first()
    if not item:
        return jsonify({"error": "Item not found"}), 404

    data    = request.get_json(silent=True) or {}
    old_qty = float(item.quantity)

    if "item_name" in data:
        name = (data["item_name"] or "").strip()
        if not name:
            return jsonify({"error": "Item name is required"}), 422
        item.item_name = name

    if "quantity"      in data: item.quantity      = float(data["quantity"])
    if "unit"          in data: item.unit          = (data["unit"] or "pcs").strip()
    if "reorder_level" in data: item.reorder_level = float(data["reorder_level"] or 5)

    if "cost_price" in data:
        try:
            cp = float(data["cost_price"])
            assert cp > 0
            item.cost_price = cp
        except (TypeError, ValueError, AssertionError):
            return jsonify({"error": "Valid cost price required"}), 422

    if "selling_price" in data:
        try:
            sp = float(data["selling_price"])
            assert sp > 0
            item.selling_price = sp
        except (TypeError, ValueError, AssertionError):
            return jsonify({"error": "Valid selling price required"}), 422

    if "expiry_date" in data:
        if data["expiry_date"]:
            try:
                item.expiry_date = date.fromisoformat(data["expiry_date"])
            except ValueError:
                item.expiry_date = None
        else:
            item.expiry_date = None

    item.stock_value  = round(float(item.quantity) * float(item.cost_price or 0), 2)
    item.last_updated = datetime.now(timezone.utc)

    check_low_stock(item, user_id)
    check_expiry(item, user_id)

    # Auto-expense only for added stock
    expense_created = None
    added_qty = float(item.quantity) - old_qty
    if added_qty > 0 and item.cost_price:
        amount = create_stock_expense(
            user_id, item.item_name, added_qty, item.unit,
            float(item.cost_price), str(date.today())
        )
        expense_created = {
            "description": f"Restock: +{added_qty} {item.unit} of {item.item_name}",
            "amount":      amount,
        }

    db.session.commit()
    resp = {"message": "Item updated", "item": item.to_dict()}
    if expense_created:
        resp["expense_created"] = expense_created
    return jsonify(resp)


# ─────────────────────────────────────────────────────────────────────────────
# DELETE /api/inventory/<id>
# ─────────────────────────────────────────────────────────────────────────────
@inventory_bp.route("/<int:item_id>", methods=["DELETE"])
@jwt_required()
def delete_item(item_id):
    user_id = int(get_jwt_identity())
    item    = Inventory.query.filter_by(id=item_id, user_id=user_id).first()
    if not item:
        return jsonify({"error": "Item not found"}), 404
    db.session.delete(item)
    db.session.commit()
    return jsonify({"message": "Item deleted"})


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/inventory/alerts
# ─────────────────────────────────────────────────────────────────────────────
@inventory_bp.route("/alerts", methods=["GET"])
@jwt_required()
def get_alerts():
    user_id = int(get_jwt_identity())
    alerts  = InventoryAlert.query\
        .filter_by(user_id=user_id, is_resolved=False)\
        .order_by(InventoryAlert.created_at.desc()).all()
    return jsonify({"alerts": [a.to_dict() for a in alerts], "total": len(alerts)})


# ─────────────────────────────────────────────────────────────────────────────
# PATCH /api/inventory/alerts/<id>/resolve
# ─────────────────────────────────────────────────────────────────────────────
@inventory_bp.route("/alerts/<int:alert_id>/resolve", methods=["PATCH"])
@jwt_required()
def resolve_alert(alert_id):
    user_id = int(get_jwt_identity())
    alert   = InventoryAlert.query.filter_by(id=alert_id, user_id=user_id).first()
    if not alert:
        return jsonify({"error": "Alert not found"}), 404
    alert.is_resolved = True
    db.session.commit()
    return jsonify({"message": "Alert resolved"})


# ─────────────────────────────────────────────────────────────────────────────
# POST /api/inventory/check-alerts   (manual trigger — called by cron too)
# ─────────────────────────────────────────────────────────────────────────────
@inventory_bp.route("/check-alerts", methods=["POST"])
@jwt_required()
def manual_check_alerts():
    """Manually trigger the same logic the daily cron runs."""
    user_id = int(get_jwt_identity())
    items   = Inventory.query.filter_by(user_id=user_id).all()
    created = 0
    for item in items:
        old = db.session.query(InventoryAlert).filter_by(
            user_id=user_id, is_resolved=False
        ).count()
        check_low_stock(item, user_id)
        check_expiry(item, user_id)
        new = db.session.query(InventoryAlert).filter_by(
            user_id=user_id, is_resolved=False
        ).count()
        created += max(new - old, 0)
    db.session.commit()
    return jsonify({"message": f"Check complete. {created} new alert(s) created."})