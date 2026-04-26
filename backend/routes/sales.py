from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import Sale, Inventory, InventoryAlert
from datetime import date, datetime, timezone
import os
import uuid
from werkzeug.utils import secure_filename
from flask import current_app

sales_bp = Blueprint("sales", __name__, url_prefix="/api/sales")


def deduct_inventory(user_id, product_name, quantity_sold):
    """
    Case-insensitive match on item_name.
    Returns (ok, error_message, item)
    """
    item = Inventory.query.filter(
        Inventory.user_id == user_id,
        db.func.lower(Inventory.item_name) == product_name.lower().strip()
    ).first()

    if not item:
        return True, None, None          # not tracked — allow freely

    current = float(item.quantity)
    if quantity_sold > current:
        return False, (
            f"Not enough stock! You only have {current} {item.unit} of "
            f"'{item.item_name}' left. Please restock before selling more."
        ), item

    item.quantity     = round(current - quantity_sold, 4)
    item.stock_value  = round(float(item.quantity) * float(item.cost_price), 2) if item.cost_price else None
    item.last_updated = datetime.now(timezone.utc)
    item.is_low_stock = float(item.quantity) <= float(item.reorder_level or 5)

    if item.is_low_stock:
        existing = InventoryAlert.query.filter_by(
            user_id=user_id, inventory_id=item.id, is_resolved=False
        ).first()
        if not existing:
            db.session.add(InventoryAlert(
                user_id      = user_id,
                inventory_id = item.id,
                alert_type   = "low_stock",
                message      = (
                    f"{item.item_name} is running low — "
                    f"only {item.quantity} {item.unit} remaining after this sale."
                ),
                is_resolved  = False,
            ))
    else:
        InventoryAlert.query.filter_by(
            user_id=user_id, inventory_id=item.id, is_resolved=False
        ).update({"is_resolved": True})

    return True, None, item


def _parse_request_data():
    """
    Accept both multipart/form-data (VendorSalesPage sends FormData for photo upload)
    and application/json (SoloSalesPage sends plain JSON).
    Returns a plain dict with string values.
    """
    content_type = request.content_type or ""
    if "multipart/form-data" in content_type or "application/x-www-form-urlencoded" in content_type:
        return request.form.to_dict()
    return request.get_json(silent=True) or {}


# ── GET /api/sales ──────────────────────────────────────────────────────────
@sales_bp.route("", methods=["GET"])
@jwt_required()
def get_sales():
    user_id = int(get_jwt_identity())
    period  = request.args.get("period", "all")
    limit   = request.args.get("limit", 200, type=int)

    q = Sale.query.filter_by(user_id=user_id)

    if period == "today":
        q = q.filter(Sale.transaction_date == date.today())
    elif period == "week":
        from datetime import timedelta
        q = q.filter(Sale.transaction_date >= date.today() - timedelta(days=6))
    elif period == "month":
        q = q.filter(Sale.transaction_date >= date.today().replace(day=1))

    sales = q.order_by(Sale.transaction_date.desc(), Sale.created_at.desc()).limit(limit).all()

    # summary strip
    total_revenue = round(sum(float(s.total_revenue or 0) for s in sales), 2)
    total_profit  = round(sum(float(s.profit        or 0) for s in sales), 2)
    total_cost    = round(sum(float(s.total_cost    or 0) for s in sales), 2)

    return jsonify({
        "sales": [s.to_dict() for s in sales],
        "total": len(sales),
        "summary": {
            "total_revenue": total_revenue,
            "total_profit":  total_profit,
            "total_cost":    total_cost,
        }
    })


# ── POST /api/sales/check-inventory ────────────────────────────────────────
@sales_bp.route("/check-inventory", methods=["POST"])
@jwt_required()
def check_inventory():
    """Frontend calls this while user types product name."""
    user_id = int(get_jwt_identity())
    name    = (request.get_json(silent=True) or {}).get("product_name", "").strip()
    if not name:
        return jsonify({"found": False})

    item = Inventory.query.filter(
        Inventory.user_id == user_id,
        db.func.lower(Inventory.item_name) == name.lower()
    ).first()

    if item:
        return jsonify({
            "found":         True,
            "item_name":     item.item_name,
            "quantity":      float(item.quantity),
            "unit":          item.unit,
            "cost_price":    float(item.cost_price)    if item.cost_price    else None,
            "selling_price": float(item.selling_price) if item.selling_price else None,
            "is_low_stock":  item.is_low_stock,
        })
    return jsonify({"found": False})


# ── POST /api/sales ─────────────────────────────────────────────────────────
@sales_bp.route("", methods=["POST"])
@jwt_required()
def create_sale():
    user_id = int(get_jwt_identity())

    # ── Accept both FormData (vendor — photo upload) and JSON (entrepreneur) ──
    data = _parse_request_data()

    for field in ["product_name", "quantity", "cost_price", "selling_price"]:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 422

    try:
        qty  = float(data["quantity"])
        cost = float(data["cost_price"])
        sell = float(data["selling_price"])
    except (ValueError, TypeError):
        return jsonify({"error": "quantity, cost_price, and selling_price must be numbers"}), 422

    if qty  <= 0: return jsonify({"error": "Quantity must be > 0"}),      422
    if cost <= 0: return jsonify({"error": "Cost price must be > 0"}),    422
    if sell <= 0: return jsonify({"error": "Selling price must be > 0"}), 422

    # Deduct inventory
    ok, err, inv = deduct_inventory(user_id, data["product_name"], qty)
    if not ok:
        return jsonify({"error": err, "code": "insufficient_stock"}), 400

    total_revenue = round(qty * sell, 2)
    total_cost    = round(qty * cost, 2)
    profit        = round(total_revenue - total_cost, 2)
    margin        = round((profit / total_revenue * 100), 2) if total_revenue > 0 else 0

    sale = Sale(
        user_id          = user_id,
        product_name     = data["product_name"].strip(),
        quantity         = qty,
        unit             = data.get("unit") or (inv.unit if inv else "pcs"),
        cost_price       = cost,
        selling_price    = sell,
        total_revenue    = total_revenue,
        total_cost       = total_cost,
        profit           = profit,
        profit_margin    = margin,
        notes            = data.get("notes", ""),
        transaction_date = data.get("transaction_date") or str(date.today()),
    )

    if "photo" in request.files:
        photo = request.files["photo"]
        if photo and photo.filename:
            upload_dir = os.path.join(current_app.root_path, "static", "uploads")
            os.makedirs(upload_dir, exist_ok=True)
            filename = f"{uuid.uuid4().hex}_{secure_filename(photo.filename)}"
            photo.save(os.path.join(upload_dir, filename))
            # Use request.host_url to automatically use the correct scheme and host
            sale.photo_url = f"{request.host_url}static/uploads/{filename}"

    db.session.add(sale)
    db.session.commit()

    resp = {"message": "Sale recorded", "sale": sale.to_dict()}
    if inv:
        resp["inventory_updated"] = {
            "item_name":     inv.item_name,
            "remaining_qty": float(inv.quantity),
            "unit":          inv.unit,
            "is_low_stock":  inv.is_low_stock,
        }
    return jsonify(resp), 201


# ── PUT /api/sales/<id> ─────────────────────────────────────────────────────
@sales_bp.route("/<int:sale_id>", methods=["PUT"])
@jwt_required()
def update_sale(sale_id):
    user_id = int(get_jwt_identity())
    sale    = Sale.query.filter_by(id=sale_id, user_id=user_id).first()
    if not sale:
        return jsonify({"error": "Sale not found"}), 404

    data = _parse_request_data()

    # Restore old inventory quantity before recalculating
    old_item = Inventory.query.filter(
        Inventory.user_id == user_id,
        db.func.lower(Inventory.item_name) == sale.product_name.lower()
    ).first()
    if old_item:
        old_item.quantity = round(float(old_item.quantity) + float(sale.quantity), 4)
        old_item.is_low_stock = float(old_item.quantity) <= float(old_item.reorder_level or 5)

    qty  = float(data.get("quantity",      sale.quantity))
    cost = float(data.get("cost_price",    sale.cost_price))
    sell = float(data.get("selling_price", sale.selling_price))

    # Deduct updated quantity
    product_name = data.get("product_name", sale.product_name).strip()
    ok, err, inv = deduct_inventory(user_id, product_name, qty)
    if not ok:
        # rollback the restore
        if old_item:
            old_item.quantity = round(float(old_item.quantity) - float(sale.quantity), 4)
        return jsonify({"error": err, "code": "insufficient_stock"}), 400

    total_revenue = round(qty * sell, 2)
    total_cost    = round(qty * cost, 2)
    profit        = round(total_revenue - total_cost, 2)
    margin        = round((profit / total_revenue * 100), 2) if total_revenue > 0 else 0

    sale.product_name     = product_name
    sale.quantity         = qty
    sale.unit             = data.get("unit") or sale.unit
    sale.cost_price       = cost
    sale.selling_price    = sell
    sale.total_revenue    = total_revenue
    sale.total_cost       = total_cost
    sale.profit           = profit
    sale.profit_margin    = margin
    sale.notes            = data.get("notes", sale.notes)
    sale.transaction_date = data.get("transaction_date", str(sale.transaction_date))

    db.session.commit()
    return jsonify({"message": "Sale updated", "sale": sale.to_dict()})


# ── DELETE /api/sales/<id> ──────────────────────────────────────────────────
@sales_bp.route("/<int:sale_id>", methods=["DELETE"])
@jwt_required()
def delete_sale(sale_id):
    user_id = int(get_jwt_identity())
    sale    = Sale.query.filter_by(id=sale_id, user_id=user_id).first()
    if not sale:
        return jsonify({"error": "Sale not found"}), 404

    # Restore inventory
    item = Inventory.query.filter(
        Inventory.user_id == user_id,
        db.func.lower(Inventory.item_name) == sale.product_name.lower()
    ).first()
    if item:
        item.quantity     = round(float(item.quantity) + float(sale.quantity), 4)
        item.stock_value  = round(float(item.quantity) * float(item.cost_price), 2) if item.cost_price else None
        item.is_low_stock = float(item.quantity) <= float(item.reorder_level or 5)
        item.last_updated = datetime.now(timezone.utc)
        if not item.is_low_stock:
            InventoryAlert.query.filter_by(
                user_id=user_id, inventory_id=item.id, is_resolved=False
            ).update({"is_resolved": True})

    db.session.delete(sale)
    db.session.commit()
    return jsonify({"message": "Sale deleted and inventory restored"})


# ── GET /api/sales/item-pnl ─────────────────────────────────────────────────
@sales_bp.route("/item-pnl", methods=["GET"])
@jwt_required()
def item_pnl():
    """Per-item P&L: total invested, total sold, profit per product."""
    user_id = int(get_jwt_identity())
    sales   = Sale.query.filter_by(user_id=user_id).all()

    pnl = {}
    for s in sales:
        name = s.product_name.lower()
        if name not in pnl:
            pnl[name] = {
                "product_name":   s.product_name,
                "total_qty_sold": 0,
                "total_invested": 0,
                "total_revenue":  0,
                "total_profit":   0,
                "unit":           s.unit,
            }
        pnl[name]["total_qty_sold"] += float(s.quantity)
        pnl[name]["total_invested"] += float(s.total_cost)
        pnl[name]["total_revenue"]  += float(s.total_revenue)
        pnl[name]["total_profit"]   += float(s.profit)

    result = sorted(pnl.values(), key=lambda x: x["total_profit"], reverse=True)
    return jsonify({"pnl": result})