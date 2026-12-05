-- Share links no longer expire: a plan's one token stays valid for as long as the plan exists.
ALTER TABLE plan
    DROP CONSTRAINT IF EXISTS plan_share_token_has_expiry,
    DROP COLUMN IF EXISTS share_expires_at;
