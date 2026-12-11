/**
 * A profile's own menu (spec 001, "Navigation"; edited at /menu): the order of the apps in the header and
 * the phone's tab bar, a name of its own for any app, apps kept out of the bar (they stay under More), and
 * the page the app opens on. Pure: the check of what is stored or posted, and applying it to the apps.
 */
export interface MenuPrefs {
  /** App ids in the order the owner put them; apps not listed follow in install order. */
  order: string[];
  /** Apps kept out of the header and the tab bar (still under More and on the dashboard). */
  hidden: string[];
  /** id -> the name this profile calls the app. */
  names: Record<string, string>;
  /** The app the assistant opens on, or null for the dashboard. */
  start: string | null;
}

export const EMPTY_MENU: MenuPrefs = { order: [], hidden: [], names: {}, start: null };
/**
 * The /menu form's value for "open on the dashboard". Empty, so it can never be an app id: an app may be
 * called "home" (the Home extension is), and a "home" here made two choices with one value.
 */
export const START_DASHBOARD = '';
export const MENU_NAME_MAX = 24;

const ID = /^[a-z][a-z0-9-]{0,39}$/;
const ids = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && ID.test(x)))] : []);
export const cleanName = (v: unknown): string =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, MENU_NAME_MAX) : '';

/** A stored value as MenuPrefs; anything odd is dropped. */
export function parseMenu(raw: unknown): MenuPrefs {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const names: Record<string, string> = {};
  for (const [k, n] of Object.entries((v.names && typeof v.names === 'object' ? v.names : {}) as Record<string, unknown>)) {
    const name = cleanName(n);
    if (ID.test(k) && name) names[k] = name;
  }
  return { order: ids(v.order), hidden: ids(v.hidden), names, start: typeof v.start === 'string' && ID.test(v.start) ? v.start : null };
}

/** The apps in the profile's order with its names; `navHidden` marks the ones kept out of the bar. */
export function applyMenu<T extends { id: string; name: string; short?: string | null }>(apps: T[], prefs: MenuPrefs): (T & { navHidden: boolean })[] {
  const rank = new Map(prefs.order.map((id, i) => [id, i]));
  return apps
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (rank.get(x.a.id) ?? prefs.order.length + x.i) - (rank.get(y.a.id) ?? prefs.order.length + y.i))
    .map(({ a }) => {
      const own = prefs.names[a.id];
      return { ...a, ...(own ? { name: own, short: own } : {}), navHidden: prefs.hidden.includes(a.id) };
    });
}

/** Where the app opens: the start app's address when the profile can open it, else null (the dashboard). */
export function startPath(prefs: MenuPrefs, apps: { id: string; href: string }[]): string | null {
  return (prefs.start && apps.find((a) => a.id === prefs.start)?.href) || null;
}

/**
 * What the /menu form posted, as MenuPrefs: `order` every app id in order, `hidden` the ones out of the bar,
 * `name:<id>` a name (kept only when it differs from the app's own), `start` an app id or START_DASHBOARD.
 */
export function menuFromForm(f: FormData, apps: { id: string; name: string }[]): MenuPrefs {
  const known = new Set(apps.map((a) => a.id));
  const names: Record<string, string> = {};
  for (const a of apps) {
    const n = cleanName(f.get(`name:${a.id}`));
    if (n && n !== a.name) names[a.id] = n;
  }
  const start = String(f.get('start') ?? '');
  return {
    order: ids(f.getAll('order')).filter((id) => known.has(id)),
    hidden: ids(f.getAll('hidden')).filter((id) => known.has(id)),
    names,
    start: known.has(start) ? start : null
  };
}
