/**
 * Light, dark or the system's choice, remembered per browser in the `theme` cookie. The server writes
 * it as `data-theme` on <html> (hooks.server.ts), so the page never flashes the other theme.
 */
export type Theme = 'light' | 'dark' | 'system';
export const THEME_COOKIE = 'theme';
/** "Reduce motion" from the user menu (`motion=reduce`): on top of the system's setting, per browser. */
export const MOTION_COOKIE = 'motion';

export function parseTheme(value: string | undefined): Theme {
  return value === 'light' || value === 'dark' ? value : 'system';
}

/** The <html> tag for a theme and language; `system` leaves it to `prefers-color-scheme`. */
export function htmlTag(theme: Theme, lang = 'en', reduceMotion = false, accent = 'lagoon'): string {
  const code = /^[a-z]{2}$/.test(lang) ? lang : 'en';
  // The accent theme (System settings -> Appearance); lagoon is the tokens' own, so it needs no attribute.
  const tint = /^[a-z]{1,12}$/.test(accent) && accent !== 'lagoon' ? ` data-accent="${accent}"` : '';
  const attrs = `lang="${code}"${theme === 'system' ? '' : ` data-theme="${theme}"`}${tint}${reduceMotion ? ' data-motion="reduce"' : ''}`;
  return `<html ${attrs}>`;
}

/** The page colours of the two themes (app.css --page): the phone's status bar and the PWA's chrome. */
export const PAGE_COLOR = { light: '#f9f9f7', dark: '#0d0d0d' } as const;

/**
 * A theme picked by hand (not `system`): the status bar follows it, not the system's scheme. app.html has
 * one theme-color per scheme; this leaves the picked one, without its media query.
 */
export function withThemeColor(html: string, theme: Theme): string {
  if (theme === 'system') return html;
  return html.replace(
    /<meta name="theme-color" media="\(prefers-color-scheme: light\)" content="[^"]*" \/>\s*<meta name="theme-color" media="\(prefers-color-scheme: dark\)" content="[^"]*" \/>/,
    `<meta name="theme-color" content="${PAGE_COLOR[theme]}" />`
  );
}
