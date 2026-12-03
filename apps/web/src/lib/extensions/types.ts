/** What the shell knows about one installed extension at runtime (generated from the manifests). */
export interface ExtensionInfo {
  id: string;
  name: string;
  description: string;
  version: string;
  /** native: SvelteKit routes compiled into the shell. onefile: one HTML file in a sandboxed iframe. */
  kind: 'native' | 'onefile';
  /** profile: data belongs to the viewing profile. shared: one data set for everybody. */
  scope: 'profile' | 'shared';
  href: string;
  entry: string | null;
  /** Profiles that see it; null = every profile. */
  profiles: string[] | null;
  /** What Claude built it from (a repo, an app, an idea): a link or a short note. */
  inspiredBy: string | null;
  /** It ships web/routes/settings: an extra view at /<id>/settings, linked from its panel. */
  settingsPage: boolean;
  /** Fields of its panel in System settings (manifest "settings"; secrets included). */
  settings: SettingField[];
  /** Names of its secret fields; an admin sets the values (spec 004). */
  secrets: string[];
  /** What Beni wears on its pages (manifest "accessory", mascot-accessories.ts); null = guessed from id and name. */
  accessory: string | null;
  /** Its icon in the tab bar and the apps list (manifest "icon", lib/ui/icons.js); null = a generic one. */
  icon: string | null;
  /** A name of at most 12 characters for the phone's tab bar (manifest "short"); null = the name. */
  short?: string | null;
  /** Set by the shell from the profile's menu (/menu): kept out of the header and the tab bar, still under More. */
  navHidden?: boolean;
  /** Its own pages (manifest "pages"): the segmented control under its page title. Empty = one page. */
  pages: ExtPage[];
  /**
   * Other extensions it works better with (manifest "worksWith", spec 002): the id and what it adds, in
   * English (translated through the extension's i18n). Its settings panel suggests installing missing ones.
   */
  worksWith?: WorksWith[];
  /** Languages it has translations for (spec 007): always "en", plus each extensions/<id>/i18n/<lang>.json. */
  languages: string[];
  /** Switched off in System settings: gone from nav, routes and APIs, data kept. */
  enabled: boolean;
}

export interface ExtPage {
  href: string;
  /** English; translated through the extension's i18n for the page. */
  label: string;
  icon: string | null;
}

export interface WorksWith {
  id: string;
  why: string;
}

/** One field of an extension's settings panel (manifest "settings"). */
export interface SettingField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'select' | 'secret';
  help?: string;
  options?: string[];
  default?: string | number | boolean;
  /** Secrets only: a list (calendar links, keys), one item per row with [x] and a [+] to add one. */
  multiple?: boolean;
}
