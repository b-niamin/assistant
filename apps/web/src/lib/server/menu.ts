/** A profile's menu (lib/menu.ts), stored in core.profile_settings under "menu". */
import { db } from '#lib/server/db.ts';
import { EMPTY_MENU, parseMenu, type MenuPrefs } from '#lib/menu.ts';

export async function menuOf(profileId: string): Promise<MenuPrefs> {
  const [row] = await db()<{ value: unknown }[]>`SELECT value FROM core.profile_settings WHERE profile_id = ${profileId} AND key = 'menu'`;
  return row ? parseMenu(row.value) : EMPTY_MENU;
}

export async function saveMenu(profileId: string, prefs: MenuPrefs | null): Promise<void> {
  if (!prefs) {
    await db()`DELETE FROM core.profile_settings WHERE profile_id = ${profileId} AND key = 'menu'`;
    return;
  }
  await db()`INSERT INTO core.profile_settings (profile_id, key, value) VALUES (${profileId}, 'menu', ${db().json(prefs as never)})
             ON CONFLICT (profile_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}
