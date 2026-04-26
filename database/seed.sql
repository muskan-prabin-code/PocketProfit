-- =============================================================================
-- PocketProfit — Seed Data for Development / Testing
-- Module 1: User Authentication & Profile Management
-- =============================================================================
-- Run AFTER schema.sql.
-- Passwords below are bcrypt hashes of "Test@1234" (12 rounds).
-- =============================================================================

-- Admin user
INSERT INTO users (username, email, password_hash, display_name, business_name, language_preference, role, is_active, is_email_verified)
VALUES (
    'admin',
    'admin@pocketprofit.app',
    '$2b$12$LJ3m4ys3Lz0QxVdF5V8k5OQbXsNhR8KFZX0rV7sFBdT1vG2mK6Wy',
    'System Admin',
    'PocketProfit',
    'en',
    'admin',
    TRUE,
    TRUE
);

-- Nepali vendor user
INSERT INTO users (username, email, password_hash, display_name, business_name, language_preference, role, is_active, is_email_verified)
VALUES (
    'ram_vendor',
    'ram@example.com',
    '$2b$12$LJ3m4ys3Lz0QxVdF5V8k5OQbXsNhR8KFZX0rV7sFBdT1vG2mK6Wy',
    'Ram Sharma',
    'Ram ko Momo Pasal',
    'np',
    'vendor',
    TRUE,
    TRUE
);

-- English-speaking entrepreneur user
INSERT INTO users (username, email, password_hash, display_name, business_name, language_preference, role, is_active, is_email_verified)
VALUES (
    'sita_biz',
    'sita@example.com',
    '$2b$12$LJ3m4ys3Lz0QxVdF5V8k5OQbXsNhR8KFZX0rV7sFBdT1vG2mK6Wy',
    'Sita Thapa',
    'Sita Handicrafts',
    'en',
    'entrepreneur',
    TRUE,
    FALSE
);

-- Inactive user for testing deactivation flow
INSERT INTO users (username, email, password_hash, display_name, business_name, language_preference, role, is_active, is_email_verified)
VALUES (
    'inactive_user',
    'inactive@example.com',
    '$2b$12$LJ3m4ys3Lz0QxVdF5V8k5OQbXsNhR8KFZX0rV7sFBdT1vG2mK6Wy',
    'Inactive User',
    NULL,
    'en',
    'vendor',
    FALSE,
    FALSE
);
