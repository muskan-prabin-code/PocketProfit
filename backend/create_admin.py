"""
Run this ONCE to create your admin account.
Usage:
  cd backend
  source venv/bin/activate
  python create_admin.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from extensions import db
from models import User
from werkzeug.security import generate_password_hash

app = create_app()

with app.app_context():
    email    = input("Admin email: ").strip()
    name     = input("Admin name: ").strip()
    password = input("Admin password: ").strip()

    if not email or not password:
        print("❌ Email and password required.")
        sys.exit(1)

    existing = User.query.filter_by(email=email).first()
    if existing:
        # Upgrade existing user to admin
        existing.role = 'admin'
        existing.name = name or existing.name
        db.session.commit()
        print(f"✅ Existing user '{email}' upgraded to admin.")
    else:
        admin = User(
            email         = email,
            name          = name or "Admin",
            password_hash = generate_password_hash(password),
            business_name = "PocketProfit Admin",
            role          = "admin",
        )
        db.session.add(admin)
        db.session.commit()
        print(f"✅ Admin account created: {email}")

    print("👉 Login at http://localhost:5173/login then go to /admin")