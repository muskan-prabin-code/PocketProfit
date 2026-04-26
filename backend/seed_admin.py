import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from werkzeug.security import generate_password_hash
from app import create_app
from extensions import db
from models import User

app = create_app()

with app.app_context():
    existing = User.query.filter_by(email="admin@pocketprofit.com").first()
    if existing:
        print("Admin already exists:", existing.email)
        sys.exit(0)

    admin = User(
        name          = "System Admin",
        email         = "admin@pocketprofit.com",
        password_hash = generate_password_hash("Admin@2025!"),
        business_name = "PocketProfit",
        role          = "admin",
    )

    db.session.add(admin)
    db.session.commit()

    print("Admin created!")
    print("Email:    admin@pocketprofit.com")
    print("Password: Admin@2025!")