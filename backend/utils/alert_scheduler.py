import logging
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from pytz import timezone
from datetime import datetime
from extensions import db

def run_daily_checks(app):
    from models import Inventory
    from routes.inventory import check_low_stock, check_expiry
    with app.app_context():
        logging.info(f"Running daily inventory checks at {datetime.now()}")
        items = Inventory.query.all()
        for item in items:
            check_low_stock(item, item.user_id)
            check_expiry(item, item.user_id)
        db.session.commit()
        logging.info("Daily inventory checks completed.")

def init_scheduler(app):
    scheduler = BackgroundScheduler()
    np_tz = timezone('Asia/Kathmandu')
    scheduler.add_job(
        func=run_daily_checks,
        args=[app],
        trigger=CronTrigger(hour=7, minute=0, timezone=np_tz),
        id='daily_inventory_check',
        name='Check low stock and expiry daily at 07:00 NPT',
        replace_existing=True,
    )
    scheduler.start()
    logging.info("APScheduler started: daily_inventory_check job scheduled for 07:00 NPT.")
