from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from extensions import db
from config import Config


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    CORS(app, origins=["http://localhost:5173"], supports_credentials=True)
    db.init_app(app)
    JWTManager(app)

    from routes.auth      import auth_bp
    from routes.dashboard import dashboard_bp
    from routes.sales     import sales_bp
    from routes.expenses  import expenses_bp
    from routes.inventory import inventory_bp
    from routes.reports   import reports_bp
    from routes.insights  import insights_bp
    from routes.profile   import profile_bp
    from routes.admin     import admin_bp, complaints_bp, track_bp
    from routes.budgets   import budgets_bp          # ← NEW

    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(sales_bp)
    app.register_blueprint(expenses_bp)
    app.register_blueprint(inventory_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(insights_bp)
    app.register_blueprint(profile_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(complaints_bp)
    app.register_blueprint(track_bp)
    app.register_blueprint(budgets_bp)               # ← NEW

    with app.app_context():
        db.create_all()
        _run_migrations(app)

    # ── Daily automated stock alert job ──────────────────────────────────────
    # Runs every day at 07:00 Nepal time (UTC+5:45).
    # Creates InventoryAlert rows for out-of-stock, low-stock and expiring items
    # for ALL users — without any manual trigger needed.
    # Safe to call multiple times; the scheduler is a singleton.
    try:
        from utils.alert_scheduler import init_scheduler
        init_scheduler(app)
    except Exception as _sched_err:   # never crash the app if APScheduler missing
        import logging
        logging.getLogger(__name__).warning(
            "alert_scheduler not started: %s — install APScheduler to enable.", _sched_err
        )

    return app


def _run_migrations(app):
    """
    Safe, idempotent column-level migrations.
    Runs on every startup — skips columns that already exist.
    Add new columns here; never remove old ones.
    """
    from sqlalchemy import text, inspect
    with app.app_context():
        inspector = inspect(db.engine)

        def add_col(table, column, definition):
            try:
                cols = [c['name'] for c in inspector.get_columns(table)]
                if column not in cols:
                    with db.engine.connect() as conn:
                        conn.execute(text(f'ALTER TABLE {table} ADD COLUMN {column} {definition}'))
                        conn.commit()
                    print(f"✅ Migration: added {table}.{column}")
            except Exception as e:
                print(f"⚠️  Migration skip {table}.{column}: {e}")

        def drop_not_null(table, column):
            try:
                with db.engine.connect() as conn:
                    conn.execute(text(f'ALTER TABLE {table} ALTER COLUMN {column} DROP NOT NULL'))
                    conn.commit()
                print(f"✅ Migration: dropped NOT NULL on {table}.{column}")
            except Exception as e:
                # Might already be nullable or column missing
                pass

        def create_table_if_missing(create_sql):
            try:
                with db.engine.connect() as conn:
                    conn.execute(text(create_sql))
                    conn.commit()
            except Exception:
                pass  # table already exists — ignore

        def create_index_if_missing(idx_sql):
            try:
                with db.engine.connect() as conn:
                    conn.execute(text(idx_sql))
                    conn.commit()
            except Exception:
                pass

        # ── users ──────────────────────────────────────────────────────────────
        add_col('users', 'name',               'VARCHAR(120)')
        add_col('users', 'business_name',      'VARCHAR(200)')
        add_col('users', 'role',               "VARCHAR(50) DEFAULT 'street_vendor'")
        add_col('users', 'created_at',         'TIMESTAMP WITH TIME ZONE DEFAULT NOW()')
        # NEW: profile preferences (solo + street vendor)
        add_col('users', 'language',           "VARCHAR(5) DEFAULT 'en'")
        add_col('users', 'notification_prefs', "TEXT DEFAULT '{}'")
        add_col('users', 'reset_token',         'VARCHAR(100)')
        add_col('users', 'reset_token_expires', 'TIMESTAMP')

        # ── sales ──────────────────────────────────────────────────────────────
        add_col('sales', 'unit',               "VARCHAR(50) DEFAULT 'pcs'")
        add_col('sales', 'cost_price',         'NUMERIC(10,2)')
        add_col('sales', 'selling_price',      'NUMERIC(10,2)')
        add_col('sales', 'total_cost',         'NUMERIC(12,2)')
        add_col('sales', 'profit_margin',      'NUMERIC(6,2)')
        add_col('sales', 'notes',              'TEXT')
        add_col('sales', 'photo_url',          'VARCHAR(500)')

        # ── inventory ──────────────────────────────────────────────────────────
        add_col('inventory', 'expiry_date',    'DATE')
        add_col('inventory', 'cost_price',     'NUMERIC(10,2)')
        add_col('inventory', 'selling_price',  'NUMERIC(10,2)')
        add_col('inventory', 'reorder_level',  'NUMERIC(10,2) DEFAULT 5')
        add_col('inventory', 'stock_value',    'NUMERIC(12,2)')
        add_col('inventory', 'is_low_stock',   'BOOLEAN DEFAULT FALSE')
        add_col('inventory', 'last_updated',   'TIMESTAMP WITH TIME ZONE DEFAULT NOW()')

        # ── inventory_alerts ───────────────────────────────────────────────────
        add_col('inventory_alerts', 'alert_type', "VARCHAR(50) DEFAULT 'low_stock'")
        add_col('inventory_alerts', 'item_name',  'VARCHAR(200)')

        # ── complaints (new table) ──────────────────────────────────────────────
        create_table_if_missing("""
            CREATE TABLE IF NOT EXISTS complaints (
                id          SERIAL PRIMARY KEY,
                user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title       VARCHAR(300) NOT NULL,
                description TEXT NOT NULL,
                category    VARCHAR(100) DEFAULT 'general',
                status      VARCHAR(50)  DEFAULT 'open',
                admin_notes TEXT,
                created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                updated_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            )
        """)

        # ── feature_logs (new table) ────────────────────────────────────────────
        create_table_if_missing("""
            CREATE TABLE IF NOT EXISTS feature_logs (
                id         SERIAL PRIMARY KEY,
                user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                feature    VARCHAR(100) NOT NULL,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            )
        """)
        create_index_if_missing("CREATE INDEX IF NOT EXISTS idx_feature_logs_feature ON feature_logs(feature)")
        create_index_if_missing("CREATE INDEX IF NOT EXISTS idx_feature_logs_user    ON feature_logs(user_id)")

        # ── budgets (new table) ─────────────────────────────────────────────────
        create_table_if_missing("""
            CREATE TABLE IF NOT EXISTS budgets (
                id            SERIAL PRIMARY KEY,
                user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                category      VARCHAR(50) NOT NULL,
                monthly_limit NUMERIC(12,2) NOT NULL,
                created_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                updated_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                CONSTRAINT uq_user_category_budget UNIQUE (user_id, category)
            )
        """)

        # ── ai_insights (new table) ─────────────────────────────────────────────
        # Stores every insight shown to user + accept/reject decision
        # Works for both street_vendor and solo_entrepreneur
        create_table_if_missing("""
            CREATE TABLE IF NOT EXISTS ai_insights (
                id              SERIAL PRIMARY KEY,
                user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title           VARCHAR(200),
                type            VARCHAR(50),
                confidence      VARCHAR(20),
                confidence_pct  INTEGER,
                description     TEXT,
                action          TEXT,
                decision        VARCHAR(20),
                source          VARCHAR(20) DEFAULT 'rule',
                created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                decided_at      TIMESTAMP WITH TIME ZONE
            )
        """)
        create_index_if_missing("CREATE INDEX IF NOT EXISTS idx_ai_insights_user ON ai_insights(user_id)")

        # Column-level migrations for older ai_insights schemas.
        # If the table existed before the AI_INSIGHTS/ai_insights feature was added,
        # SQLAlchemy inserts can fail because columns don't exist yet.
        add_col('ai_insights', 'title',          'VARCHAR(200)')
        add_col('ai_insights', 'type',           'VARCHAR(50)')
        add_col('ai_insights', 'confidence',     'VARCHAR(20)')
        add_col('ai_insights', 'confidence_pct', 'INTEGER')
        add_col('ai_insights', 'description',    'TEXT')
        add_col('ai_insights', 'action',         'TEXT')
        add_col('ai_insights', 'decision',       'VARCHAR(20)')
        add_col('ai_insights', 'source',         "VARCHAR(20) DEFAULT 'rule'")
        add_col('ai_insights', 'created_at',     'TIMESTAMP WITH TIME ZONE DEFAULT NOW()')
        add_col('ai_insights', 'decided_at',     'TIMESTAMP WITH TIME ZONE')
        
        # Cleanup legacy NOT NULL constraints from older schemas (ERD Step 4 sync)
        drop_not_null('ai_insights', 'insight_type')
        drop_not_null('ai_insights', 'title')
        drop_not_null('ai_insights', 'content')


if __name__ == '__main__':
    app = create_app()
    app.run(debug=True, port=5000)