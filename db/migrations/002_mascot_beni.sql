-- The mascot's default name is Beni again. An instance that saved Appearance while the default was
-- "Pingo" kept that name in its settings; it was only ever the default, so it follows the default.
UPDATE core.app_settings
   SET value = jsonb_set(value, '{name}', '"Beni"')
 WHERE key = 'appearance' AND value->>'name' = 'Pingo';
