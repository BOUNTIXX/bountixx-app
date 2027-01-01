-- These reached older deployments only through the runtime schema check, so a
-- brand-new database was missing them. Safe to run on one that has them.
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS question_index integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE users ALTER COLUMN coins_balance SET DEFAULT 1000;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS dismissed_recent_rooms (
  user_id text NOT NULL REFERENCES users(id),
  room_id text NOT NULL,
  dismissed_at timestamp DEFAULT now() NOT NULL,
  PRIMARY KEY (user_id, room_id)
);
