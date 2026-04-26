from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import Budget, Expense
from datetime import date, datetime, timezone

budgets_bp = Blueprint("budgets", __name__, url_prefix="/api/budgets")

# Same set as expenses — keeps them in sync automatically
VALID_CATEGORIES = {
    "rent", "supplies", "transport", "food",
    "utilities", "salary", "marketing", "maintenance",
    "stock", "other"
}


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/budgets
# Returns all budgets for this user, each enriched with current-month spending.
# Works for both roles — street vendor will use the same endpoint later.
# ─────────────────────────────────────────────────────────────────────────────
@budgets_bp.route("", methods=["GET"])
@jwt_required()
def get_budgets():
    user_id     = int(get_jwt_identity())
    month_start = date.today().replace(day=1)

    budgets  = Budget.query.filter_by(user_id=user_id).all()
    expenses = Expense.query.filter(
        Expense.user_id      == user_id,
        Expense.expense_date >= month_start,
    ).all()

    # Build category → spent map for this month
    spent_map = {}
    for e in expenses:
        spent_map[e.category] = round(spent_map.get(e.category, 0) + float(e.amount), 2)

    result = []
    for b in budgets:
        spent   = spent_map.get(b.category, 0)
        limit   = float(b.monthly_limit)
        pct     = round(spent / limit * 100, 1) if limit > 0 else 0
        result.append({
            **b.to_dict(),
            "spent":      spent,
            "remaining":  round(limit - spent, 2),
            "usage_pct":  pct,
            "over_budget": spent > limit,
        })

    return jsonify({"budgets": result, "total": len(result)})


# ─────────────────────────────────────────────────────────────────────────────
# POST /api/budgets
# Body: { category, monthly_limit }
# Upserts — if budget for that category already exists, update it.
# ─────────────────────────────────────────────────────────────────────────────
@budgets_bp.route("", methods=["POST"])
@jwt_required()
def set_budget():
    user_id = int(get_jwt_identity())
    data    = request.get_json(silent=True) or {}

    category = data.get("category", "").strip()
    if category not in VALID_CATEGORIES:
        return jsonify({"error": f"Invalid category. Valid: {sorted(VALID_CATEGORIES)}"}), 422

    try:
        limit = float(data.get("monthly_limit", 0))
    except (TypeError, ValueError):
        limit = 0
    if limit <= 0:
        return jsonify({"error": "monthly_limit must be greater than 0"}), 422

    # Upsert
    budget = Budget.query.filter_by(user_id=user_id, category=category).first()
    if budget:
        budget.monthly_limit = limit
        budget.updated_at    = datetime.now(timezone.utc)
    else:
        budget = Budget(
            user_id       = user_id,
            category      = category,
            monthly_limit = limit,
        )
        db.session.add(budget)

    db.session.commit()
    return jsonify({"message": "Budget saved", "budget": budget.to_dict()}), 201


# ─────────────────────────────────────────────────────────────────────────────
# PUT /api/budgets/<id>
# Update an existing budget's limit.
# ─────────────────────────────────────────────────────────────────────────────
@budgets_bp.route("/<int:budget_id>", methods=["PUT"])
@jwt_required()
def update_budget(budget_id):
    user_id = int(get_jwt_identity())
    budget  = Budget.query.filter_by(id=budget_id, user_id=user_id).first()
    if not budget:
        return jsonify({"error": "Budget not found"}), 404

    data = request.get_json(silent=True) or {}

    if "monthly_limit" in data:
        try:
            limit = float(data["monthly_limit"])
        except (TypeError, ValueError):
            limit = 0
        if limit <= 0:
            return jsonify({"error": "monthly_limit must be greater than 0"}), 422
        budget.monthly_limit = limit
        budget.updated_at    = datetime.now(timezone.utc)

    db.session.commit()
    return jsonify({"message": "Budget updated", "budget": budget.to_dict()})


# ─────────────────────────────────────────────────────────────────────────────
# DELETE /api/budgets/<id>
# ─────────────────────────────────────────────────────────────────────────────
@budgets_bp.route("/<int:budget_id>", methods=["DELETE"])
@jwt_required()
def delete_budget(budget_id):
    user_id = int(get_jwt_identity())
    budget  = Budget.query.filter_by(id=budget_id, user_id=user_id).first()
    if not budget:
        return jsonify({"error": "Budget not found"}), 404
    db.session.delete(budget)
    db.session.commit()
    return jsonify({"message": "Budget deleted"})


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/budgets/summary
# Returns total budget vs actual spending for current month, per category.
# Useful for the expenses page overview strip.
# ─────────────────────────────────────────────────────────────────────────────
@budgets_bp.route("/summary", methods=["GET"])
@jwt_required()
def budget_summary():
    user_id     = int(get_jwt_identity())
    month_start = date.today().replace(day=1)

    budgets  = Budget.query.filter_by(user_id=user_id).all()
    expenses = Expense.query.filter(
        Expense.user_id      == user_id,
        Expense.expense_date >= month_start,
    ).all()

    spent_map  = {}
    for e in expenses:
        spent_map[e.category] = round(spent_map.get(e.category, 0) + float(e.amount), 2)

    total_budget = sum(float(b.monthly_limit) for b in budgets)
    total_spent  = sum(spent_map.values())
    categories   = []
    for b in budgets:
        spent = spent_map.get(b.category, 0)
        limit = float(b.monthly_limit)
        categories.append({
            "category":   b.category,
            "limit":      limit,
            "spent":      spent,
            "remaining":  round(limit - spent, 2),
            "usage_pct":  round(spent / limit * 100, 1) if limit > 0 else 0,
            "over_budget": spent > limit,
        })

    return jsonify({
        "total_budget": round(total_budget, 2),
        "total_spent":  round(total_spent,  2),
        "remaining":    round(total_budget - total_spent, 2),
        "usage_pct":    round(total_spent / total_budget * 100, 1) if total_budget > 0 else 0,
        "categories":   categories,
    })