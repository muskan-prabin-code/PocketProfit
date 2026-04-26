from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import Sale, Expense, Inventory, InventoryAlert, User
from datetime import date, timedelta
from dateutil.relativedelta import relativedelta

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.route("", methods=["GET"])
@jwt_required()
def get_dashboard():
    user_id = int(get_jwt_identity())
    today   = date.today()

    # ── Today: sales ─────────────────────────────────────────
    today_sales = Sale.query.filter(
        Sale.user_id          == user_id,
        Sale.transaction_date == today
    ).all()
    today_revenue     = sum(float(s.total_revenue) for s in today_sales)
    today_profit      = sum(float(s.profit)        for s in today_sales)
    today_sales_count = len(today_sales)

    # ── Today: expenses ───────────────────────────────────────
    today_expenses_q = Expense.query.filter(
        Expense.user_id      == user_id,
        Expense.expense_date == today
    ).all()
    today_expenses   = sum(float(e.amount) for e in today_expenses_q)
    today_net_profit = today_profit - today_expenses   # gross profit minus today's costs

    # ── This month ────────────────────────────────────────────
    month_start    = today.replace(day=1)
    month_sales    = Sale.query.filter(
        Sale.user_id          == user_id,
        Sale.transaction_date >= month_start
    ).all()
    month_expenses = Expense.query.filter(
        Expense.user_id      == user_id,
        Expense.expense_date >= month_start
    ).all()
    month_revenue = sum(float(s.total_revenue) for s in month_sales)
    month_profit  = sum(float(s.profit)        for s in month_sales)
    month_exp_sum = sum(float(e.amount)        for e in month_expenses)
    month_net     = month_profit - month_exp_sum

    # ── Last month for growth % ───────────────────────────────
    last_month_start = today.replace(day=1) - relativedelta(months=1)
    last_month_end   = today.replace(day=1) - timedelta(days=1)
    last_sales = Sale.query.filter(
        Sale.user_id          == user_id,
        Sale.transaction_date >= last_month_start,
        Sale.transaction_date <= last_month_end
    ).all()
    last_expenses = Expense.query.filter(
        Expense.user_id      == user_id,
        Expense.expense_date >= last_month_start,
        Expense.expense_date <= last_month_end
    ).all()
    last_revenue = sum(float(s.total_revenue) for s in last_sales)
    last_profit  = sum(float(s.profit)        for s in last_sales)
    last_exp_sum = sum(float(e.amount)        for e in last_expenses)

    def growth(curr, prev):
        if prev == 0: return None
        return round((curr - prev) / prev * 100, 1)

    # ── 7-day chart ───────────────────────────────────────────
    chart = []
    for i in range(6, -1, -1):
        d  = today - timedelta(days=i)
        ds = Sale.query.filter(Sale.user_id == user_id, Sale.transaction_date == d).all()
        de = Expense.query.filter(Expense.user_id == user_id, Expense.expense_date == d).all()
        chart.append({
            "date":     str(d),
            "label":    d.strftime("%a"),   # "Mon", "Tue" … used as x-axis label
            "revenue":  round(sum(float(s.total_revenue) for s in ds), 2),
            "profit":   round(sum(float(s.profit)        for s in ds), 2),
            "expenses": round(sum(float(e.amount)        for e in de), 2),
        })

    # ── Top products (key = "name" so frontend p.name works) ─
    pm = {}
    for s in month_sales:
        n = s.product_name
        if n not in pm:
            pm[n] = {"name": n, "revenue": 0.0, "profit": 0.0, "qty": 0.0, "unit": s.unit or "pcs"}
        pm[n]["revenue"] += float(s.total_revenue)
        pm[n]["profit"]  += float(s.profit)
        pm[n]["qty"]     += float(s.quantity)
    for v in pm.values():
        v["margin"] = round((v["profit"] / v["revenue"] * 100) if v["revenue"] > 0 else 0, 1)
    top_products = sorted(pm.values(), key=lambda x: x["revenue"], reverse=True)[:5]

    # ── Alerts — full array ───────────────────────────────────
    alerts_q    = InventoryAlert.query.filter_by(user_id=user_id, is_resolved=False)\
                    .order_by(InventoryAlert.created_at.desc()).limit(10).all()
    alerts_list = [a.to_dict() for a in alerts_q]

    # ── Recent sales ──────────────────────────────────────────
    recent_sales = Sale.query.filter_by(user_id=user_id)\
        .order_by(Sale.transaction_date.desc(), Sale.id.desc()).limit(5).all()

    # ── Expense breakdown — array for easy frontend rendering ─
    cat_totals = {}
    for e in month_expenses:
        cat_totals[e.category] = cat_totals.get(e.category, 0.0) + float(e.amount)
    expense_breakdown = [
        {"category": k, "amount": round(v, 2)}
        for k, v in sorted(cat_totals.items(), key=lambda x: x[1], reverse=True)
    ]

    # ── Inventory ─────────────────────────────────────────────
    inventory     = Inventory.query.filter_by(user_id=user_id).all()
    low_stock     = [i for i in inventory if i.is_low_stock]
    in_3_days     = today + timedelta(days=3)
    expiring_soon = [
        {"item_name": i.item_name, "expiry_date": str(i.expiry_date),
         "quantity": float(i.quantity), "unit": i.unit}
        for i in inventory if i.expiry_date and i.expiry_date <= in_3_days
    ]

    # ── 6-month trend ─────────────────────────────────────────
    monthly_trend = []
    for i in range(5, -1, -1):
        ms   = today.replace(day=1) - relativedelta(months=i)
        me   = ms + relativedelta(months=1) - timedelta(days=1)
        ms_s = Sale.query.filter(Sale.user_id == user_id,
                                 Sale.transaction_date >= ms,
                                 Sale.transaction_date <= me).all()
        ms_e = Expense.query.filter(Expense.user_id == user_id,
                                    Expense.expense_date >= ms,
                                    Expense.expense_date <= me).all()
        rev  = sum(float(s.total_revenue) for s in ms_s)
        pro  = sum(float(s.profit)        for s in ms_s)
        exp  = sum(float(e.amount)        for e in ms_e)
        monthly_trend.append({
            "month":      ms.strftime("%b"),
            "month_full": ms.strftime("%B %Y"),
            "revenue":    round(rev, 2),
            "profit":     round(pro, 2),
            "expenses":   round(exp, 2),
            "net":        round(pro - exp, 2),
        })

    # ── Forecast ─────────────────────────────────────────────
    forecast = None
    if len(monthly_trend) >= 3:
        last3   = monthly_trend[-3:]
        weights = [0.2, 0.3, 0.5]
        forecast = {
            "month":       (today.replace(day=1) + relativedelta(months=1)).strftime("%B %Y"),
            "revenue":     round(sum(m["revenue"]  * w for m, w in zip(last3, weights)), 2),
            "profit":      round(sum(m["profit"]   * w for m, w in zip(last3, weights)), 2),
            "expenses":    round(sum(m["expenses"] * w for m, w in zip(last3, weights)), 2),
            "growth_rate": growth(monthly_trend[-1]["revenue"], monthly_trend[-2]["revenue"]),
        }

    # ── Month progress ────────────────────────────────────────
    next_month    = today.replace(day=1) + relativedelta(months=1)
    days_in_month = (next_month - month_start).days
    days_elapsed  = (today - month_start).days + 1

    return jsonify({
        # Today
        "today_revenue":     round(today_revenue,    2),
        "today_profit":      round(today_profit,     2),
        "today_expenses":    round(today_expenses,   2),    # ← NEW
        "today_net_profit":  round(today_net_profit, 2),    # ← NEW
        "today_sales_count": today_sales_count,
        # Month
        "month_revenue":     round(month_revenue,  2),
        "month_profit":      round(month_profit,   2),
        "month_expenses":    round(month_exp_sum,  2),
        "month_net_profit":  round(month_net,      2),
        "month_margin":      round((month_profit / month_revenue * 100) if month_revenue > 0 else 0, 1),
        # Growth vs last month
        "revenue_growth":    growth(month_revenue, last_revenue),
        "profit_growth":     growth(month_profit,  last_profit),
        "expense_growth":    growth(month_exp_sum, last_exp_sum),
        # Charts
        "chart_data":        chart,
        "monthly_trend":     monthly_trend,
        "forecast":          forecast,
        # Products & categories
        "top_products":      top_products,       # items have "name" key
        "expense_breakdown": expense_breakdown,  # [{category, amount}]  ← NEW key name
        "expense_by_cat":    cat_totals,         # kept for backward compat
        # Inventory
        "low_stock_count":   len(low_stock),
        "expiring_soon":     expiring_soon,
        "inventory_count":   len(inventory),
        # Alerts — full array now
        "alerts":            alerts_list,        # ← NEW
        "alert_count":       len(alerts_list),
        # Recent
        "recent_sales":      [s.to_dict() for s in recent_sales],
        # Progress
        "days_elapsed":      days_elapsed,
        "days_in_month":     days_in_month,
    })