import { describe, expect, it } from 'vitest';
import { withThemeColor } from './theme.ts';

const head = `<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f9f9f7" />
    <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0d0d0d" />`;

describe('theme-color', () => {
  it('keeps both colours when the system decides', () => {
    expect(withThemeColor(head, 'system')).toBe(head);
  });
  it('keeps only the picked theme', () => {
    expect(withThemeColor(head, 'dark')).toBe('<meta name="theme-color" content="#0d0d0d" />');
    expect(withThemeColor(head, 'light')).toBe('<meta name="theme-color" content="#f9f9f7" />');
  });
});
