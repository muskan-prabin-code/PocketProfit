from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import Expense
from datetime import date, timedelta
from dateutil.relativedelta import relativedelta

expenses_bp = Blueprint("expenses", __name__, url_prefix="/api/expenses")

VALID_CATEGORIES = {
    "food", "transport", "rent", "utilities",
    "supplies", "marketing", "salary", "maintenance",
    "stock",   # ← inventory restock purchases (auto-logged by inventory page)
    "other",
}


# ── helpers ───────────────────────────────────────────────────────────────────
def _date_range(period: str):
    """Return (start_date, end_date) for the requested period, or (None, None) for 'all'."""
    today = date.today()
    if period == "today":
        return today, today
    if period == "week":
        start = today - timedelta(days=today.weekday())   # Monday of current week
        return start, today
    if period == "month":
        return today.replace(day=1), today
    return None, None   # "all"


def _summary(user_id: int, expenses_in_period):
    """Build the summary dict returned alongside the expense list."""
    today      = date.today()
    month_start = today.replace(day=1)

    # Month total (always the current calendar month, regardless of active filter)
    month_exp = Expense.query.filter(
        Expense.user_id      == user_id,
        Expense.expense_date >= month_start,
    ).all()
    month_total = sum(float(e.amount) for e in month_exp)

    # Avg daily (based on expenses in the current period)
    amounts = [float(e.amount) for e in expenses_in_period]
    period_total = sum(amounts)
    days_elapsed = (today - today.replace(day=1)).days + 1
    avg_daily = round(month_total / days_elapsed, 2) if days_elapsed > 0 else 0

    # 6-month breakdown for the "Monthly Totals" card
    by_month = []
    for i in range(5, -1, -1):
        ms = today.replace(day=1) - relativedelta(months=i)
        me = ms + relativedelta(months=1) - timedelta(days=1)
        ms_exp = Expense.query.filter(
            Expense.user_id      == user_id,
            Expense.expense_date >= ms,
            Expense.expense_date <= me,
        ).all()
        total_m = round(sum(float(e.amount) for e in ms_exp), 2)
        by_month.append({
            "month":  ms.strftime("%b"),
            "label":  ms.strftime("%B %Y"),
            "total":  total_m,
            "count":  len(ms_exp),
        })

    return {
        "total":     round(period_total, 2),
        "month":     round(month_total,  2),
        "avg_daily": avg_daily,
        "count":     len(amounts),
        "by_month":  by_month,
    }


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/expenses   ?period=today|week|month|all  &category=  &limit=
# ─────────────────────────────────────────────────────────────────────────────
@expenses_bp.route("", methods=["GET"])
@jwt_required()
def get_expenses():
    user_id  = int(get_jwt_identity())
    period   = request.args.get("period",   "month")
    category = request.args.get("category", "").strip()
    limit    = request.args.get("limit",    500, type=int)

    q = Expense.query.filter_by(user_id=user_id)

    # Period filter
    start, end = _date_range(period)
    if start:
        q = q.filter(Expense.expense_date >= start)
    if end:
        q = q.filter(Expense.expense_date <= end)

    # Optional category filter
    if category and category in VALID_CATEGORIES:
        q = q.filter_by(category=category)

    expenses = q.order_by(Expense.expense_date.desc(), Expense.id.desc()).limit(limit).all()

    return jsonify({
        "expenses": [e.to_dict() for e in expenses],
        "total":    len(expenses),
        "summary":  _summary(user_id, expenses),
    })


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/expenses/<id>
# ─────────────────────────────────────────────────────────────────────────────
@expenses_bp.route("/<int:expense_id>", methods=["GET"])
@jwt_required()
def get_expense(expense_id):
    user_id = int(get_jwt_identity())
    expense = Expense.query.filter_by(id=expense_id, user_id=user_id).first()
    if not expense:
        return jsonify({"error": "Expense not found"}), 404
    return jsonify({"expense": expense.to_dict()})


# ─────────────────────────────────────────────────────────────────────────────
# POST /api/expenses
# ─────────────────────────────────────────────────────────────────────────────
@expenses_bp.route("", methods=["POST"])
@jwt_required()
def create_expense():
    user_id = int(get_jwt_identity())
    data    = request.get_json(silent=True) or {}

    description = (data.get("description") or "").strip()
    category    = (data.get("category")    or "other").strip()
    amount_raw  = data.get("amount")

    if not description:
        return jsonify({"error": "Description is required"}), 422
    if not category:
        return jsonify({"error": "Category is required"}), 422
    try:
        amount = float(amount_raw)
        assert amount > 0
    except (TypeError, ValueError, AssertionError):
        return jsonify({"error": "Valid positive amount is required"}), 422

    if category not in VALID_CATEGORIES:
        category = "other"

    expense = Expense(
        user_id      = user_id,
        category     = category,
        description  = description,
        amount       = amount,
        notes        = (data.get("notes") or "").strip(),
        expense_date = data.get("expense_date") or str(date.today()),
    )
    db.session.add(expense)
    db.session.commit()
    return jsonify({"message": "Expense saved", "expense": expense.to_dict()}), 201


# ─────────────────────────────────────────────────────────────────────────────
# PUT /api/expenses/<id>
# ─────────────────────────────────────────────────────────────────────────────
@expenses_bp.route("/<int:expense_id>", methods=["PUT"])
@jwt_required()
def update_expense(expense_id):
    user_id = int(get_jwt_identity())
    expense = Expense.query.filter_by(id=expense_id, user_id=user_id).first()
    if not expense:
        return jsonify({"error": "Expense not found"}), 404

    data = request.get_json(silent=True) or {}

    if "description" in data:
        desc = (data["description"] or "").strip()
        if not desc:
            return jsonify({"error": "Description is required"}), 422
        expense.description = desc

    if "category" in data:
        cat = (data["category"] or "other").strip()
        expense.category = cat if cat in VALID_CATEGORIES else "other"

    if "amount" in data:
        try:
            amount = float(data["amount"])
            assert amount > 0
            expense.amount = amount
        except (TypeError, ValueError, AssertionError):
            return jsonify({"error": "Valid positive amount is required"}), 422

    if "notes"        in data: expense.notes        = (data["notes"] or "").strip()
    if "expense_date" in data: expense.expense_date = data["expense_date"]

    db.session.commit()
    return jsonify({"message": "Expense updated", "expense": expense.to_dict()})


# ─────────────────────────────────────────────────────────────────────────────
# DELETE /api/expenses/<id>
# ─────────────────────────────────────────────────────────────────────────────
@expenses_bp.route("/<int:expense_id>", methods=["DELETE"])
@jwt_required()
def delete_expense(expense_id):
    user_id = int(get_jwt_identity())
    expense = Expense.query.filter_by(id=expense_id, user_id=user_id).first()
    if not expense:
        return jsonify({"error": "Expense not found"}), 404
    db.session.delete(expense)
    db.session.commit()
    return jsonify({"message": "Expense deleted"})