import type { LayoutServerLoad } from './$types';
import { extensionsFor } from '#lib/extensions/registry.server.ts';
import { languageInfo, localizeExtension } from '#lib/i18n/index.ts';
import { languageSettings } from '#lib/server/languages.ts';
import { listProfiles } from '#lib/server/session.ts';
import { appearance } from '#lib/server/appearance.ts';
import { menuOf } from '#lib/server/menu.ts';
import { applyMenu } from '#lib/menu.ts';

// Same name as TERMINAL_COOKIE in lib/user-menu/prefs.ts (a browser module, which imports the dock).
const TERMINAL_COOKIE = 'terminal';

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
  const lang = locals.lang;
  // The languages the user menu offers (System settings -> Language).
  const languages = (await languageSettings()).enabled.map((code) => ({ code, name: languageInfo(code).name }));
  // The mascot and the accent are the house's, so the login page wears them too.
  const look = await appearance();
  if (!locals.authenticated)
    return { authenticated: false, profiles: [], profileId: locals.profileId, theme: locals.theme, lang, languages, terminal: false, extensions: [], appearance: look };
  const [apps, menu] = await Promise.all([extensionsFor(locals.profileId), menuOf(locals.profileId)]);
  return {
    appearance: look,
    authenticated: true,
    profiles: await listProfiles(),
    profileId: locals.profileId,
    theme: locals.theme,
    lang,
    languages,
    terminal: cookies.get(TERMINAL_COOKIE) === 'on',
    // In the profile's own order and names (/menu); `navHidden` ones stay out of the bar.
    extensions: applyMenu(apps.map((e) => localizeExtension(e, lang)), menu)
  };
};
