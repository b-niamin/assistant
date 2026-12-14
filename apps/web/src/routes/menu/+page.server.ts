/**
 * The profile's own menu (lib/menu.ts): the order, names and hidden apps of the header and the tab bar,
 * and the page the app opens on. A profile's choice, not a setting for everyone: no unlock needed.
 */
import { fail, type Actions } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { extensionsFor } from '#lib/extensions/registry.server.ts';
import { localizeExtension, tFor } from '#lib/i18n/index.ts';
import { applyMenu, menuFromForm, START_DASHBOARD } from '#lib/menu.ts';
import { menuOf, saveMenu } from '#lib/server/menu.ts';

const appsOf = async (profileId: string, lang: string) => (await extensionsFor(profileId)).map((e) => localizeExtension(e, lang));

export const load: PageServerLoad = async ({ locals }) => {
  const [apps, menu] = await Promise.all([appsOf(locals.profileId, locals.lang), menuOf(locals.profileId)]);
  const own = new Map(apps.map((a) => [a.id, a.name]));
  const short = new Map(apps.map((a) => [a.id, a.short ?? null]));
  return {
    items: applyMenu(apps, menu).map((a) => ({ id: a.id, name: a.name, own: own.get(a.id)!, short: short.get(a.id) ?? null, icon: a.icon, hidden: a.navHidden })),
    start: menu.start && own.has(menu.start) ? menu.start : START_DASHBOARD
  };
};

export const actions: Actions = {
  save: async ({ request, locals }) => {
    const apps = await appsOf(locals.profileId, locals.lang);
    const prefs = menuFromForm(await request.formData(), apps);
    if (!prefs.order.length && apps.length) return fail(400, { error: tFor(locals.lang)('Nothing to save.') });
    await saveMenu(locals.profileId, prefs);
    return { ok: true };
  },
  /** Just the order, from dragging the tab bar or the header itself: names, hidden and start stay. */
  order: async ({ request, locals }) => {
    const apps = await appsOf(locals.profileId, locals.lang);
    const known = new Set(apps.map((a) => a.id));
    const order = (await request.formData()).getAll('order').map(String).filter((id, i, all) => known.has(id) && all.indexOf(id) === i);
    if (!order.length) return fail(400, { error: tFor(locals.lang)('Nothing to save.') });
    const prefs = await menuOf(locals.profileId);
    await saveMenu(locals.profileId, { ...prefs, order });
    return { ok: true };
  },
  reset: async ({ locals }) => {
    await saveMenu(locals.profileId, null);
    return { ok: true };
  }
};
