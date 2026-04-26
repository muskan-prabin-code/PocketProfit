from flask import Blueprint, jsonify, request
from typing import Optional
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import Sale, Expense, Inventory, User, AIInsight
from datetime import date, datetime, timedelta, timezone
from dateutil.relativedelta import relativedelta
import json, logging

log = logging.getLogger(__name__)

try:
    import ollama
    _OLLAMA_AVAILABLE = True
except ImportError:
    _OLLAMA_AVAILABLE = False

insights_bp = Blueprint("insights", __name__, url_prefix="/api/insights")

SUPPORTED_LANGS = {"en", "np"}


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _confidence_pct(label):
    return {"high": 87, "medium": 64, "low": 41}.get(label, 64)


def _save_insight(user_id: int, insight_data: dict, source: str = "rule") -> Optional[int]:
    """Saves a generated insight to the DB and returns the ID."""
    try:
        record = AIInsight(
            user_id        = user_id,
            title          = insight_data.get("title", ""),
            type           = insight_data.get("type", "tip"),
            confidence     = insight_data.get("confidence", "medium"),
            confidence_pct = _confidence_pct(insight_data.get("confidence", "medium")),
            description    = insight_data.get("description", ""),
            action         = insight_data.get("action", ""),
            source         = source,
            created_at     = datetime.now(timezone.utc)
        )
        db.session.add(record)
        db.session.commit()
        return record.id
    except Exception as e:
        log.error("Failed to save insight: %s", e)
        db.session.rollback()
        return None


def gather_business_data(user_id: int) -> dict:
    today       = date.today()
    month_start = today.replace(day=1)
    last_start  = month_start - relativedelta(months=1)
    last_end    = month_start - timedelta(days=1)
    week_start  = today - timedelta(days=6)

    month_sales    = Sale.query.filter(Sale.user_id == user_id,
                                       Sale.transaction_date >= month_start).all()
    week_sales     = Sale.query.filter(Sale.user_id == user_id,
                                       Sale.transaction_date >= week_start).all()
    month_expenses = Expense.query.filter(Expense.user_id == user_id,
                                          Expense.expense_date >= month_start).all()
    last_sales     = Sale.query.filter(Sale.user_id == user_id,
                                       Sale.transaction_date >= last_start,
                                       Sale.transaction_date <= last_end).all()
    last_expenses  = Expense.query.filter(Expense.user_id == user_id,
                                          Expense.expense_date >= last_start,
                                          Expense.expense_date <= last_end).all()
    inventory      = Inventory.query.filter_by(user_id=user_id).all()
    low_stock      = [i for i in inventory if i.is_low_stock]
    out_of_stock   = [i for i in inventory if float(i.quantity) == 0]

    # --- product aggregates (this month) ---
    pm: dict = {}
    for s in month_sales:
        n = s.product_name
        if n not in pm:
            pm[n] = {"name": n, "revenue": 0.0, "profit": 0.0,
                     "qty": 0.0, "cost": 0.0, "unit": s.unit or "pcs"}
        pm[n]["revenue"] += float(s.total_revenue or 0)
        pm[n]["profit"]  += float(s.profit or 0)
        pm[n]["qty"]     += float(s.quantity or 0)
        pm[n]["cost"]    += float(s.total_cost or 0)

    # --- week product aggregates (for "sold X times this week" tip) ---
    wm: dict = {}
    for s in week_sales:
        n = s.product_name
        wm[n] = wm.get(n, {"name": n, "times": 0, "qty": 0.0})
        wm[n]["times"] += 1
        wm[n]["qty"]   += float(s.quantity or 0)

    for p in pm.values():
        p["margin"] = round((p["profit"] / p["revenue"] * 100) if p["revenue"] > 0 else 0, 1)

    top_products  = sorted(pm.values(), key=lambda x: x["revenue"], reverse=True)[:5]
    week_products = sorted(wm.values(), key=lambda x: x["qty"],     reverse=True)[:3]

    # --- inventory pricing data (for per-item pricing suggestions) ---
    inv_pricing = []
    for item in inventory:
        cost  = float(item.cost_price    or 0)
        sell  = float(item.selling_price or 0)
        if cost > 0 and sell > 0:
            margin = round((sell - cost) / sell * 100, 1)
            inv_pricing.append({
                "name":    item.item_name,
                "cost":    cost,
                "sell":    sell,
                "margin":  margin,
                "qty":     float(item.quantity or 0),
                "unit":    item.unit or "pcs",
                "is_low":  bool(item.is_low_stock),
            })
    # sort: lowest margin first — most urgent to fix
    inv_pricing.sort(key=lambda x: x["margin"])

    cat_map: dict = {}
    for e in month_expenses:
        cat_map[e.category] = round(cat_map.get(e.category, 0) + float(e.amount or 0), 2)

    month_revenue  = sum(float(s.total_revenue or 0) for s in month_sales)
    month_profit   = sum(float(s.profit        or 0) for s in month_sales)
    month_exp      = sum(float(e.amount        or 0) for e in month_expenses)
    last_revenue   = sum(float(s.total_revenue or 0) for s in last_sales)
    last_profit    = sum(float(s.profit        or 0) for s in last_sales)

    return {
        "month":              today.strftime("%B %Y"),
        "month_revenue":      round(month_revenue, 2),
        "month_profit":       round(month_profit,  2),
        "month_expenses":     round(month_exp,     2),
        "net_profit":         round(month_profit - month_exp, 2),
        "profit_margin":      round(month_profit / month_revenue * 100, 1) if month_revenue > 0 else 0,
        "revenue_growth":     round((month_revenue - last_revenue) / last_revenue * 100, 1)
                              if last_revenue > 0 else None,
        "profit_growth":      round((month_profit - last_profit)   / last_profit  * 100, 1)
                              if last_profit  > 0 else None,
        "top_products":       top_products,
        "week_products":      week_products,     # sold this week — for conversational tips
        "inv_pricing":        inv_pricing,       # for per-item pricing suggestions
        "expense_by_cat":     cat_map,
        "low_stock_items":    [i.item_name for i in low_stock],
        "out_of_stock_items": [i.item_name for i in out_of_stock],
        "total_inventory":    len(inventory),
        "transaction_count":  len(month_sales),
    }


# ─────────────────────────────────────────────────────────────────────────────
# Plain-language product-specific tips
# Each tip reads like a text from a friend, not a spreadsheet
# ─────────────────────────────────────────────────────────────────────────────
def generate_plain_tips(data: dict, lang: str = "en") -> list[dict]:
    """
    Returns friendly, plain-language tips referencing actual product/category names.
    lang = 'en' | 'np'
    """
    tips: list[dict] = []

    if lang == "np":
        # ── NEPALI ─────────────────────────────────────────────────────────

        # Sold-out / low-stock product tip
        if data["out_of_stock_items"]:
            item = data["out_of_stock_items"][0]
            tips.append({
                "icon": "🚨",
                "title": f"{item} सकियो!",
                "description": f"{item} स्टकमा छैन। ग्राहकहरू खाली हात फर्किन सक्छन् — आज नै रिस्टक गर्नुहोस्।",
                "action": f"आज {item} किन्न जानुहोस्।",
                "type": "inventory",
            })
        elif data["low_stock_items"]:
            item = data["low_stock_items"][0]
            tips.append({
                "icon": "⚠️",
                "title": f"{item} सकिंदैछ",
                "description": f"{item} को स्टक कम छ। भोलि बिक्री गुम्नु अघि रिस्टक गर्नुहोस्।",
                "action": f"{item} को थप मात्रा अर्डर गर्नुहोस्।",
                "type": "inventory",
            })

        # Best week product
        if data["week_products"]:
            best = data["week_products"][0]
            tips.append({
                "icon": "🔥",
                "title": f"{best['name']} यो हप्ता राम्रो बिक्यो",
                "description": (
                    f"यो हप्ता {best['name']} {best['times']} पटक बिक्यो — "
                    f"जम्मा {best['qty']:.0f} {data['top_products'][0]['unit'] if data['top_products'] else 'थान'}। "
                    f"स्टक पर्याप्त छ कि छैन जाँच गर्नुहोस्।"
                ),
                "action": f"{best['name']} को स्टक जाँच गर्नुहोस्।",
                "type": "product",
            })

        # Revenue growth
        g = data["revenue_growth"]
        if g is not None:
            if g > 10:
                tips.append({
                    "icon": "📈",
                    "title": "राम्रो कमाई भयो!",
                    "description": f"यो महिना गत महिनाभन्दा {g:.0f}% बढी कमाई भयो। जारी राख्नुहोस्!",
                    "action": "आफ्नो सबैभन्दा राम्रो उत्पादन सधैं स्टकमा राख्नुहोस्।",
                    "type": "revenue",
                })
            elif g < -10:
                tips.append({
                    "icon": "📉",
                    "title": "कमाई घट्यो",
                    "description": f"यो महिना {abs(g):.0f}% कम कमाई भयो। मूल्य वा प्रचारमा ध्यान दिनुहोस्।",
                    "action": "तीन दिन ५-१०% छुट दिएर हेर्नुहोस्।",
                    "type": "warning",
                })

        # High expense
        if data["expense_by_cat"] and data["month_expenses"] > 0:
            top_cat = max(data["expense_by_cat"], key=data["expense_by_cat"].get)
            amt     = data["expense_by_cat"][top_cat]
            pct     = round(amt / data["month_expenses"] * 100)
            tips.append({
                "icon": "💸",
                "title": f"सबैभन्दा ठूलो खर्च: {top_cat}",
                "description": (
                    f"{top_cat} मा NPR {amt:,.0f} खर्च भयो — कुल खर्चको {pct}%। "
                    f"यो कम गर्न सकिन्छ कि सकिँदैन सोच्नुहोस्।"
                ),
                "action": f"{top_cat} खर्च अर्को महिना १०% घटाउने प्रयास गर्नुहोस्।",
                "type": "expense",
            })

        # Daily tracking tip
        tips.append({
            "icon": "📝",
            "title": "दैनिक रेकर्ड राख्नुहोस्",
            "description": "हरेक बिक्री र खर्च दैनिक रेकर्ड गर्नुहोस्। यसले महिना अन्तमा सही चित्र देखाउँछ।",
            "action": "हरेक साँझ ७ बजे बिक्री रेकर्ड गर्ने बानी बसाउनुहोस्।",
            "type": "tip",
        })

    else:
        # ── ENGLISH ────────────────────────────────────────────────────────

        # Out of stock
        if data["out_of_stock_items"]:
            item = data["out_of_stock_items"][0]
            tips.append({
                "icon": "🚨",
                "title": f"{item} is out of stock!",
                "description": (
                    f"You have zero {item} left. Customers will leave empty-handed "
                    f"— restock today before you lose more sales."
                ),
                "action": f"Buy more {item} today.",
                "type": "inventory",
            })
        elif data["low_stock_items"]:
            item = data["low_stock_items"][0]
            tips.append({
                "icon": "⚠️",
                "title": f"{item} is running low",
                "description": (
                    f"Your {item} stock is nearly gone. "
                    f"Restock before tomorrow to avoid missing sales."
                ),
                "action": f"Order more {item} now.",
                "type": "inventory",
            })

        # Best week product — conversational
        if data["week_products"]:
            best = data["week_products"][0]
            unit = ""
            if data["top_products"]:
                unit = data["top_products"][0].get("unit", "")
            qty_str = f" — {best['qty']:.0f} {unit}" if unit else ""
            tips.append({
                "icon": "🔥",
                "title": f"{best['name']} is your hot seller this week",
                "description": (
                    f"You sold {best['name']} {best['times']} time"
                    f"{'s' if best['times']>1 else ''} this week"
                    f"{qty_str}. "
                    f"Make sure you have enough stock to keep up."
                ),
                "action": f"Check {best['name']} stock levels now.",
                "type": "product",
            })

        # Revenue growth
        g = data["revenue_growth"]
        if g is not None:
            if g > 10:
                tips.append({
                    "icon": "📈",
                    "title": "Great growth this month!",
                    "description": (
                        f"Revenue is up {g:.0f}% compared to last month. "
                        f"Keep your top products well stocked to maintain this momentum."
                    ),
                    "action": "Restock your best sellers before they run out.",
                    "type": "revenue",
                })
            elif g < -10:
                tips.append({
                    "icon": "📉",
                    "title": "Revenue dropped this month",
                    "description": (
                        f"Revenue is down {abs(g):.0f}% from last month. "
                        f"Try a short promotion or check if any popular items are out of stock."
                    ),
                    "action": "Offer a 10% discount on your top product for 3 days.",
                    "type": "warning",
                })
            else:
                tips.append({
                    "icon": "📊",
                    "title": "Revenue is steady",
                    "description": (
                        f"Revenue is consistent with last month. "
                        f"A new product or small upsell can push it higher."
                    ),
                    "action": "Try adding one new product this month.",
                    "type": "revenue",
                })

        # High expense
        if data["expense_by_cat"] and data["month_expenses"] > 0:
            top_cat = max(data["expense_by_cat"], key=data["expense_by_cat"].get)
            amt     = data["expense_by_cat"][top_cat]
            pct     = round(amt / data["month_expenses"] * 100)
            tips.append({
                "icon": "💸",
                "title": f"Biggest cost this month: {top_cat}",
                "description": (
                    f"You spent NPR {amt:,.0f} on {top_cat} this month ({pct}% of all expenses). "
                    f"See if you can negotiate a better deal or find an alternative."
                ),
                "action": f"Aim to cut {top_cat} costs by 10% next month.",
                "type": "expense",
            })

        # Daily tracking
        tips.append({
            "icon": "📝",
            "title": "Record sales every evening",
            "description": (
                "Vendors who record sales daily get much more accurate insights. "
                "It only takes 2 minutes."
            ),
            "action": "Set a 7 PM reminder to log today's sales.",
            "type": "tip",
        })

    return tips[:6]


# ─────────────────────────────────────────────────────────────────────────────
# Per-item pricing suggestions
# Looks at each inventory item's cost vs sell price and gives specific advice
# ─────────────────────────────────────────────────────────────────────────────
def generate_pricing_suggestions(data: dict, lang: str = "en") -> list[dict]:
    """
    Returns per-product pricing suggestions with specific NPR amounts.
    Compares cost_price → selling_price → market margin target (20-35%).
    """
    suggestions: list[dict] = []
    TARGET_LOW  = 20.0   # minimum healthy margin %
    TARGET_HIGH = 35.0   # ideal margin %

    for item in data["inv_pricing"][:6]:   # top 6 items by urgency
        cost   = item["cost"]
        sell   = item["sell"]
        margin = item["margin"]

        if lang == "np":
            if margin < TARGET_LOW:
                # suggest price to hit 25% margin
                suggested = round(cost / (1 - 0.25))
                suggestions.append({
                    "item":        item["name"],
                    "current_sell": sell,
                    "suggested":   suggested,
                    "margin_now":  margin,
                    "margin_after": 25.0,
                    "action":      "raise",
                    "icon":        "🔺",
                    "title":       f"{item['name']}: मूल्य बढाउनुहोस्",
                    "description": (
                        f"हालको मूल्य NPR {sell:,.0f} मा मार्जिन {margin:.0f}% मात्र छ। "
                        f"NPR {suggested:,.0f} बनाए {25}% मार्जिन हुन्छ।"
                    ),
                    "confidence":  "high" if margin < 10 else "medium",
                })
            elif margin > 50 and item["qty"] < 5:
                # too expensive → slow moving
                suggested = round(cost / (1 - 0.30))
                suggestions.append({
                    "item":        item["name"],
                    "current_sell": sell,
                    "suggested":   suggested,
                    "margin_now":  margin,
                    "margin_after": 30.0,
                    "action":      "lower",
                    "icon":        "🔻",
                    "title":       f"{item['name']}: मूल्य घटाउन विचार गर्नुहोस्",
                    "description": (
                        f"{item['name']} को स्टक {item['qty']:.0f} {item['unit']} बाँकी छ तर बिक्री सुस्त देखिन्छ। "
                        f"NPR {suggested:,.0f} मा घटाए बिक्री बढ्न सक्छ।"
                    ),
                    "confidence":  "low",
                })
            else:
                suggestions.append({
                    "item":        item["name"],
                    "current_sell": sell,
                    "suggested":   sell,
                    "margin_now":  margin,
                    "margin_after": margin,
                    "action":      "keep",
                    "icon":        "✅",
                    "title":       f"{item['name']}: मूल्य ठीक छ",
                    "description": (
                        f"{item['name']} को मार्जिन {margin:.0f}% — राम्रो छ। "
                        f"अहिले मूल्य नबदल्नुहोस्।"
                    ),
                    "confidence":  "high",
                })
        else:
            if margin < TARGET_LOW:
                suggested = round(cost / (1 - 0.25))
                suggestions.append({
                    "item":         item["name"],
                    "current_sell": sell,
                    "suggested":    suggested,
                    "margin_now":   margin,
                    "margin_after": 25.0,
                    "action":       "raise",
                    "icon":         "🔺",
                    "title":        f"Raise price on {item['name']}",
                    "description":  (
                        f"At NPR {sell:,.0f}, your margin is only {margin:.0f}% — below the 20% target. "
                        f"Raising to NPR {suggested:,.0f} gives you a healthy 25% margin."
                    ),
                    "confidence":   "high" if margin < 10 else "medium",
                })
            elif margin > 50 and item["qty"] < 5:
                suggested = round(cost / (1 - 0.30))
                suggestions.append({
                    "item":         item["name"],
                    "current_sell": sell,
                    "suggested":    suggested,
                    "margin_now":   margin,
                    "margin_after": 30.0,
                    "action":       "lower",
                    "icon":         "🔻",
                    "title":        f"Consider lowering price on {item['name']}",
                    "description":  (
                        f"Only {item['qty']:.0f} {item['unit']} left and it seems to be moving slowly. "
                        f"Dropping to NPR {suggested:,.0f} could speed up sales while keeping a 30% margin."
                    ),
                    "confidence":   "low",
                })
            else:
                if len(suggestions) < 3:   # only show "keep" for first 3 to save space
                    suggestions.append({
                        "item":         item["name"],
                        "current_sell": sell,
                        "suggested":    sell,
                        "margin_now":   margin,
                        "margin_after": margin,
                        "action":       "keep",
                        "icon":         "✅",
                        "title":        f"{item['name']} pricing is healthy",
                        "description":  (
                            f"At {margin:.0f}% margin, {item['name']} is well priced. "
                            f"No changes needed right now."
                        ),
                        "confidence":   "high",
                    })

    return suggestions[:5]


# ─────────────────────────────────────────────────────────────────────────────
# Pricing/Forecast cards for the Solo "Full AI Insights Panel"
# These are appended to the main `insights` list so:
# - History can show them via AI_INSIGHTS/ai_insights table
# - The frontend can render accept/reject using the same card UI
# ─────────────────────────────────────────────────────────────────────────────
def _pricing_action_sentence(s: dict, lang: str) -> str:
    item = s.get("item", "")
    suggested = s.get("suggested")
    current_sell = s.get("current_sell")
    action = s.get("action")

    if lang == "np":
        if action == "raise":
            return f"{item} को मूल्य आज NPR {suggested:,.0f} मा बढाउनुहोस्।"
        if action == "lower":
            return f"{item} को मूल्य आज NPR {suggested:,.0f} मा घटाउने विचार गर्नुहोस्।"
        return f"{item} को मूल्य अहिले नै ठीक छ — आज नबदल्नुहोस्।"

    # English
    if action == "raise":
        return f"Raise {item} price today to NPR {suggested:,.0f}."
    if action == "lower":
        return f"Lower {item} price today to NPR {suggested:,.0f}."
    return f"Keep {item} price unchanged today (NPR {current_sell:,.0f})."


def convert_pricing_suggestions_to_insights(pricing_suggestions: list[dict], lang: str = "en") -> list[dict]:
    insights: list[dict] = []
    for s in pricing_suggestions:
        insights.append({
            "type": "pricing",
            "title": s.get("title", "Pricing recommendation"),
            "description": s.get("description", ""),
            "action": _pricing_action_sentence(s, lang=lang),
            "confidence": s.get("confidence", "medium"),
        })
    return insights


def generate_forecast_insights(data: dict, lang: str = "en") -> list[dict]:
    """
    Demand forecasting (rule-based):
    - Uses last 7 days (week_products) as a proxy for next-week demand
    - Uses this month performance (top_products) as a proxy for next-month demand
    """
    insights: list[dict] = []

    # Next-week demand proxy from "sold this week" top products
    if data.get("week_products"):
        best = data["week_products"][0]
        times = int(best.get("times", 0) or 0)
        unit = data.get("top_products", [{}])[0].get("unit", "pcs")

        conf = "high" if times >= 3 else "medium" if times >= 2 else "low"

        if lang == "np":
            insights.append({
                "type": "forecast",
                "confidence": conf,
                "title": f"{best['name']} ले अर्को हप्ता राम्रो बिक्री गर्नेछ",
                "description": (
                    f"यो हप्ता {best['name']} {times} पटक बिक्री भयो। "
                    f"अर्को हप्ता माग बढ्न सक्छ, त्यसैले स्टक सकिन नदिनुहोस्।"
                ),
                "action": f"अर्को हप्ताअघि {best['name']} रिस्टक गर्नुहोस्।",
            })
        else:
            insights.append({
                "type": "forecast",
                "confidence": conf,
                "title": f"{best['name']} looks set to sell more next week",
                "description": (
                    f"You sold {best['name']} {times} time{'s' if times != 1 else ''} this week. "
                    f"Keep it well stocked so demand doesn't meet zero inventory."
                ),
                "action": f"Restock {best['name']} before next week.",
            })

    # Next-month demand proxy from star product this month
    if data.get("top_products"):
        best = data["top_products"][0]
        revenue = best.get("revenue", 0) or 0
        margin = best.get("margin", 0) or 0
        g = data.get("revenue_growth")
        conf = "high" if (g is not None and g >= 10) or revenue > 0 else "medium"
        if revenue > 0 and margin < 20:
            conf = "medium"  # lower confidence if margin is weak

        if lang == "np":
            insights.append({
                "type": "forecast",
                "confidence": conf,
                "title": f"यो महिनाको स्टार उत्पादन: {best['name']}",
                "description": (
                    f"{best['name']} ले यस महिना NPR {revenue:,.0f} आम्दानी ल्यायो। "
                    f"अर्को महिना पनि यही उत्पादन टिकाइ राख्दा बिक्री निरन्तर रहने सम्भावना छ।"
                ),
                "action": f"{best['name']} सधैं स्टकमा राख्नुहोस् र माग अनुसार रिस्टक गर्नुहोस्।",
            })
        else:
            insights.append({
                "type": "forecast",
                "confidence": conf,
                "title": f"Your star product is poised for next month",
                "description": (
                    f"{best['name']} is your top performer this month (NPR {revenue:,.0f} revenue). "
                    f"Keep it consistently stocked so demand can keep converting into sales."
                ),
                "action": f"Ensure {best['name']} is well-stocked for next month.",
            })

    return insights[:2]


# ─────────────────────────────────────────────────────────────────────────────
# Rule-based insight cards
# ─────────────────────────────────────────────────────────────────────────────
def rule_based_insights(data: dict, lang: str = "en") -> dict:
    insights: list = []

    if lang == "np":
        # Nepali versions of the main insight cards
        g = data["revenue_growth"]
        if g is not None:
            if g > 10:
                insights.append({"type":"revenue","confidence":"high",
                    "title": "आम्दानी बढ्दैछ 📈",
                    "description": f"गत महिनाको तुलनामा आम्दानी {g:.0f}% ले बढ्यो। राम्रो उत्पादनहरू स्टकमा राख्नुहोस्।",
                    "action": "यो हप्ता सबैभन्दा राम्रो बिक्ने उत्पादन रिस्टक गर्नुहोस्।"})
            elif g < -10:
                insights.append({"type":"warning","confidence":"high",
                    "title": "आम्दानी घट्यो ⚠️",
                    "description": f"आम्दानी {abs(g):.0f}% ले घट्यो। मूल्य वा प्रचार योजनामा ध्यान दिनुहोस्।",
                    "action": "३ दिनको लागि १०% छुट दिएर हेर्नुहोस्।"})
            else:
                insights.append({"type":"revenue","confidence":"medium",
                    "title": "आम्दानी स्थिर छ 📊",
                    "description": "आम्दानी गत महिनाजस्तै छ। नयाँ उत्पादन थपेर बढाउन सकिन्छ।",
                    "action": "यो महिना एउटा नयाँ उत्पादन थप्नुहोस्।"})

        m = data["profit_margin"]
        if m < 20:
            insights.append({"type":"profit","confidence":"high",
                "title": "नाफा मार्जिन कम छ 💡",
                "description": f"{m:.0f}% मार्जिन लक्ष्य (२०-३०%) भन्दा कम छ। मूल्य थोरै बढाउनुहोस्।",
                "action": "मुख्य उत्पादनको मूल्य ५-८% बढाउनुहोस्।"})
        elif m > 40:
            insights.append({"type":"profit","confidence":"high",
                "title": "उत्कृष्ट नाफा मार्जिन 🌟",
                "description": f"{m:.0f}% मार्जिन — धेरै राम्रो! थप स्टकमा लगानी गर्नुहोस्।",
                "action": "थप नाफा सबैभन्दा राम्रो बिक्ने उत्पादनमा लगाउनुहोस्।"})
        else:
            insights.append({"type":"profit","confidence":"medium",
                "title": "नाफा मार्जिन ठीक छ ✅",
                "description": f"{m:.0f}% मार्जिन राम्रो छ। अझ बढी बिक्री गरेर कुल नाफा बढाउनुहोस्।",
                "action": "दैनिक बिक्री २-३ थप बढाउने लक्ष्य राख्नुहोस्।"})

        if data["expense_by_cat"]:
            top_cat = max(data["expense_by_cat"], key=data["expense_by_cat"].get)
            amt     = data["expense_by_cat"][top_cat]
            pct     = round(amt / data["month_expenses"] * 100) if data["month_expenses"] > 0 else 0
            insights.append({"type":"expense","confidence":"high",
                "title": f"सबैभन्दा ठूलो खर्च: {top_cat} 💸",
                "description": f"{top_cat} मा NPR {amt:,.0f} ({pct}%) खर्च भयो। घटाउन सकिन्छ कि भनेर हेर्नुहोस्।",
                "action": f"अर्को महिना {top_cat} खर्च १०% घटाउने प्रयास गर्नुहोस्।"})

        if data["low_stock_items"]:
            items = "、".join(data["low_stock_items"][:3])
            insights.append({"type":"inventory","confidence":"high",
                "title": "स्टक कम छ 📦",
                "description": f"यी वस्तुहरू सकिँदैछन्: {items}। छिट्टै रिस्टक नगरे बिक्री गुम्छ।",
                "action": f"आज {data['low_stock_items'][0]} रिस्टक गर्नुहोस्।"})
        elif data["top_products"]:
            best = data["top_products"][0]
            insights.append({"type":"product","confidence":"high",
                "title": f"सर्वोत्तम उत्पादन: {best['name']} 🏆",
                "description": f"{best['name']} ले यो महिना NPR {best['revenue']:,.0f} कमायो। यो सधैं उपलब्ध राख्नुहोस्।",
                "action": f"{best['name']} कहिल्यै स्टकबाट नसकाउनुहोस्।"})

        health = (
            "good"            if m > 30 and (data["revenue_growth"] or 0) >= 0 else
            "needs_attention" if m < 15 or (data["revenue_growth"] or 0) < -15 else
            "average"
        )
        summary = (
            f"यो महिना NPR {data['month_revenue']:,.0f} आम्दानी — "
            f"{m:.0f}% नाफा मार्जिन।"
        )

    else:
        # English insight cards (richer than before — product-specific)
        g = data["revenue_growth"]
        if g is not None:
            if g > 10:
                insights.append({"type":"revenue","confidence":"high",
                    "title": "Revenue Growing Well 📈",
                    "description": (
                        f"Revenue grew {g:.0f}% vs last month. "
                        f"{'Your top product ' + data['top_products'][0]['name'] + ' is leading the way.' if data['top_products'] else 'Keep the momentum going.'}"
                    ),
                    "action": "Stock up your best seller before it runs out."})
            elif g < -10:
                insights.append({"type":"warning","confidence":"high",
                    "title": "Revenue Declined This Month ⚠️",
                    "description": (
                        f"Revenue dropped {abs(g):.0f}% this month. "
                        f"{'Check if ' + data['low_stock_items'][0] + ' ran out of stock.' if data['low_stock_items'] else 'Consider a short promotion to drive sales.'}"
                    ),
                    "action": "Offer a 10% discount on your top product for 3 days."})
            else:
                insights.append({"type":"revenue","confidence":"medium",
                    "title": "Revenue is Steady 📊",
                    "description": "Revenue is similar to last month. A new product line or upsell could push it higher.",
                    "action": "Try adding one new product this month."})

        m = data["profit_margin"]
        if m < 20:
            insights.append({"type":"profit","confidence":"high",
                "title": "Profit Margin Needs Work 💡",
                "description": (
                    f"Your {m:.0f}% margin is below the 20-30% target. "
                    f"{'Consider raising prices on ' + data['top_products'][0]['name'] + '.' if data['top_products'] else 'Review your pricing on all products.'}"
                ),
                "action": "Raise prices on your top product by 5-8%."})
        elif m > 40:
            insights.append({"type":"profit","confidence":"high",
                "title": "Outstanding Profit Margin 🌟",
                "description": f"Your {m:.0f}% margin is excellent. Reinvest profits into inventory.",
                "action": "Use extra profit to buy more stock of your best seller."})
        else:
            insights.append({"type":"profit","confidence":"medium",
                "title": "Healthy Profit Margin ✅",
                "description": f"Your {m:.0f}% margin is healthy. Focus on volume to grow total profit.",
                "action": "Aim to increase daily transactions by 2-3."})

        if data["expense_by_cat"]:
            top_cat = max(data["expense_by_cat"], key=data["expense_by_cat"].get)
            amt     = data["expense_by_cat"][top_cat]
            pct     = round(amt / data["month_expenses"] * 100) if data["month_expenses"] > 0 else 0
            insights.append({"type":"expense","confidence":"high",
                "title": f"Biggest Cost: {top_cat.title()} 💸",
                "description": (
                    f"{top_cat.title()} is your biggest expense — NPR {amt:,.0f} ({pct}% of total). "
                    f"See if any of this can be reduced without hurting quality."
                ),
                "action": f"Find 1-2 ways to cut {top_cat} costs by 10% next month."})

        if data["low_stock_items"]:
            items = ", ".join(data["low_stock_items"][:3])
            insights.append({"type":"inventory","confidence":"high",
                "title": "Low Stock Warning 📦",
                "description": f"Running low on: {items}. Stockouts mean lost sales and unhappy customers.",
                "action": f"Restock {data['low_stock_items'][0]} today."})
        elif data["top_products"]:
            best = data["top_products"][0]
            insights.append({"type":"product","confidence":"high",
                "title": f"Star Product: {best['name']} 🏆",
                "description": (
                    f"{best['name']} earned NPR {best['revenue']:,.0f} this month "
                    f"with a {best['margin']:.0f}% margin. Keep it always in stock."
                ),
                "action": f"Never let {best['name']} go out of stock."})

        health = (
            "good"            if m > 30 and (data["revenue_growth"] or 0) >= 0 else
            "needs_attention" if m < 15 or  (data["revenue_growth"] or 0) < -15 else
            "average"
        )
        summary = (
            f"This month: NPR {data['month_revenue']:,.0f} revenue, "
            f"{m:.0f}% profit margin."
        )

    return {
        "insights":       insights[:4],
        "overall_health": health,
        "summary":        summary,
        "source":         "rule",
    }


# ─────────────────────────────────────────────────────────────────────────────
# AI prompt builder
# ─────────────────────────────────────────────────────────────────────────────
def build_prompt(
    data: dict,
    user_name: str,
    lang: str = "en",
    accepted_types: Optional[list[str]] = None,
    rejected_types: Optional[list[str]] = None,
) -> str:
    top_prods = "\n".join(
        f"  - {p['name']}: NPR {p['revenue']:,.0f} revenue, NPR {p['profit']:,.0f} profit, {p['margin']}% margin"
        for p in data["top_products"]
    ) or "  - No sales this month"
    exp_breakdown = "\n".join(
        f"  - {cat}: NPR {amt:,.0f}" for cat, amt in data["expense_by_cat"].items()
    ) or "  - No expenses"
    low_stock_text = ", ".join(data["low_stock_items"]) if data["low_stock_items"] else "None"
    growth_text    = f"{data['revenue_growth']:+.1f}%" if data["revenue_growth"] is not None else "N/A"

    lang_instruction = (
        "Respond ENTIRELY in Nepali language (Devanagari script). "
        "All titles, descriptions and actions must be in Nepali."
        if lang == "np" else
        "Respond in clear, friendly English. Avoid jargon — write like a helpful friend, not a spreadsheet."
    )

    accepted_types = accepted_types or []
    rejected_types = rejected_types or []

    pref_block = ""
    if accepted_types or rejected_types:
        pref_block = "\nUser preference (from accept/reject feedback):\n"
        if accepted_types:
            pref_block += f"- Prefer types: {', '.join(accepted_types)}\n"
        if rejected_types:
            pref_block += f"- Avoid types: {', '.join(rejected_types)}\n"

    return f"""You are a friendly business advisor for small vendors in Nepal.
{lang_instruction}

Analyse {user_name}'s business for {data['month']}:

Revenue: NPR {data['month_revenue']:,.0f}
Profit:  NPR {data['month_profit']:,.0f}
Margin:  {data['profit_margin']}%
Expenses: NPR {data['month_expenses']:,.0f}
Revenue growth vs last month: {growth_text}
Transactions: {data['transaction_count']}

TOP PRODUCTS:
{top_prods}

EXPENSES:
{exp_breakdown}

LOW STOCK: {low_stock_text}

{pref_block}

Return ONLY valid JSON (no markdown, no extra text):
{{
  "insights": [
    {{
      "type": "revenue|profit|expense|inventory|product|warning|tip|pricing|forecast",
      "title": "Short title, max 8 words",
      "description": "2-3 sentences. Name the specific product or category. Be conversational.",
      "confidence": "high|medium|low",
      "action": "One specific action to take today or this week"
    }}
  ],
  "overall_health": "good|average|needs_attention",
  "summary": "One sentence overall health summary, mention specific numbers"
}}
Provide exactly 4 insights."""


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/insights?lang=en|ne
# ─────────────────────────────────────────────────────────────────────────────
@insights_bp.route("", methods=["GET"])
@jwt_required()
def get_insights():
    user_id = int(get_jwt_identity())
    user    = User.query.get(user_id)
    lang    = request.args.get("lang", "en").lower()
    if lang not in SUPPORTED_LANGS:
        lang = "en"

    try:
        data = gather_business_data(user_id)
        name = (user.name or "Business Owner") if user else "Business Owner"

        # Feedback conditioning (Chapter 4: accept/reject should improve AI)
        # We only pass types; pricing/forecast recommendations are also saved as AIInsights.
        accepted_types = [
            r.type for r in (
                AIInsight.query
                .filter_by(user_id=user_id, decision="accepted")
                .order_by(AIInsight.decided_at.desc())
                .limit(15)
                .all()
            )
            if r.type
        ]
        rejected_types = [
            r.type for r in (
                AIInsight.query
                .filter_by(user_id=user_id, decision="rejected")
                .order_by(AIInsight.decided_at.desc())
                .limit(15)
                .all()
            )
            if r.type
        ]
        # Distinct while keeping order
        def _dedupe(xs: list[str]) -> list[str]:
            seen = set()
            out = []
            for x in xs:
                if x not in seen:
                    seen.add(x)
                    out.append(x)
            return out

        accepted_types = _dedupe(accepted_types)
        rejected_types = _dedupe(rejected_types)

        if _OLLAMA_AVAILABLE:
            try:
                import ollama
                prompt   = build_prompt(
                    data,
                    name,
                    lang,
                    accepted_types=accepted_types,
                    rejected_types=rejected_types,
                )
                response = ollama.chat(
                    model="llama3.2",
                    messages=[{"role": "user", "content": prompt}],
                    options={"temperature": 0.35, "num_predict": 1200},
                )
                raw   = response["message"]["content"].strip()
                start = raw.find("{")
                end   = raw.rfind("}") + 1
                if start != -1 and end > start:
                    result = json.loads(raw[start:end])
                    result["source"]        = "ai"
                    result["business_data"] = data
                    result["plain_tips"]    = generate_plain_tips(data, lang)
                    result["pricing"]       = generate_pricing_suggestions(data, lang)

                    # Save insights and attach IDs
                    for ins in result.get("insights", []):
                        ins["id"] = _save_insight(user_id, ins, source="ai")

                    # Ensure pricing + forecast exist in the panel and DB.
                    existing_types = {ins.get("type") for ins in result.get("insights", []) if ins.get("type")}

                    if "pricing" not in existing_types:
                        pricing_cards = convert_pricing_suggestions_to_insights(result.get("pricing", []), lang=lang)
                        for pc in pricing_cards:
                            pc["id"] = _save_insight(user_id, pc, source="ai")
                            result.setdefault("insights", []).append(pc)

                    if "forecast" not in existing_types:
                        forecast_cards = generate_forecast_insights(data, lang=lang)
                        for fc in forecast_cards:
                            fc["id"] = _save_insight(user_id, fc, source="ai")
                            result.setdefault("insights", []).append(fc)

                    return jsonify(result)
                raise ValueError("No JSON in Ollama response")
            except Exception as ai_err:
                log.warning("Ollama fallback: %s", ai_err)

        # Rule-based fallback (Ollama unavailable or failed)
        result                  = rule_based_insights(data, lang)
        result["business_data"] = data
        result["plain_tips"]    = generate_plain_tips(data, lang)
        result["pricing"]       = generate_pricing_suggestions(data, lang)

        # Save insights and attach IDs
        for ins in result.get("insights", []):
            ins["id"] = _save_insight(user_id, ins, source="rule")

        # Always append pricing + forecast in rule-based fallback.
        pricing_cards = convert_pricing_suggestions_to_insights(result.get("pricing", []), lang=lang)
        for pc in pricing_cards:
            pc["id"] = _save_insight(user_id, pc, source="rule")
            result.setdefault("insights", []).append(pc)

        forecast_cards = generate_forecast_insights(data, lang=lang)
        for fc in forecast_cards:
            fc["id"] = _save_insight(user_id, fc, source="rule")
            result.setdefault("insights", []).append(fc)

        return jsonify(result)

    except Exception as e:
        log.exception("insights error")
        return jsonify({"error": str(e)}), 500


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/insights/tips?lang=en|ne
# Returns {tips: [...]} — quick tips always available, no generate button needed
# ─────────────────────────────────────────────────────────────────────────────
@insights_bp.route("/tips", methods=["GET"])
@jwt_required()
def get_quick_tips():
    user_id = int(get_jwt_identity())
    lang    = request.args.get("lang", "en").lower()
    if lang not in SUPPORTED_LANGS:
        lang = "en"

    try:
        data = gather_business_data(user_id)
        tips = generate_plain_tips(data, lang)

        # Save tips and attach IDs
        for t in tips:
            t["id"] = _save_insight(user_id, t, source="rule")

        return jsonify({
            "tips":    tips,
            "source":  "rule",
            "lang":    lang,
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ─────────────────────────────────────────────────────────────────────────────
# POST /api/insights/chat?lang=en|ne
# ─────────────────────────────────────────────────────────────────────────────
def _rule_chat(message: str, data: dict, lang: str = "en") -> str:
    msg = message.lower()
    f   = lambda n: f"NPR {n:,.0f}"

    if lang == "np":
        if any(w in msg for w in ["आम्दानी", "कमाई", "revenue", "sale", "earn"]):
            return (f"यो महिना {f(data['month_revenue'])} आम्दानी भयो — "
                    f"{data['transaction_count']} बिक्री। नाफा: {f(data['month_profit'])} ({data['profit_margin']}%)।")
        if any(w in msg for w in ["नाफा", "मार्जिन", "profit", "margin"]):
            m = data["profit_margin"]
            note = "उत्कृष्ट!" if m >= 30 else "राम्रो।" if m >= 20 else "सुधार आवश्यक।"
            return f"नाफा मार्जिन: {m}%। {note} यो महिना शुद्ध नाफा: {f(data['net_profit'])}।"
        if any(w in msg for w in ["खर्च", "expense", "cost"]):
            cats = data["expense_by_cat"]
            if not cats:
                return "यो महिना कुनै खर्च रेकर्ड भएको छैन।"
            top_cat = max(cats, key=cats.get)
            return f"कुल खर्च: {f(data['month_expenses'])}। सबैभन्दा ठूलो: {top_cat} — {f(cats[top_cat])}।"
        if any(w in msg for w in ["स्टक", "stock", "inventory", "कम"]):
            items = data["low_stock_items"]
            if not items:
                return "सबै स्टक ठीकठाक छ! कुनै वस्तु कम छैन। ✅"
            return f"⚠️ {len(items)} वस्तु कम छ: {', '.join(items[:3])}। इन्भेन्टरी पेजमा जाएर रिस्टक गर्नुहोस्।"
        return (f"{data['month']} सारांश: आम्दानी {f(data['month_revenue'])}, "
                f"नाफा {f(data['month_profit'])} ({data['profit_margin']}% मार्जिन), "
                f"खर्च {f(data['month_expenses'])}।")

    # English fallback chat
    if any(w in msg for w in ["revenue", "sale", "earn", "income", "how much"]):
        return (f"This month: {f(data['month_revenue'])} from {data['transaction_count']} transactions. "
                f"Profit: {f(data['month_profit'])} ({data['profit_margin']}% margin).")
    if any(w in msg for w in ["profit", "margin"]):
        m    = data["profit_margin"]
        note = "Excellent!" if m >= 30 else "Good." if m >= 20 else "Below target — review pricing." if m >= 10 else "Very low — costs too high."
        return f"Profit margin: {m}%. {note} Net profit: {f(data['net_profit'])}."
    if any(w in msg for w in ["expense", "cost", "spend"]):
        cats = data["expense_by_cat"]
        if not cats:
            return "No expenses recorded this month yet."
        top_cat = max(cats, key=cats.get)
        pct     = round(cats[top_cat] / data["month_expenses"] * 100) if data["month_expenses"] else 0
        return (f"Total expenses: {f(data['month_expenses'])}. "
                f"Biggest: {top_cat} at {f(cats[top_cat])} ({pct}%).")
    if any(w in msg for w in ["stock", "inventory", "low"]):
        items = data["low_stock_items"]
        if not items:
            return "All inventory looks good — no items running low. ✅"
        return f"⚠️ {len(items)} item(s) low: {', '.join(items[:3])}. Head to Inventory to restock."
    if any(w in msg for w in ["best", "top", "product"]):
        prods = data["top_products"]
        if not prods:
            return "No sales yet. Start recording to see your best products."
        p = prods[0]
        return f"Best: '{p['name']}' — {f(p['revenue'])} revenue, {f(p['profit'])} profit, {p['margin']}% margin."
    return (f"Your {data['month']} snapshot: Revenue {f(data['month_revenue'])}, "
            f"Profit {f(data['month_profit'])} ({data['profit_margin']}% margin), "
            f"Expenses {f(data['month_expenses'])}.")


@insights_bp.route("/chat", methods=["POST"])
@jwt_required()
def business_chat():
    user_id = int(get_jwt_identity())
    user    = User.query.get(user_id)
    data_in = request.get_json() or {}
    message = (data_in.get("message") or "").strip()
    lang    = data_in.get("lang", "en").lower()
    if lang not in SUPPORTED_LANGS:
        lang = "en"

    if not message:
        return jsonify({"error": "message required"}), 400

    try:
        ctx  = gather_business_data(user_id)
        name = (user.name or "Business Owner") if user else "Business Owner"
    except Exception as e:
        return jsonify({"error": f"Could not load business data: {str(e)}"}), 500

    if _OLLAMA_AVAILABLE:
        try:
            import ollama
            lang_instruction = (
                "Reply ENTIRELY in Nepali (Devanagari). Be brief and friendly."
                if lang == "np" else
                "Reply in friendly, plain English. Be concise — 3-4 sentences."
            )
            system_prompt = f"""You are an AI business advisor for a small vendor in Nepal.
{lang_instruction}

Their data for {ctx['month']}:
Revenue: NPR {ctx['month_revenue']:,.0f} | Profit: NPR {ctx['month_profit']:,.0f} | Margin: {ctx['profit_margin']}%
Transactions: {ctx['transaction_count']} | Low Stock: {json.dumps(ctx['low_stock_items'])}
Top Products: {json.dumps(ctx['top_products'][:3])}
Expenses: {json.dumps(ctx['expense_by_cat'])}"""

            response = ollama.chat(
                model="llama3.2",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user",   "content": message},
                ],
            )
            return jsonify({"reply": response["message"]["content"], "source": "ai"})
        except Exception:
            pass

    return jsonify({"reply": _rule_chat(message, ctx, lang), "source": "rule"})


# ─────────────────────────────────────────────────────────────────────────────
# POST /api/insights/feedback
# ─────────────────────────────────────────────────────────────────────────────
@insights_bp.route("/feedback", methods=["POST"])
@jwt_required()
def save_feedback():
    user_id = int(get_jwt_identity())
    data    = request.get_json(silent=True) or {}
    decision = data.get("decision", "")
    if decision not in ("accepted", "rejected"):
        return jsonify({"error": "decision must be 'accepted' or 'rejected'"}), 422

    insight_id = data.get("id")
    record = None
    if insight_id and isinstance(insight_id, int):
        record = AIInsight.query.filter_by(id=insight_id, user_id=user_id).first()

    if record:
        record.decision   = decision
        record.decided_at = datetime.now(timezone.utc)
        db.session.commit()
        return jsonify({"ok": True, "id": record.id, "updated": True}), 200

    # Fallback to creating new (for instances where ID wasn't provided or found)
    confidence     = data.get("confidence", "medium")
    confidence_pct = data.get("confidence_pct") or _confidence_pct(confidence)

    record = AIInsight(
        user_id=user_id, title=data.get("title",""),
        type=data.get("type","tip"), confidence=confidence,
        confidence_pct=confidence_pct, description=data.get("description",""),
        action=data.get("action",""), decision=decision,
        source=data.get("source","rule"),
        decided_at=datetime.now(timezone.utc),
    )
    db.session.add(record)
    db.session.commit()
    return jsonify({"ok": True, "id": record.id}), 201


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/insights/history
# ─────────────────────────────────────────────────────────────────────────────
@insights_bp.route("/history", methods=["GET"])
@jwt_required()
def get_history():
    user_id  = int(get_jwt_identity())
    decision = request.args.get("decision", "all")
    limit    = request.args.get("limit", 50, type=int)
    q = AIInsight.query.filter_by(user_id=user_id)
    if decision in ("accepted", "rejected"):
        q = q.filter_by(decision=decision)
    records = q.order_by(AIInsight.created_at.desc()).limit(limit).all()
    return jsonify({"history": [r.to_dict() for r in records], "total": len(records)})