from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import User
from werkzeug.security import generate_password_hash, check_password_hash
import json

profile_bp = Blueprint("profile", __name__, url_prefix="/api/profile")


# ─────────────────────────────────────────────────────────────────────────────
# GET /api/profile  — fetch profile (both roles)
# ─────────────────────────────────────────────────────────────────────────────
@profile_bp.route("", methods=["GET"])
@jwt_required()
def get_profile():
    user_id = int(get_jwt_identity())
    user    = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify({
        "id":                 user.id,
        "name":               user.name,
        "email":              user.email,
        "business_name":      user.business_name,
        "role":               user.role,
        "language":           user.language or 'en',
        "notification_prefs": user.get_notification_prefs(),
        "created_at":         str(user.created_at) if user.created_at else None,
    })


# ─────────────────────────────────────────────────────────────────────────────
# PUT /api/profile  — update name / email / business_name (both roles)
# ─────────────────────────────────────────────────────────────────────────────
@profile_bp.route("", methods=["PUT"])
@jwt_required()
def update_profile():
    user_id = int(get_jwt_identity())
    user    = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.get_json(silent=True) or {}

    if "name" in data:
        if not data["name"].strip():
            return jsonify({"error": "Name cannot be empty"}), 422
        user.name = data["name"].strip()

    if "business_name" in data:
        user.business_name = data["business_name"].strip()

    if "email" in data:
        email = data["email"].strip().lower()
        if not email:
            return jsonify({"error": "Email cannot be empty"}), 422
        existing = User.query.filter(User.email == email, User.id != user_id).first()
        if existing:
            return jsonify({"error": "Email already in use"}), 409
        user.email = email

    if "language" in data:
        lang = data["language"].strip().lower()
        if lang in ("en", "np"):
            user.language = lang

    db.session.commit()
    return jsonify({
        "message":       "Profile updated",
        "name":          user.name,
        "email":         user.email,
        "business_name": user.business_name,
    })


# ─────────────────────────────────────────────────────────────────────────────
# PUT /api/profile/change-password  (both roles)
# ─────────────────────────────────────────────────────────────────────────────
@profile_bp.route("/change-password", methods=["PUT"])
@jwt_required()
def change_password():
    user_id = int(get_jwt_identity())
    user    = User.query.get(user_id)
    data    = request.get_json(silent=True) or {}

    current  = data.get("current_password", "")
    new_pass = data.get("new_password",     "")

    if not current or not new_pass:
        return jsonify({"error": "Both current and new password are required"}), 422
    if not check_password_hash(user.password_hash, current):
        return jsonify({"error": "Current password is incorrect"}), 401
    if len(new_pass) < 6:
        return jsonify({"error": "New password must be at least 6 characters"}), 422

    user.password_hash = generate_password_hash(new_pass)
    db.session.commit()
    return jsonify({"message": "Password changed successfully"})


# ─────────────────────────────────────────────────────────────────────────────
# PUT /api/profile/preferences  ← NEW
# Saves language and/or notification preferences (both roles)
# Body: { language?: "en"|"np", notification_prefs?: { low_stock, daily_summary, ai_insights } }
# ─────────────────────────────────────────────────────────────────────────────
@profile_bp.route("/preferences", methods=["PUT"])
@jwt_required()
def update_preferences():
    user_id = int(get_jwt_identity())
    user    = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.get_json(silent=True) or {}

    # Language preference
    if "language" in data:
        lang = data["language"].strip().lower()
        if lang not in ("en", "np"):
            return jsonify({"error": "language must be 'en' or 'np'"}), 422
        user.language = lang

    # Notification preferences — merge with existing so partial updates work
    if "notification_prefs" in data:
        existing = user.get_notification_prefs()
        incoming = data["notification_prefs"]
        if not isinstance(incoming, dict):
            return jsonify({"error": "notification_prefs must be an object"}), 422
        existing.update(incoming)          # merge (street_vendor can add its own keys later)
        user.notification_prefs = json.dumps(existing)

    db.session.commit()
    return jsonify({
        "message":            "Preferences saved",
        "language":           user.language,
        "notification_prefs": user.get_notification_prefs(),
    })