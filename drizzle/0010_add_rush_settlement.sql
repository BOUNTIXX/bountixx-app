ALTER TABLE rush_attestations ADD COLUMN IF NOT EXISTS settled_at timestamp;
--> statement-breakpoint
ALTER TABLE rush_attestations ADD COLUMN IF NOT EXISTS settlement_tx text;
