"""
alert_scheduler.py
──────────────────
APScheduler background job — runs every 24 hours at 07:00 Nepal time (UTC+5:45).

Checks ALL users' inventory and automatically creates InventoryAlert records for:
  • out_of_stock  — quantity == 0
  • low_stock     — 0 < quantity ≤ reorder_level
  • expiry        — expiry_date within 3 days (or already expired)

Usage in app.py (inside create_app):
    from utils.alert_scheduler import init_scheduler
    init_scheduler(app)
"""

import logging
from datetime import date, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

logger = logging.getLogger(__name__)

_scheduler: BackgroundScheduler | None = None

EXPIRY_WARN_DAYS = 3


# ─────────────────────────────────────────────────────────────────────────────
# Core check logic
# ─────────────────────────────────────────────────────────────────────────────
def run_inventory_check(app):
    """
    Scans every active user's inventory.
    Creates alerts for low/out-of-stock and upcoming expiry.
    Safe to call multiple times — never creates duplicate alerts.
    Returns the number of new alerts created.
    """
    with app.app_context():
        from extensions import db
        from models import Inventory, InventoryAlert, User

        users         = User.query.filter_by(is_active=True).all()
        total_created = 0
        today         = date.today()

        for user in users:
            items = Inventory.query.filter_by(user_id=user.id).all()

            for item in items:
                qty     = float(item.quantity)
                reorder = float(item.reorder_level or 5)

                # ── Stock-level alert ────────────────────────────────────
                if qty == 0:
                    a_type = "out_of_stock"
                    msg    = (f"'{item.item_name}' is OUT OF STOCK. "
                              f"Restock immediately to avoid losing sales!")
                elif qty <= reorder:
                    a_type = "low_stock"
                    msg    = (f"'{item.item_name}' is running low — "
                              f"{qty} {item.unit} left "
                              f"(reorder level: {reorder}).")
                else:
                    a_type = None
                    # Resolve any open stock alerts if stock is healthy again
                    InventoryAlert.query.filter(
                        InventoryAlert.user_id      == user.id,
                        InventoryAlert.inventory_id == item.id,
                        InventoryAlert.is_resolved  == False,
                        InventoryAlert.alert_type.in_(["low_stock", "out_of_stock"])
                    ).update({"is_resolved": True}, synchronize_session=False)

                if a_type:
                    # Keep is_low_stock flag in sync
                    item.is_low_stock = True
                    existing = InventoryAlert.query.filter_by(
                        user_id=user.id, inventory_id=item.id,
                        alert_type=a_type, is_resolved=False,
                    ).first()
                    if not existing:
                        db.session.add(InventoryAlert(
                            user_id=user.id, inventory_id=item.id,
                            alert_type=a_type, message=msg,
                        ))
                        total_created += 1
                    # Resolve the OTHER type
                    other = "low_stock" if a_type == "out_of_stock" else "out_of_stock"
                    InventoryAlert.query.filter_by(
                        user_id=user.id, inventory_id=item.id,
                        alert_type=other, is_resolved=False,
                    ).update({"is_resolved": True})
                else:
                    item.is_low_stock = False

                # ── Expiry alert ─────────────────────────────────────────
                if item.expiry_date:
                    days_left = (item.expiry_date - today).days

                    if days_left <= EXPIRY_WARN_DAYS:
                        if days_left < 0:
                            exp_msg = (f"'{item.item_name}' EXPIRED "
                                       f"{abs(days_left)} day(s) ago!")
                        elif days_left == 0:
                            exp_msg = (f"'{item.item_name}' expires TODAY — "
                                       f"sell immediately!")
                        else:
                            exp_msg = (f"'{item.item_name}' expires in "
                                       f"{days_left} day(s) — sell fast!")

                        existing_exp = InventoryAlert.query.filter_by(
                            user_id=user.id, inventory_id=item.id,
                            alert_type="expiry", is_resolved=False,
                        ).first()
                        if not existing_exp:
                            db.session.add(InventoryAlert(
                                user_id=user.id, inventory_id=item.id,
                                alert_type="expiry", message=exp_msg,
                            ))
                            total_created += 1
                    else:
                        # Expiry no longer imminent — resolve old alert
                        InventoryAlert.query.filter_by(
                            user_id=user.id, inventory_id=item.id,
                            alert_type="expiry", is_resolved=False,
                        ).update({"is_resolved": True})

        db.session.commit()
        logger.info(
            f"[InventoryScheduler] Check complete — "
            f"{len(users)} user(s) scanned, {total_created} new alert(s) created."
        )
        return total_created


# ─────────────────────────────────────────────────────────────────────────────
# Scheduler init
# ─────────────────────────────────────────────────────────────────────────────
def init_scheduler(app):
    """
    Starts the APScheduler background thread.
    Call once from create_app() or app.py after the app is fully set up.

    Schedule: daily at 07:00 Nepal Standard Time (UTC+5:45 = 01:15 UTC).
    Also runs once immediately on startup so alerts are fresh.

    Add to requirements.txt:
        APScheduler==3.10.4
    """
    global _scheduler

    if _scheduler is not None:
        logger.warning("[InventoryScheduler] Already running — skipping init.")
        return

    _scheduler = BackgroundScheduler(daemon=True)

    # Runs daily at 01:15 UTC = 07:00 NST
    _scheduler.add_job(
        func            = run_inventory_check,
        args            = [app],
        trigger         = CronTrigger(hour=1, minute=15, timezone="UTC"),
        id              = "daily_inventory_alert_check",
        name            = "Daily Inventory Alert Check",
        replace_existing = True,
        max_instances   = 1,
        misfire_grace_time = 3600,   # if the job misfires, run within 1 hour
    )

    _scheduler.start()
    logger.info("[InventoryScheduler] Started — daily job at 07:00 NST.")

    # Immediate startup check so alerts are populated without waiting 24h
    try:
        run_inventory_check(app)
        logger.info("[InventoryScheduler] Startup check completed.")
    except Exception as e:
        logger.warning(f"[InventoryScheduler] Startup check failed: {e}")


def shutdown_scheduler():
    """Gracefully stop the scheduler on app teardown."""
    global _scheduler
    if _scheduler and _scheduler.running:
        _scheduler.shutdown(wait=False)
        logger.info("[InventoryScheduler] Stopped.")