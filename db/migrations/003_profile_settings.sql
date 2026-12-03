-- Settings of one profile that follow it to every device (cookies stay per browser), as JSON per key,
-- e.g. "menu": the order, names, hidden apps and start page of its menu (lib/menu.ts).
CREATE TABLE core.profile_settings (
  profile_id  text NOT NULL REFERENCES core.profiles (id) ON DELETE CASCADE,
  key         text NOT NULL,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, key)
);
