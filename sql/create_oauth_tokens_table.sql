-- OAuth tokens table for persistent token storage
-- This table stores encrypted OAuth tokens from Square API
CREATE TABLE IF NOT EXISTS oauth_tokens (
    id SERIAL PRIMARY KEY,
    merchant_id TEXT UNIQUE NOT NULL,
    access_token_encrypted TEXT NOT NULL,
    refresh_token_encrypted TEXT,
    expires_at TIMESTAMP WITH TIME ZONE,
    scopes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for fast merchant lookups
CREATE INDEX IF NOT EXISTS idx_oauth_tokens_merchant_id ON oauth_tokens(merchant_id);

-- Index for finding expired tokens
CREATE INDEX IF NOT EXISTS idx_oauth_tokens_expires_at ON oauth_tokens(expires_at);

-- Add comment for table documentation
COMMENT ON TABLE oauth_tokens IS 'Stores encrypted OAuth access and refresh tokens for Square API authentication';
COMMENT ON COLUMN oauth_tokens.merchant_id IS 'Square merchant ID that authorized the application';
COMMENT ON COLUMN oauth_tokens.access_token_encrypted IS 'AES-256-GCM encrypted access token';
COMMENT ON COLUMN oauth_tokens.refresh_token_encrypted IS 'AES-256-GCM encrypted refresh token (nullable)';
COMMENT ON COLUMN oauth_tokens.expires_at IS 'When the access token expires (if provided by Square)';
COMMENT ON COLUMN oauth_tokens.scopes IS 'Comma-separated list of authorized scopes';