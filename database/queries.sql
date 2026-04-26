-- =============================================================================
-- PocketProfit — Named SQL Queries
-- Module 1: User Authentication & Profile Management
-- =============================================================================
-- These queries are referenced by name in the Flask backend.
-- All use parameterized placeholders ($1, $2, ...) for security.
-- =============================================================================


-- =============================================================================
-- AUTH QUERIES
-- =============================================================================

-- INSERT_USER
-- Insert a new user and return the full row
INSERT INTO users (username, email, password_hash, display_name, language_preference)
VALUES ($1, $2, $3, $4, $5)
RETURNING id, username, email, display_name, business_name,
          language_preference, role, is_active, is_email_verified,
          avatar_url, created_at, updated_at;


-- FIND_USER_BY_EMAIL
-- Look up a user by their email address (includes password_hash for auth)
SELECT id, username, email, password_hash, display_name, business_name,
       language_preference, role, is_active, is_email_verified,
       avatar_url, created_at, updated_at
FROM users
WHERE email = $1;


-- FIND_USER_BY_ID
-- Look up a user by their UUID
SELECT id, username, email, password_hash, display_name, business_name,
       language_preference, role, is_active, is_email_verified,
       avatar_url, created_at, updated_at
FROM users
WHERE id = $1;


-- FIND_USER_BY_USERNAME
-- Look up a user by their username
SELECT id, username, email, password_hash, display_name, business_name,
       language_preference, role, is_active, is_email_verified,
       avatar_url, created_at, updated_at
FROM users
WHERE username = $1;


-- CHECK_EMAIL_EXISTS
-- Returns a boolean indicating whether the email is already registered
SELECT EXISTS(SELECT 1 FROM users WHERE email = $1) AS exists;


-- CHECK_USERNAME_EXISTS
-- Returns a boolean indicating whether the username is already taken
SELECT EXISTS(SELECT 1 FROM users WHERE username = $1) AS exists;


-- =============================================================================
-- PASSWORD RESET QUERIES
-- =============================================================================

-- INSERT_PASSWORD_RESET_TOKEN
-- Store a hashed reset token with an expiration time
INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
VALUES ($1, $2, $3)
RETURNING id, expires_at;


-- FIND_VALID_RESET_TOKEN
-- Find an unused, non-expired reset token and join to get user info
SELECT prt.id       AS token_id,
       prt.user_id,
       prt.expires_at,
       u.email      AS user_email
FROM password_reset_tokens prt
JOIN users u ON u.id = prt.user_id
WHERE prt.token_hash = $1
  AND prt.is_used = FALSE
  AND prt.expires_at > NOW();


-- MARK_RESET_TOKEN_USED
-- Mark a password reset token as consumed
UPDATE password_reset_tokens
SET is_used = TRUE
WHERE id = $1;


-- UPDATE_PASSWORD_HASH
-- Update a user's password hash and return the updated_at timestamp
UPDATE users
SET password_hash = $1
WHERE id = $2
RETURNING updated_at;


-- INVALIDATE_OLD_RESET_TOKENS
-- Mark all unused reset tokens for a user as used (before issuing a new one)
UPDATE password_reset_tokens
SET is_used = TRUE
WHERE user_id = $1
  AND is_used = FALSE;


-- =============================================================================
-- REFRESH TOKEN QUERIES
-- =============================================================================

-- INSERT_REFRESH_TOKEN
-- Store a hashed refresh token with an expiration time
INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
VALUES ($1, $2, $3)
RETURNING id;


-- FIND_VALID_REFRESH_TOKEN
-- Find an active, non-expired refresh token
SELECT id, user_id, expires_at
FROM refresh_tokens
WHERE token_hash = $1
  AND is_revoked = FALSE
  AND expires_at > NOW();


-- REVOKE_REFRESH_TOKEN
-- Revoke a single refresh token (e.g., on logout)
UPDATE refresh_tokens
SET is_revoked = TRUE
WHERE id = $1;


-- REVOKE_ALL_USER_REFRESH_TOKENS
-- Revoke all refresh tokens for a user (e.g., on password reset)
UPDATE refresh_tokens
SET is_revoked = TRUE
WHERE user_id = $1;


-- =============================================================================
-- PROFILE QUERIES
-- =============================================================================

-- UPDATE_PROFILE
-- Update a user's display name, business name, and language preference
UPDATE users
SET display_name        = $1,
    business_name       = $2,
    language_preference = $3
WHERE id = $4
RETURNING id, username, email, display_name, business_name,
          language_preference, role, is_active, is_email_verified,
          avatar_url, created_at, updated_at;


-- UPDATE_AVATAR_URL
-- Update a user's avatar URL
UPDATE users
SET avatar_url = $1
WHERE id = $2
RETURNING avatar_url;


-- =============================================================================
-- AUDIT LOG QUERIES
-- =============================================================================

-- INSERT_AUDIT_LOG
-- Record an authentication event
INSERT INTO login_audit_log (user_id, event_type, ip_address, user_agent)
VALUES ($1, $2, $3, $4);
