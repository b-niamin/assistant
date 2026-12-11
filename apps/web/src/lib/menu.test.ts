import { describe, expect, it } from 'vitest';
import { applyMenu, menuFromForm, parseMenu, startPath } from './menu';
import { tabsOf } from './ui/nav';

const apps = [
  { id: 'health', name: 'Training & Health Data', short: 'Health', href: '/health' },
  { id: 'training', name: 'Gym', short: null, href: '/training' },
  { id: 'calendar', name: 'Calendar', short: null, href: '/calendar' }
];

describe('a profile menu', () => {
  it('drops what does not belong in it', () => {
    expect(parseMenu(null)).toEqual({ order: [], hidden: [], names: {}, start: null });
    expect(parseMenu({ order: ['gym', 'Bad Id', 'gym', 3], hidden: 'x', names: { gym: '  Lift <b>  ', x: '' }, start: '../x' })).toEqual({
      order: ['gym'],
      hidden: [],
      names: { gym: 'Lift b' },
      start: null
    });
  });

  it('orders, renames and keeps hidden apps out of the bar', () => {
    const out = applyMenu(apps, { order: ['calendar', 'gone'], hidden: ['training'], names: { health: 'Zdrowie' }, start: 'calendar' });
    expect(out.map((a) => [a.id, a.name, a.short, a.navHidden])).toEqual([
      ['calendar', 'Calendar', null, false],
      ['health', 'Zdrowie', 'Zdrowie', false],
      ['training', 'Gym', null, true]
    ]);
    expect(tabsOf(out)).toEqual({ shown: [out[0], out[1]], more: true });
    expect(tabsOf(applyMenu(apps, parseMenu({}))).more).toBe(false);
    expect(startPath(parseMenu({ start: 'calendar' }), apps)).toBe('/calendar');
    expect(startPath(parseMenu({ start: 'home' }), apps)).toBeNull();
  });

  it('reads the form, keeping only names of its own', () => {
    const f = new FormData();
    for (const id of ['training', 'health', 'nope']) f.append('order', id);
    f.append('hidden', 'health');
    f.set('name:training', 'Siłownia');
    f.set('name:health', 'Training & Health Data');
    f.set('start', 'training');
    expect(menuFromForm(f, apps)).toEqual({ order: ['training', 'health'], hidden: ['health'], names: { training: 'Siłownia' }, start: 'training' });
    f.set('start', '');
    expect(menuFromForm(f, apps).start).toBeNull();
    // An app called "home" (the Home extension) is a start page like any other, not the dashboard.
    f.set('start', 'home');
    expect(menuFromForm(f, [...apps, { id: 'home', name: 'Home' }]).start).toBe('home');
  });
});
