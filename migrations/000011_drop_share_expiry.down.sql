-- Tokens shared while the column was gone get no expiry back, so the CHECK can't return with it.
ALTER TABLE plan
    ADD COLUMN share_expires_at TIMESTAMPTZ;
