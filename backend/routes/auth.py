from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token, create_refresh_token,
    jwt_required, get_jwt_identity
)
from werkzeug.security import generate_password_hash, check_password_hash
from extensions import db
from models import User
from datetime import datetime, timezone, timedelta
import secrets, os

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

VALID_ROLES = {"street_vendor", "solo_entrepreneur", "admin"}

# ── Whether to expose reset token in API response (dev convenience) ──────────
# Set MAIL_SERVER in .env to enable real email; without it we return the token
# directly so the feature is still demo-able during development.
DEV_MODE = not bool(os.environ.get("MAIL_SERVER"))


# ─────────────────────────────────────────────────────────────────────────────
# Register
# ─────────────────────────────────────────────────────────────────────────────
@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    name          = (data.get("name")          or "").strip()
    email         = (data.get("email")         or "").strip().lower()
    password      = (data.get("password")      or "")
    business_name = (data.get("business_name") or "").strip()
    role          = (data.get("role")          or "street_vendor").strip()

    if not name:                              return jsonify({"error": "Name is required"}), 422
    if not email:                             return jsonify({"error": "Email is required"}), 422
    if not password or len(password) < 6:     return jsonify({"error": "Password must be at least 6 characters"}), 422
    if role not in VALID_ROLES:               role = "street_vendor"

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already registered"}), 409

    user = User(
        name          = name,
        email         = email,
        password_hash = generate_password_hash(password),
        business_name = business_name or name,
        role          = role,
        created_at    = datetime.now(timezone.utc),
    )
    db.session.add(user)
    db.session.commit()

    access_token  = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))

    return jsonify({
        "message":       "Account created successfully",
        "access_token":  access_token,
        "refresh_token": refresh_token,
        "user":          user.to_dict(),
    }), 201


# ─────────────────────────────────────────────────────────────────────────────
# Login
# ─────────────────────────────────────────────────────────────────────────────
@auth_bp.route("/login", methods=["POST"])
def login():
    data     = request.get_json(silent=True) or {}
    email    = (data.get("email")    or "").strip().lower()
    password = (data.get("password") or "")

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 422

    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password"}), 401

    access_token  = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))

    return jsonify({
        "message":       "Login successful",
        "access_token":  access_token,
        "refresh_token": refresh_token,
        "user":          user.to_dict(),
    })


# ─────────────────────────────────────────────────────────────────────────────
# Refresh token
# ─────────────────────────────────────────────────────────────────────────────
@auth_bp.route("/refresh", methods=["POST"])
@jwt_required(refresh=True)
def refresh():
    user_id      = get_jwt_identity()
    access_token = create_access_token(identity=user_id)
    return jsonify({"access_token": access_token})


# ─────────────────────────────────────────────────────────────────────────────
# Get current user
# ─────────────────────────────────────────────────────────────────────────────
@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    user_id = int(get_jwt_identity())
    user    = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify(user.to_dict())


# ─────────────────────────────────────────────────────────────────────────────
# Forgot Password  ← NEW
# POST /api/auth/forgot-password
# Body: { "email": "user@example.com" }
#
# Generates a secure 32-byte token, stores it + 1-hour expiry on the User row.
# In production (MAIL_SERVER set): sends an email with the reset link.
# In dev mode   (no MAIL_SERVER) : returns the token in the response body so
#               you can demo the feature without an email server.
# ─────────────────────────────────────────────────────────────────────────────
@auth_bp.route("/forgot-password", methods=["POST"])
def forgot_password():
    data  = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()

    if not email:
        return jsonify({"error": "Email is required"}), 422

    user = User.query.filter_by(email=email).first()

    # Always respond 200 even if email not found — prevents user enumeration
    if not user:
        return jsonify({"message": "If that email is registered, a reset link has been sent."}), 200

    # Generate token + expiry (1 hour)
    token   = secrets.token_urlsafe(32)
    expires = datetime.now(timezone.utc) + timedelta(hours=1)

    user.reset_token         = token
    user.reset_token_expires = expires
    db.session.commit()

    # ── Production: send email ───────────────────────────────────────────
    if not DEV_MODE:
        try:
            _send_reset_email(user.email, user.name, token)
        except Exception as e:
            print(f"⚠️  Email send failed: {e}")
            # Don't expose the error to client

    # ── Dev mode: return token in response ───────────────────────────────
    response = {"message": "If that email is registered, a reset link has been sent."}
    if DEV_MODE:
        response["reset_token"] = token          # frontend shows this in a yellow notice
        response["dev_note"]    = "Set MAIL_SERVER in .env to enable real email delivery"

    return jsonify(response), 200


# ─────────────────────────────────────────────────────────────────────────────
# Reset Password  ← NEW
# POST /api/auth/reset-password
# Body: { "token": "...", "new_password": "..." }
# ─────────────────────────────────────────────────────────────────────────────
@auth_bp.route("/reset-password", methods=["POST"])
def reset_password():
    data         = request.get_json(silent=True) or {}
    token        = (data.get("token")        or "").strip()
    new_password = (data.get("new_password") or "")

    if not token:
        return jsonify({"error": "Reset token is required"}), 422
    if len(new_password) < 6:
        return jsonify({"error": "Password must be at least 6 characters"}), 422

    user = User.query.filter_by(reset_token=token).first()

    if not user:
        return jsonify({"error": "Invalid or expired reset token"}), 400

    # Check expiry — reset_token_expires is stored as UTC
    now = datetime.now(timezone.utc)
    exp = user.reset_token_expires
    if exp:
        # Make timezone-aware if stored as naive datetime
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if now > exp:
            return jsonify({"error": "Reset token has expired. Please request a new one."}), 400

    # All good — update password and clear token
    user.password_hash       = generate_password_hash(new_password)
    user.reset_token         = None
    user.reset_token_expires = None
    db.session.commit()

    return jsonify({"message": "Password reset successfully. Please sign in."}), 200


# ─────────────────────────────────────────────────────────────────────────────
# Email helper (production only — requires Flask-Mail in requirements.txt)
# ─────────────────────────────────────────────────────────────────────────────
def _send_reset_email(to_email, name, token):
    """Sends a password-reset email. Only called when MAIL_SERVER is set."""
    from flask_mail import Mail, Message
    from flask import current_app

    mail         = Mail(current_app)
    frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:5173")
    reset_link   = f"{frontend_url}/forgot-password?token={token}"

    msg = Message(
        subject    = "PocketProfit — Reset Your Password",
        sender     = os.environ.get("MAIL_DEFAULT_SENDER", "noreply@pocketprofit.app"),
        recipients = [to_email],
    )
    msg.body = (
        f"Hi {name},\n\n"
        f"Click the link below to reset your PocketProfit password:\n\n"
        f"{reset_link}\n\n"
        f"This link expires in 1 hour.\n\n"
        f"If you didn't request this, please ignore this email.\n\n"
        f"– PocketProfit Team"
    )
    msg.html = f"""
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px">
      <h2 style="color:#78350F;font-size:22px;margin-bottom:8px">Reset your password</h2>
      <p style="color:#92400E;font-size:14px;line-height:1.6;margin-bottom:24px">
        Hi {name}, click the button below to create a new password for your PocketProfit account.
        This link expires in <strong>1 hour</strong>.
      </p>
      <a href="{reset_link}"
         style="display:inline-block;padding:14px 28px;background:linear-gradient(135deg,#92400E,#D97706);
                color:#fff;border-radius:12px;text-decoration:none;font-weight:700;font-size:15px">
        Reset Password →
      </a>
      <p style="color:#C4A882;font-size:12px;margin-top:24px">
        If you didn't request this, ignore this email. Your password won't change.
      </p>
    </div>
    """
    mail.send(msg)