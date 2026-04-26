from extensions import db
from datetime   import datetime, timezone
import json


# ─────────────────────────────────────────────────────────────────────────────
# User
# ─────────────────────────────────────────────────────────────────────────────
class User(db.Model):
    __tablename__ = 'users'
    id            = db.Column(db.Integer,     primary_key=True)
    name          = db.Column(db.String(120), nullable=False)
    email         = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    business_name = db.Column(db.String(200))
    role          = db.Column(db.String(50),  default='street_vendor')
    is_active           = db.Column(db.Boolean,     default=True)
    created_at          = db.Column(db.DateTime,    default=lambda: datetime.now(timezone.utc))
    reset_token         = db.Column(db.String(100), unique=True, nullable=True)
    reset_token_expires = db.Column(db.DateTime,    nullable=True)

    # ── NEW: added for SoloProfilePage preferences tab ────────────────────────
    # Works for both roles — street_vendor can also store language/notif prefs
    language           = db.Column(db.String(5),  default='en')   # 'en' | 'np'
    notification_prefs = db.Column(db.Text,       default='{}')   # JSON string

    def get_notification_prefs(self):
        try:
            return json.loads(self.notification_prefs or '{}')
        except Exception:
            return {}

    def to_dict(self):
        return {
            'id':                 self.id,
            'name':               self.name,
            'email':              self.email,
            'business_name':      self.business_name,
            'role':               self.role,
            'is_active':          self.is_active if self.is_active is not None else True,
            'language':           self.language or 'en',
            'notification_prefs': self.get_notification_prefs(),
            'created_at':         str(self.created_at),
        }


# ─────────────────────────────────────────────────────────────────────────────
# Sale
# ─────────────────────────────────────────────────────────────────────────────
class Sale(db.Model):
    __tablename__    = 'sales'
    id               = db.Column(db.Integer,        primary_key=True)
    user_id          = db.Column(db.Integer,        db.ForeignKey('users.id'), nullable=False)
    product_name     = db.Column(db.String(200),    nullable=False)
    quantity         = db.Column(db.Numeric(10, 3), nullable=False)
    unit             = db.Column(db.String(50),     default='pcs')
    cost_price       = db.Column(db.Numeric(10, 2))
    selling_price    = db.Column(db.Numeric(10, 2))
    total_revenue    = db.Column(db.Numeric(12, 2))
    total_cost       = db.Column(db.Numeric(12, 2))
    profit           = db.Column(db.Numeric(12, 2))
    profit_margin    = db.Column(db.Numeric(6,  2))
    transaction_date = db.Column(db.Date,           nullable=False)
    notes            = db.Column(db.Text)
    photo_url        = db.Column(db.String(500))
    created_at       = db.Column(db.DateTime,       default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            'id':               self.id,
            'product_name':     self.product_name,
            'quantity':         float(self.quantity),
            'unit':             self.unit,
            'cost_price':       float(self.cost_price    or 0),
            'selling_price':    float(self.selling_price or 0),
            'total_revenue':    float(self.total_revenue or 0),
            'total_cost':       float(self.total_cost    or 0),
            'profit':           float(self.profit        or 0),
            'profit_margin':    float(self.profit_margin or 0),
            'transaction_date': str(self.transaction_date),
            'notes':            self.notes or '',
            'photo_url':        self.photo_url,
        }


# ─────────────────────────────────────────────────────────────────────────────
# Expense
# ─────────────────────────────────────────────────────────────────────────────
class Expense(db.Model):
    __tablename__ = 'expenses'
    id            = db.Column(db.Integer,        primary_key=True)
    user_id       = db.Column(db.Integer,        db.ForeignKey('users.id'), nullable=False)
    category      = db.Column(db.String(50),     nullable=False)
    description   = db.Column(db.String(300),    nullable=False)
    amount        = db.Column(db.Numeric(12, 2), nullable=False)
    expense_date  = db.Column(db.Date,           nullable=False)
    notes         = db.Column(db.Text)
    created_at    = db.Column(db.DateTime,       default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            'id':           self.id,
            'category':     self.category,
            'description':  self.description,
            'amount':       float(self.amount),
            'expense_date': str(self.expense_date),
            'notes':        self.notes or '',
            'created_at':   str(self.created_at),
        }


# ─────────────────────────────────────────────────────────────────────────────
# Inventory
# ─────────────────────────────────────────────────────────────────────────────
class Inventory(db.Model):
    __tablename__  = 'inventory'
    id             = db.Column(db.Integer,        primary_key=True)
    user_id        = db.Column(db.Integer,        db.ForeignKey('users.id'), nullable=False)
    item_name      = db.Column(db.String(200),    nullable=False)
    quantity       = db.Column(db.Numeric(10, 3), nullable=False)
    unit           = db.Column(db.String(50),     default='pcs')
    cost_price     = db.Column(db.Numeric(10, 2))
    selling_price  = db.Column(db.Numeric(10, 2))
    reorder_level  = db.Column(db.Numeric(10, 2), default=5)
    stock_value    = db.Column(db.Numeric(12, 2))
    is_low_stock   = db.Column(db.Boolean,        default=False)
    expiry_date    = db.Column(db.Date,           nullable=True)
    last_updated   = db.Column(db.DateTime,       default=lambda: datetime.now(timezone.utc))
    created_at     = db.Column(db.DateTime,       default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            'id':            self.id,
            'item_name':     self.item_name,
            'quantity':      float(self.quantity),
            'unit':          self.unit,
            'cost_price':    float(self.cost_price    or 0),
            'selling_price': float(self.selling_price or 0),
            'reorder_level': float(self.reorder_level or 5),
            'stock_value':   float(self.stock_value   or 0),
            'is_low_stock':  self.is_low_stock,
            'expiry_date':   str(self.expiry_date) if self.expiry_date else None,
            'last_updated':  str(self.last_updated),
            'created_at':    str(self.created_at),
        }


# ─────────────────────────────────────────────────────────────────────────────
# InventoryAlert
# ─────────────────────────────────────────────────────────────────────────────
class InventoryAlert(db.Model):
    __tablename__ = 'inventory_alerts'
    id            = db.Column(db.Integer,    primary_key=True)
    user_id       = db.Column(db.Integer,    db.ForeignKey('users.id'), nullable=False)
    inventory_id  = db.Column(db.Integer,    db.ForeignKey('inventory.id', ondelete='CASCADE'))
    alert_type    = db.Column(db.String(50), default='low_stock')
    item_name     = db.Column(db.String(200))
    message       = db.Column(db.Text)
    is_resolved   = db.Column(db.Boolean,   default=False)
    created_at    = db.Column(db.DateTime,  default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            'id':          self.id,
            'alert_type':  self.alert_type or 'low_stock',
            'item_name':   self.item_name,
            'message':     self.message,
            'is_resolved': self.is_resolved,
            'created_at':  str(self.created_at),
        }


# ─────────────────────────────────────────────────────────────────────────────
# Budget  (works for both roles — street_vendor will use same endpoint later)
# ─────────────────────────────────────────────────────────────────────────────
class Budget(db.Model):
    __tablename__ = 'budgets'
    id            = db.Column(db.Integer,        primary_key=True)
    user_id       = db.Column(db.Integer,        db.ForeignKey('users.id'), nullable=False)
    category      = db.Column(db.String(50),     nullable=False)
    monthly_limit = db.Column(db.Numeric(12, 2), nullable=False)
    created_at    = db.Column(db.DateTime,       default=lambda: datetime.now(timezone.utc))
    updated_at    = db.Column(db.DateTime,       default=lambda: datetime.now(timezone.utc))

    # One budget per category per user
    __table_args__ = (
        db.UniqueConstraint('user_id', 'category', name='uq_user_category_budget'),
    )

    def to_dict(self):
        return {
            'id':            self.id,
            'category':      self.category,
            'monthly_limit': float(self.monthly_limit),
            'updated_at':    str(self.updated_at),
        }


# ─────────────────────────────────────────────────────────────────────────────
# AIInsight  ← NEW  (Chapter 4 ERD: AI_INSIGHTS table)
# Stores every insight shown + the user's accept/reject decision
# Works for both roles — no role column needed
# ─────────────────────────────────────────────────────────────────────────────
class AIInsight(db.Model):
    __tablename__   = 'ai_insights'
    id              = db.Column(db.Integer,    primary_key=True)
    user_id         = db.Column(db.Integer,    db.ForeignKey('users.id'), nullable=False)
    title           = db.Column(db.String(200))
    type            = db.Column(db.String(50))          # revenue|profit|expense|inventory|product|pricing|forecast|warning|tip
    confidence      = db.Column(db.String(20))          # high | medium | low
    confidence_pct  = db.Column(db.Integer)             # 0–100 (derived from confidence label)
    description     = db.Column(db.Text)
    action          = db.Column(db.Text)                # recommended action text
    decision        = db.Column(db.String(20))          # accepted | rejected | None
    source          = db.Column(db.String(20), default='rule')  # ai | rule
    created_at      = db.Column(db.DateTime,  default=lambda: datetime.now(timezone.utc))
    decided_at      = db.Column(db.DateTime,  nullable=True)    # when user accepted/rejected

    def to_dict(self):
        return {
            'id':             self.id,
            'title':          self.title,
            'type':           self.type,
            'confidence':     self.confidence,
            'confidence_pct': self.confidence_pct,
            'description':    self.description,
            'action':         self.action,
            'decision':       self.decision,
            'source':         self.source,
            'created_at':     self.created_at.isoformat() if self.created_at else None,
            'decided_at':     self.decided_at.isoformat() if self.decided_at else None,
        }