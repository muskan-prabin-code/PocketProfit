from flask import Blueprint, request, jsonify, Response
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import Sale, Expense, Inventory
from datetime import date, timedelta
from dateutil.relativedelta import relativedelta
from sqlalchemy import func
import csv, io, html

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


# ─────────────────────────────────────────────────────────────────────────────
# Period helper — accepts frontend params: today / week / month / quarter / year
# ─────────────────────────────────────────────────────────────────────────────
def date_range(period: str):
    today = date.today()
    p = period.lower().strip()
    if p == "today":
        return today, today
    if p == "week":
        return today - timedelta(days=today.weekday()), today   # Mon of current week
    if p == "month":
        return today.replace(day=1), today
    if p == "quarter":
        q_start_month = ((today.month - 1) // 3) * 3 + 1
        return today.replace(month=q_start_month, day=1), today
    if p == "year":
        return today.replace(month=1, day=1), today
    # fallback → month
    return today.replace(day=1), today


def _chart_label(d: date, period: str) -> str:
    """Short label for x-axis: Mon/Tue for week, '13 Mar' for month/quarter."""
    p = period.lower()
    if p in ("today", "week"):
        return d.strftime("%a")          # Mon, Tue…
    if p == "year":
        return d.strftime("%b")          # Jan, Feb… (monthly buckets)
    return d.strftime("%-d %b")          # 1 Mar, 13 Mar


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/reports/summary
# ─────────────────────────────────────────────────────────────────────────────
@reports_bp.route("/summary", methods=["GET"])
@jwt_required()
def summary():
    user_id = int(get_jwt_identity())
    period  = request.args.get("period", "month")
    start, end = date_range(period)

    sales = Sale.query.filter(
        Sale.user_id == user_id,
        Sale.transaction_date >= start,
        Sale.transaction_date <= end,
    ).all()

    expenses = Expense.query.filter(
        Expense.user_id      == user_id,
        Expense.expense_date >= start,
        Expense.expense_date <= end,
    ).all()

    total_revenue  = sum(float(s.total_revenue or 0) for s in sales)
    total_cost     = sum(float(s.total_cost    or 0) for s in sales)
    total_profit   = sum(float(s.profit        or 0) for s in sales)
    total_expenses = sum(float(e.amount        or 0) for e in expenses)
    net_profit     = total_profit - total_expenses
    profit_margin  = round((total_profit / total_revenue * 100) if total_revenue > 0 else 0, 2)

    # ── Top products ──────────────────────────────────────────────────────────
    pm = {}
    for s in sales:
        n = s.product_name
        if n not in pm:
            pm[n] = {"name": n, "qty": 0.0, "revenue": 0.0, "profit": 0.0,
                     "cost": 0.0, "unit": s.unit or "pcs"}
        pm[n]["qty"]     += float(s.quantity or 0)
        pm[n]["revenue"] += float(s.total_revenue or 0)
        pm[n]["profit"]  += float(s.profit        or 0)
        pm[n]["cost"]    += float(s.total_cost     or 0)

    for p in pm.values():
        p["margin"] = round((p["profit"] / p["revenue"] * 100) if p["revenue"] > 0 else 0, 1)
        p["revenue"] = round(p["revenue"], 2)
        p["profit"]  = round(p["profit"],  2)
        p["qty"]     = round(p["qty"],     2)

    top_products = sorted(pm.values(), key=lambda x: x["revenue"], reverse=True)[:8]

    # ── Expense breakdown as array [{category, amount}] ───────────────────────
    cat_map: dict[str, float] = {}
    for e in expenses:
        cat_map[e.category] = round(cat_map.get(e.category, 0.0) + float(e.amount or 0), 2)
    expense_breakdown = sorted(
        [{"category": k, "amount": v} for k, v in cat_map.items()],
        key=lambda x: x["amount"], reverse=True
    )

    # ── Daily chart data (always 7-day for today/week, 30-day for month etc.) ─
    p = period.lower()
    if p in ("today",):
        chart_days = 7   # still show last 7 days even on "today" view
    elif p == "week":
        chart_days = 7
    elif p == "year":
        # for year: monthly buckets — build below separately
        chart_days = None
    else:
        chart_days = 30

    today = date.today()

    if chart_days is not None:
        chart_start = today - timedelta(days=chart_days - 1)
        chart_map: dict[str, dict] = {}
        d = chart_start
        while d <= today:
            chart_map[str(d)] = {
                "date":     str(d),
                "label":    _chart_label(d, period),
                "revenue":  0.0,
                "profit":   0.0,
                "expenses": 0.0,
            }
            d += timedelta(days=1)
        # fill sales
        for s in Sale.query.filter(
            Sale.user_id == user_id,
            Sale.transaction_date >= chart_start,
        ).all():
            k = str(s.transaction_date)
            if k in chart_map:
                chart_map[k]["revenue"] += float(s.total_revenue or 0)
                chart_map[k]["profit"]  += float(s.profit        or 0)
        # fill expenses
        for e in Expense.query.filter(
            Expense.user_id      == user_id,
            Expense.expense_date >= chart_start,
        ).all():
            k = str(e.expense_date)
            if k in chart_map:
                chart_map[k]["expenses"] += float(e.amount or 0)
        daily = [
            {**v, "revenue": round(v["revenue"], 2),
                  "profit":  round(v["profit"],  2),
                  "expenses":round(v["expenses"],2)}
            for v in chart_map.values()
        ]
    else:
        # Year view → 12 monthly buckets
        daily = []
        for i in range(11, -1, -1):
            ms = today.replace(day=1) - relativedelta(months=i)
            me = ms + relativedelta(months=1) - timedelta(days=1)
            s_sum = db.session.query(
                func.coalesce(func.sum(Sale.total_revenue), 0),
                func.coalesce(func.sum(Sale.profit),        0),
            ).filter(Sale.user_id == user_id,
                     Sale.transaction_date >= ms,
                     Sale.transaction_date <= me).first()
            e_sum = db.session.query(
                func.coalesce(func.sum(Expense.amount), 0)
            ).filter(Expense.user_id      == user_id,
                     Expense.expense_date >= ms,
                     Expense.expense_date <= me).scalar() or 0
            daily.append({
                "date":     str(ms),
                "label":    ms.strftime("%b"),
                "revenue":  round(float(s_sum[0]), 2),
                "profit":   round(float(s_sum[1]), 2),
                "expenses": round(float(e_sum),    2),
            })

    return jsonify({
        "period": period,
        "start":  str(start),
        "end":    str(end),
        # ── summary wrapper — frontend reads data.summary.* ──────────────────
        "summary": {
            "revenue":    round(total_revenue,  2),
            "profit":     round(total_profit,   2),
            "expenses":   round(total_expenses, 2),
            "net_profit": round(net_profit,     2),
            "margin":     profit_margin,
            "sales_count":len(sales),
            "cost":       round(total_cost,     2),
        },
        # ── other keys ───────────────────────────────────────────────────────
        "daily":             daily,               # chart data, always has "label"
        "top_products":      top_products,        # [{name, qty, revenue, profit, margin}]
        "expense_breakdown": expense_breakdown,   # [{category, amount}]
    })


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/reports/transactions
# ─────────────────────────────────────────────────────────────────────────────
@reports_bp.route("/transactions", methods=["GET"])
@jwt_required()
def transactions():
    user_id = int(get_jwt_identity())
    period  = request.args.get("period", "month")
    start, end = date_range(period)

    sales = Sale.query.filter(
        Sale.user_id == user_id,
        Sale.transaction_date >= start,
        Sale.transaction_date <= end,
    ).order_by(Sale.transaction_date.desc()).all()

    expenses = Expense.query.filter(
        Expense.user_id      == user_id,
        Expense.expense_date >= start,
        Expense.expense_date <= end,
    ).order_by(Expense.expense_date.desc()).all()

    return jsonify({
        "sales":    [s.to_dict() for s in sales],
        "expenses": [e.to_dict() for e in expenses],
    })


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/reports/export?format=csv|pdf&period=…
# Single unified export endpoint (fixes frontend calling /export?format=…)
# ─────────────────────────────────────────────────────────────────────────────
@reports_bp.route("/export", methods=["GET"])
@jwt_required()
def export():
    fmt    = request.args.get("format", "csv").lower()
    if fmt == "pdf":
        return export_pdf_html()
    return export_csv_response()


# ── CSV ───────────────────────────────────────────────────────────────────────
def export_csv_response():
    user_id = int(get_jwt_identity())
    period  = request.args.get("period", "month")
    start, end = date_range(period)

    sales = Sale.query.filter(
        Sale.user_id == user_id,
        Sale.transaction_date >= start,
        Sale.transaction_date <= end,
    ).order_by(Sale.transaction_date.desc()).all()

    expenses = Expense.query.filter(
        Expense.user_id      == user_id,
        Expense.expense_date >= start,
        Expense.expense_date <= end,
    ).order_by(Expense.expense_date.desc()).all()

    output = io.StringIO()
    w = csv.writer(output)

    w.writerow(["PocketProfit Financial Report", f"Period: {period}", f"{start} to {end}"])
    w.writerow([])

    w.writerow(["SALES"])
    w.writerow(["Date","Product","Quantity","Unit","Cost Price","Selling Price",
                "Total Revenue","Total Cost","Profit","Margin %","Notes"])
    for s in sales:
        w.writerow([s.transaction_date, s.product_name, s.quantity, s.unit,
                    s.cost_price, s.selling_price, s.total_revenue, s.total_cost,
                    s.profit, f"{float(s.profit_margin or 0):.1f}%", s.notes or ""])

    w.writerow([])
    w.writerow(["EXPENSES"])
    w.writerow(["Date","Category","Description","Amount","Notes"])
    for e in expenses:
        w.writerow([e.expense_date, e.category, e.description, e.amount, e.notes or ""])

    total_rev  = sum(float(s.total_revenue or 0) for s in sales)
    total_prof = sum(float(s.profit        or 0) for s in sales)
    total_exp  = sum(float(e.amount        or 0) for e in expenses)
    w.writerow([])
    w.writerow(["SUMMARY"])
    w.writerow(["Total Revenue",  round(total_rev,  2)])
    w.writerow(["Total Profit",   round(total_prof, 2)])
    w.writerow(["Total Expenses", round(total_exp,  2)])
    w.writerow(["Net Profit",     round(total_prof - total_exp, 2)])

    output.seek(0)
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename=pocketprofit_{period}_{start}.csv"}
    )


# ── PDF (HTML-based — opens in browser for print-to-PDF) ─────────────────────
def export_pdf_html():
    """
    Returns a fully self-contained HTML page styled for printing.
    The frontend opens it in a new window; the user saves as PDF via browser Print.
    No server-side PDF library required.
    """
    user_id = int(get_jwt_identity())
    period  = request.args.get("period", "month")
    start, end = date_range(period)

    sales = Sale.query.filter(
        Sale.user_id == user_id,
        Sale.transaction_date >= start,
        Sale.transaction_date <= end,
    ).order_by(Sale.transaction_date.desc()).all()

    expenses = Expense.query.filter(
        Expense.user_id      == user_id,
        Expense.expense_date >= start,
        Expense.expense_date <= end,
    ).order_by(Expense.expense_date.desc()).all()

    total_rev  = sum(float(s.total_revenue or 0) for s in sales)
    total_prof = sum(float(s.profit        or 0) for s in sales)
    total_exp  = sum(float(e.amount        or 0) for e in expenses)
    net_profit = total_prof - total_exp
    margin     = (total_prof / total_rev * 100) if total_rev > 0 else 0

    # Expense breakdown
    cat_map: dict[str, float] = {}
    for e in expenses:
        cat_map[e.category] = cat_map.get(e.category, 0.0) + float(e.amount or 0)

    # Product summary
    pm: dict = {}
    for s in sales:
        n = s.product_name
        if n not in pm:
            pm[n] = {"name": n, "qty": 0.0, "revenue": 0.0, "profit": 0.0}
        pm[n]["qty"]     += float(s.quantity or 0)
        pm[n]["revenue"] += float(s.total_revenue or 0)
        pm[n]["profit"]  += float(s.profit        or 0)
    top = sorted(pm.values(), key=lambda x: x["revenue"], reverse=True)[:8]

    def fmt(n):
        return f"NPR {n:,.0f}"

    # Build sales rows
    sale_rows = "".join(f"""
      <tr>
        <td>{s.transaction_date}</td>
        <td>{html.escape(s.product_name)}</td>
        <td>{float(s.quantity):.1f} {s.unit}</td>
        <td>{fmt(float(s.selling_price or 0))}</td>
        <td>{fmt(float(s.total_revenue or 0))}</td>
        <td>{fmt(float(s.profit or 0))}</td>
        <td>{float(s.profit_margin or 0):.1f}%</td>
      </tr>""" for s in sales)

    exp_rows = "".join(f"""
      <tr>
        <td>{e.expense_date}</td>
        <td style="text-transform:capitalize">{html.escape(e.category)}</td>
        <td>{html.escape(e.description)}</td>
        <td style="color:#dc2626;font-weight:700">{fmt(float(e.amount or 0))}</td>
      </tr>""" for e in expenses)

    cat_rows = "".join(f"""
      <tr>
        <td style="text-transform:capitalize">{html.escape(cat)}</td>
        <td style="color:#dc2626;font-weight:700">{fmt(amt)}</td>
        <td>{(amt/total_exp*100) if total_exp>0 else 0:.1f}%</td>
      </tr>""" for cat, amt in sorted(cat_map.items(), key=lambda x:-x[1]))

    prod_rows = "".join(f"""
      <tr>
        <td><strong>{html.escape(p['name'])}</strong></td>
        <td>{p['qty']:.1f}</td>
        <td style="color:#d97706;font-weight:700">{fmt(p['revenue'])}</td>
        <td style="color:#059669;font-weight:700">{fmt(p['profit'])}</td>
        <td>{(p['profit']/p['revenue']*100) if p['revenue']>0 else 0:.1f}%</td>
      </tr>""" for p in top)

    doc = f"""<!DOCTYPE html><html lang="en"><head>
<meta charset="UTF-8">
<title>PocketProfit Report — {period.title()} ({start} to {end})</title>
<style>
  * {{ box-sizing:border-box; margin:0; padding:0 }}
  body {{ font-family: 'Segoe UI', Arial, sans-serif; font-size:12px; color:#1e293b; background:#fff; padding:32px }}
  h1 {{ font-size:22px; color:#d97706; margin-bottom:4px }}
  .sub {{ font-size:12px; color:#64748b; margin-bottom:28px }}
  .grid {{ display:grid; grid-template-columns:repeat(4,1fr); gap:16px; margin-bottom:28px }}
  .card {{ border:1px solid #e2e8f0; border-radius:10px; padding:16px; text-align:center }}
  .card .val {{ font-size:18px; font-weight:800; margin:4px 0 }}
  .card .lbl {{ font-size:10px; color:#64748b; text-transform:uppercase; letter-spacing:.5px }}
  h2 {{ font-size:14px; font-weight:700; color:#1e293b; margin:24px 0 10px; border-left:3px solid #d97706; padding-left:8px }}
  table {{ width:100%; border-collapse:collapse; margin-bottom:20px }}
  th {{ background:#fef9c3; color:#78350f; font-size:9px; text-transform:uppercase; letter-spacing:.5px; padding:7px 10px; text-align:left; border-bottom:2px solid #fcd34d }}
  td {{ padding:7px 10px; border-bottom:1px solid #f1f5f9; font-size:11px }}
  tr:hover td {{ background:#fffbeb }}
  .pl {{ border:1px solid #e2e8f0; border-radius:10px; padding:20px; margin-bottom:28px }}
  .pl-row {{ display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid #f1f5f9 }}
  .pl-row.total {{ font-weight:800; font-size:14px; border-top:2px solid #1e293b; border-bottom:none; margin-top:4px }}
  .pos {{ color:#059669 }} .neg {{ color:#dc2626 }}
  footer {{ margin-top:32px; font-size:10px; color:#94a3b8; border-top:1px solid #f1f5f9; padding-top:12px }}
  @media print {{
    body {{ padding:16px }}
    .no-print {{ display:none }}
    @page {{ size:A4; margin:16mm }}
  }}
</style>
</head><body>

<div class="no-print" style="margin-bottom:20px">
  <button onclick="window.print()"
    style="padding:10px 24px;background:#d97706;color:#fff;border:none;border-radius:8px;
           font-weight:700;font-size:13px;cursor:pointer">
    🖨️ Print / Save as PDF
  </button>
</div>

<h1>PocketProfit Financial Report</h1>
<p class="sub">Period: <strong>{period.title()}</strong> &nbsp;·&nbsp; {start} to {end} &nbsp;·&nbsp; Generated {date.today()}</p>

<div class="grid">
  <div class="card"><div class="lbl">Revenue</div><div class="val" style="color:#d97706">{fmt(total_rev)}</div></div>
  <div class="card"><div class="lbl">Total Profit</div><div class="val" style="color:#059669">{fmt(total_prof)}</div></div>
  <div class="card"><div class="lbl">Expenses</div><div class="val" style="color:#dc2626">{fmt(total_exp)}</div></div>
  <div class="card"><div class="lbl">Net Profit</div><div class="val" style="color:{'#059669' if net_profit>=0 else '#dc2626'}">{fmt(net_profit)}</div></div>
</div>

<h2>Profit & Loss Statement</h2>
<div class="pl">
  <div class="pl-row"><span>Total Sales Revenue</span><span style="color:#d97706;font-weight:700">{fmt(total_rev)}</span></div>
  <div class="pl-row"><span>Less: Cost of Goods Sold</span><span style="color:#dc2626">&minus;{fmt(total_rev - total_prof)}</span></div>
  <div class="pl-row"><span>Gross Profit</span><span class="{'pos' if total_prof>=0 else 'neg'}">{fmt(total_prof)}</span></div>
  <div class="pl-row"><span>Less: Operating Expenses</span><span style="color:#dc2626">&minus;{fmt(total_exp)}</span></div>
  <div class="pl-row total"><span>Net Profit</span><span class="{'pos' if net_profit>=0 else 'neg'}">{fmt(net_profit)}</span></div>
  <div class="pl-row" style="border:none;color:#64748b;font-size:11px"><span>Profit Margin</span><span>{margin:.1f}%</span></div>
</div>

<h2>Top Products by Revenue</h2>
<table>
  <thead><tr><th>Product</th><th>Qty Sold</th><th>Revenue</th><th>Profit</th><th>Margin</th></tr></thead>
  <tbody>{prod_rows or "<tr><td colspan='5' style='text-align:center;color:#94a3b8'>No sales in this period</td></tr>"}</tbody>
</table>

<h2>Expense Breakdown by Category</h2>
<table>
  <thead><tr><th>Category</th><th>Amount</th><th>% of Total</th></tr></thead>
  <tbody>{cat_rows or "<tr><td colspan='3' style='text-align:center;color:#94a3b8'>No expenses in this period</td></tr>"}</tbody>
</table>

<h2>Sales Transactions ({len(sales)} entries)</h2>
<table>
  <thead><tr><th>Date</th><th>Product</th><th>Qty</th><th>Unit Price</th><th>Revenue</th><th>Profit</th><th>Margin</th></tr></thead>
  <tbody>{sale_rows or "<tr><td colspan='7' style='text-align:center;color:#94a3b8'>No sales in this period</td></tr>"}</tbody>
</table>

<h2>Expense Transactions ({len(expenses)} entries)</h2>
<table>
  <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th></tr></thead>
  <tbody>{exp_rows or "<tr><td colspan='4' style='text-align:center;color:#94a3b8'>No expenses in this period</td></tr>"}</tbody>
</table>

<footer>Generated by PocketProfit &nbsp;·&nbsp; {date.today()} &nbsp;·&nbsp; This document is for internal use only.</footer>
<script>/* Auto-trigger print dialog on load (optional) */</script>
</body></html>"""

    return Response(
        doc,
        mimetype="text/html",
        headers={"Content-Disposition": f"inline; filename=pocketprofit_{period}_{start}.html"}
    )


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/reports/trends  (solo_entrepreneur — unchanged)
# ─────────────────────────────────────────────────────────────────────────────
@reports_bp.route("/trends", methods=["GET"])
@jwt_required()
def trends():
    user_id = int(get_jwt_identity())
    today   = date.today()
    months  = []
    for i in range(5, -1, -1):
        ms = today.replace(day=1) - relativedelta(months=i)
        me = ms + relativedelta(months=1) - timedelta(days=1)
        sales    = Sale.query.filter(Sale.user_id == user_id,
                                     Sale.transaction_date >= ms,
                                     Sale.transaction_date <= me).all()
        expenses = Expense.query.filter(Expense.user_id == user_id,
                                        Expense.expense_date >= ms,
                                        Expense.expense_date <= me).all()
        revenue = sum(float(s.total_revenue or 0) for s in sales)
        profit  = sum(float(s.profit        or 0) for s in sales)
        exp_sum = sum(float(e.amount        or 0) for e in expenses)
        months.append({
            "month":      ms.strftime("%B %Y"),
            "label":      ms.strftime("%b"),
            "revenue":    round(revenue,  2),
            "profit":     round(profit,   2),
            "expenses":   round(exp_sum,  2),
            "net_profit": round(profit - exp_sum, 2),
        })
    return jsonify({"trends": months})


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/reports/forecast  (solo_entrepreneur — unchanged)
# ─────────────────────────────────────────────────────────────────────────────
@reports_bp.route("/forecast", methods=["GET"])
@jwt_required()
def forecast():
    user_id = int(get_jwt_identity())
    today   = date.today()
    data    = []
    for i in range(2, -1, -1):
        ms = today.replace(day=1) - relativedelta(months=i)
        me = ms + relativedelta(months=1) - timedelta(days=1)
        sales    = Sale.query.filter(Sale.user_id == user_id,
                                     Sale.transaction_date >= ms,
                                     Sale.transaction_date <= me).all()
        expenses = Expense.query.filter(Expense.user_id == user_id,
                                        Expense.expense_date >= ms,
                                        Expense.expense_date <= me).all()
        revenue = sum(float(s.total_revenue or 0) for s in sales)
        profit  = sum(float(s.profit        or 0) for s in sales)
        exp_sum = sum(float(e.amount        or 0) for e in expenses)
        data.append({"revenue": revenue, "profit": profit, "expenses": exp_sum})

    if not data:
        return jsonify({"error": "Not enough data"}), 400

    weights = [1, 2, 3][:len(data)]
    wt      = sum(weights)
    rev_fc  = sum(d["revenue"]  * w for d, w in zip(data, weights)) / wt
    prof_fc = sum(d["profit"]   * w for d, w in zip(data, weights)) / wt
    exp_fc  = sum(d["expenses"] * w for d, w in zip(data, weights)) / wt
    growth  = 0.0
    if len(data) >= 2 and data[-2]["revenue"] > 0:
        growth = ((data[-1]["revenue"] - data[-2]["revenue"]) / data[-2]["revenue"]) * 100

    next_month = today.replace(day=1) + relativedelta(months=1)
    return jsonify({
        "next_month":          next_month.strftime("%B %Y"),
        "forecast_revenue":    round(rev_fc,            2),
        "forecast_profit":     round(prof_fc,           2),
        "forecast_expenses":   round(exp_fc,            2),
        "forecast_net_profit": round(prof_fc - exp_fc,  2),
        "growth_rate":         round(growth,            1),
        "based_on_months":     [d["revenue"] for d in data],
    })