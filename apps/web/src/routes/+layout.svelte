<script lang="ts">
  import '../app.css';
  import '#lib/controls.css';
  import '#lib/ui.css';
  import Mascot from '#lib/Mascot.svelte';
  import Dock from '#lib/dock/Dock.svelte';
  import LockMenu from '#lib/dock/LockMenu.svelte';
  import ChatPanel from '#lib/chat/ChatPanel.svelte';
  import { CHAT_PUSH_FROM, chatPanel, clampChatWidth, closeChat, openChat } from '#lib/chat/panel.svelte.ts';
  import { dock, dockVisible, unlocked } from '#lib/dock/dock.svelte.ts';
  import { afterNavigate, goto, onNavigate } from '$app/navigation';
  import { sortable, moved } from '#lib/ui/sortable.ts';
  import { saveMenuOrder, withVisibleOrder } from '#lib/ui/menu-order.ts';
  import { pagesOf } from '#lib/ui/nav.ts';
  import { reducedMotion } from '#lib/motion.ts';
  import { untrack } from 'svelte';
  import UserMenu from '#lib/user-menu/UserMenu.svelte';
  import TabBar from '#lib/ui/TabBar.svelte';
  import PullRefresh from '#lib/ui/PullRefresh.svelte';
  import { navigating, page } from '$app/state';
  import { provideLanguage, useT } from '#lib/i18n/index.ts';
  let { data, children } = $props();
  provideLanguage(() => data.lang);
  const t = useT();
  $effect.pre(() => {
    dock.enabled = data.terminal;
  });
  // An old /chat link lands here with ?chat (and the conversation): open the panel, tidy the address.
  $effect(() => {
    if (!data.authenticated || !page.url.searchParams.has('chat')) return;
    const url = new URL(page.url.href);
    untrack(() => openChat(url.searchParams.get('chat') ?? ''));
    url.searchParams.delete('chat');
    goto(url, { replace: true, reset: false });
  });
  // The first-run wizard is a page of its own: no header (the dock stays, it installs the apps).
  const wizard = $derived(page.url.pathname === '/setup' || page.url.pathname.startsWith('/setup/'));

  // The chat drawer pushes the page aside on a wide screen; on a narrow one it covers the page.
  let viewport = $state(1280);
  const chatWidth = $derived(clampChatWidth(chatPanel.width, viewport));
  const chatPush = $derived(data.authenticated && chatPanel.open && viewport >= CHAT_PUSH_FROM);

  // The header's apps (a computer): drag one to another place, saved like /menu's order.
  // svelte-ignore state_referenced_locally
  let navList = $state.raw(data.extensions.filter((e) => !e.navHidden));
  $effect(() => {
    navList = data.extensions.filter((e) => !e.navHidden);
  });
  let navMoved = false;
  const navMove = (from: number, to: number) => {
    navList = moved(navList, from, to);
    navMoved = true;
  };
  const navDrop = () => {
    if (navMoved) saveMenuOrder(withVisibleOrder(data.extensions.map((e) => e.id), navList.map((e) => e.id)));
    navMoved = false;
  };

  // Page transitions (View Transitions, where the browser has them): going deeper slides in from the
  // right, going back slides out to the left, anything else (another app, another tab of one) crossfades.
  // The header and the tab bar stay put; under reduced motion nothing moves.
  const depth = (p: string) => p.split('/').filter(Boolean).length;
  onNavigate((nav) => {
    if (!document.startViewTransition || reducedMotion() || !nav.from || !nav.to || nav.from.url.pathname === nav.to.url.pathname) return;
    const from = nav.from.url.pathname;
    const to = nav.to.url.pathname;
    const top = (p: string) => p === '/' || !!pagesOf(data.extensions, p) || data.extensions.some((e) => e.href === p);
    const dir = !top(to) && depth(to) > depth(from) ? 'forward' : !top(from) && depth(from) > depth(to) ? 'back' : 'fade';
    document.documentElement.dataset.nav = dir;
    return new Promise((resolve) => {
      const vt = document.startViewTransition(async () => {
        resolve();
        await nav.complete;
      });
      vt.finished.finally(() => delete document.documentElement.dataset.nav);
    });
  });

  // Switches tick under the finger on an iPhone: Safari (iOS 18+) gives a checkbox with the `switch`
  // attribute a haptic tap. Our switches are `role="switch"` checkboxes (controls.css keeps their look).
  afterNavigate(() => {
    requestAnimationFrame(() => {
      for (const el of document.querySelectorAll('input[type=checkbox][role=switch]:not([switch])')) el.setAttribute('switch', '');
    });
  });

  // A thin bar at the top while a page loads, shown only after 150 ms so quick ones do not flicker.
  let loading = $state(false);
  $effect(() => {
    if (!navigating.to) {
      loading = false;
      return;
    }
    const timer = setTimeout(() => (loading = true), 150);
    return () => clearTimeout(timer);
  });
</script>

<svelte:window bind:innerWidth={viewport} />

<svelte:head><title>{t('Assistant')}</title></svelte:head>

{#if loading}<div class="loading" role="progressbar" aria-label={t('Loading')}></div>{/if}

<a class="skip" href="#main">{t('Skip to content')}</a>

<div class="page" class:pushed={chatPush} class:docked={data.authenticated && dockVisible()} class:tabbed={data.authenticated && !wizard} class:resizing={chatPanel.resizing} style:--chat-w="{chatWidth}px">
{#if data.authenticated && !wizard}
  <!-- While the terminal is open the page behind it is out of reach for Tab and screen readers too. -->
  <header inert={dock.open && dockVisible()}>
    <div class="bar">
      <!-- The brand is the mascot's name (System settings -> Appearance), Beni unless the house picked another. -->
      <a class="brand" href="/" aria-label={t('{name}, home', { name: data.appearance.name })}>
        <span class="mark"><Mascot mood="steady" size={30} decorative /></span>
        <span>{data.appearance.name}</span>
      </a>
      <!-- Drag an app to another place to reorder the menu (saved for this profile). -->
      <nav aria-label={t('Extensions')} use:sortable={{ onmove: navMove, ondrop: navDrop }}>
        {#each navList as m (m.id)}
          <a href={m.href} draggable="false" data-sort-key={m.id} aria-current={page.url.pathname.startsWith(m.href) ? 'page' : undefined}>{m.name}</a>
        {/each}
      </nav>
      <div class="right">
        <LockMenu />
        {#if unlocked()}
          <button type="button" class="chatbtn" class:on={chatPanel.open} aria-expanded={chatPanel.open} title={t('Chat with Claude')}
            onclick={() => (chatPanel.open ? closeChat() : openChat())}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4.5h12v8.5H9l-3.5 3v-3H4z" /></svg>
            <span class="sr">{t('Chat with Claude')}</span>
          </button>
        {/if}
        <UserMenu profiles={data.profiles} profileId={data.profileId} theme={data.theme} lang={data.lang} languages={data.languages} terminal={data.terminal} />
      </div>
    </div>
  </header>
{/if}

<main id="main" tabindex="-1" class:docked={data.authenticated && dockVisible()} inert={data.authenticated && dock.open && dockVisible()}>{@render children()}</main>
{#if data.authenticated && !wizard && !chatPanel.open}<TabBar extensions={data.extensions} />{/if}
</div>

<!-- Pull down at the top of any page to reload it (a phone; iOS has none in a home-screen app). -->
<PullRefresh />

{#if data.authenticated}<Dock />{/if}
{#if data.authenticated && chatPanel.mounted}<ChatPanel docked={dockVisible()} width={chatWidth} push={chatPush} {viewport} />{/if}

<style>
  .loading {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 2px;
    z-index: 200;
    background: var(--accent);
    transform-origin: left;
  }
  @media (prefers-reduced-motion: no-preference) {
    .loading {
      animation: grow 8s cubic-bezier(0.1, 0.8, 0.2, 1) forwards;
    }
  }
  @keyframes grow {
    from {
      transform: scaleX(0.05);
    }
    to {
      transform: scaleX(0.9);
    }
  }
  .skip {
    position: absolute;
    left: var(--space-3);
    top: -100px;
    z-index: 100;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-sm);
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--ring);
  }
  .skip:focus {
    top: var(--space-2);
  }
  /* The chat drawer, when it pushes, takes its width off the right of the page (header included). */
  .page {
    transition: padding-right var(--dur-base) var(--ease-out);
  }
  .page.pushed {
    padding-right: var(--chat-w);
  }
  .page.resizing {
    transition: none;
  }
  :global([data-motion='reduce']) .page {
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .page {
      transition: none;
    }
  }
  main:focus {
    outline: none;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 10;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    border-bottom: 1px solid var(--sep);
  }
  .bar {
    max-width: 1120px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    gap: var(--space-5);
    height: 56px;
    padding: 0 var(--space-4);
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--ink);
    text-decoration: none;
    font-weight: 650;
    letter-spacing: -0.01em;
  }
  .mark {
    display: inline-flex;
    margin: -4px 0;
  }
  nav {
    display: flex;
    gap: var(--space-1);
    flex: 1;
    min-width: 0;
    overflow-x: auto;
  }
  nav a {
    position: relative;
    -webkit-user-drag: none;
    padding: 6px 10px;
    border-radius: var(--radius-sm);
    color: var(--ink-2);
    text-decoration: none;
    font-size: var(--text-base);
    white-space: nowrap;
  }
  @media (hover: hover) {
    nav a:hover {
      background: var(--surface-2);
      color: var(--ink);
    }
  }
  nav a[aria-current='page'] {
    color: var(--ink);
    font-weight: var(--weight-bold);
  }
  nav a[aria-current='page']::after {
    content: '';
    position: absolute;
    left: 10px;
    right: 10px;
    bottom: -13px;
    height: 2px;
    border-radius: 2px;
    background: var(--accent);
  }
  .right {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .chatbtn {
    display: inline-grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 1px solid var(--ring);
    border-radius: 999px;
    background: var(--surface);
    color: var(--ink-2);
    cursor: pointer;
  }
  .chatbtn.on {
    border-color: color-mix(in srgb, var(--hue-violet) 45%, var(--ring));
    background: color-mix(in srgb, var(--hue-violet) 12%, var(--surface));
    color: var(--hue-violet);
  }
  @media (hover: hover) {
    .chatbtn:hover {
      background: var(--surface-2);
      color: var(--ink);
    }
  }
  .chatbtn svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linejoin: round;
  }
  /* Page transitions (onNavigate above): only the page moves, the header and the tab bar stay. */
  main {
    view-transition-name: page;
  }
  header {
    view-transition-name: header;
  }
  :global(::view-transition-old(root)),
  :global(::view-transition-new(root)) {
    animation: none;
  }
  :global(::view-transition-old(page)) {
    animation: var(--dur-fast) var(--ease-out) both vt-out;
  }
  :global(::view-transition-new(page)) {
    animation: var(--dur-base) var(--ease-out) both vt-in;
  }
  :global(html[data-nav='forward']::view-transition-old(page)) {
    animation: var(--dur-base) var(--ease-out) both vt-to-left;
  }
  :global(html[data-nav='forward']::view-transition-new(page)) {
    animation: var(--dur-base) var(--ease-out) both vt-from-right;
  }
  :global(html[data-nav='back']::view-transition-old(page)) {
    animation: var(--dur-base) var(--ease-out) both vt-to-right;
  }
  :global(html[data-nav='back']::view-transition-new(page)) {
    animation: var(--dur-base) var(--ease-out) both vt-from-left;
  }
  @keyframes -global-vt-out {
    to {
      opacity: 0;
    }
  }
  @keyframes -global-vt-in {
    from {
      opacity: 0;
    }
  }
  @keyframes -global-vt-to-left {
    to {
      opacity: 0;
      transform: translateX(-12%);
    }
  }
  @keyframes -global-vt-from-right {
    from {
      opacity: 0;
      transform: translateX(16%);
    }
  }
  @keyframes -global-vt-to-right {
    to {
      opacity: 0;
      transform: translateX(16%);
    }
  }
  @keyframes -global-vt-from-left {
    from {
      opacity: 0;
      transform: translateX(-12%);
    }
  }
  main {
    max-width: 1120px;
    margin: 0 auto;
    padding: var(--space-6) var(--space-4) var(--space-7);
  }
  /* Room for the dock's bar at the bottom. */
  .page.docked {
    /* The dock bar's height (Dock.svelte .strip, 1px border, the phone's safe area). */
    --dock-h: calc(41px + env(safe-area-inset-bottom, 0px));
  }
  main.docked {
    padding-bottom: calc(var(--space-7) + 48px);
  }
  /* A phone: the apps are in the tab bar at the bottom (lib/ui/TabBar.svelte), so the header keeps only
     the brand and the controls, and the page leaves room for the bar. */
  @media (max-width: 700px) {
    nav {
      display: none;
    }
    .bar {
      justify-content: space-between;
    }
    .page.tabbed main {
      padding-bottom: calc(88px + var(--dock-h, 0px) + env(safe-area-inset-bottom, 0px));
    }
    :global(html[data-focus]) .page.tabbed main {
      padding-bottom: calc(var(--space-7) + var(--dock-h, 0px));
    }
  }
  /* A onefile app fills the page down to the dock bar instead of running under it. */
  main.docked:has(:global(.onefile-host)) {
    padding-bottom: var(--space-7);
  }
  @media (max-width: 560px) {
    .bar {
      gap: var(--space-3);
      justify-content: flex-end;
    }
    /* A phone: Home is in the tab bar and the page title has the mascot already; one penguin is enough. */
    .brand {
      display: none;
    }
    main {
      padding-top: var(--space-5);
    }
  }
</style>
