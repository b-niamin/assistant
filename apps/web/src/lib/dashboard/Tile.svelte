<script lang="ts">
  import { countUp } from '#lib/count-up.ts';
  import { formatDelta, formatKpi, type TileData, type TileSize } from '#lib/extensions/tiles.ts';
  import TileChart from './TileChart.svelte';
  import Mascot from '#lib/Mascot.svelte';
  import { page } from '$app/state';
  import { invalidateAll } from '$app/navigation';
  import { accessoryFor } from '#lib/mascot.ts';
  import { useT } from '#lib/i18n/index.ts';
  const t = useT();

  type Result = { ok: true; data: TileData } | { ok: false; reason: 'timeout' | 'error' };
  let {
    title,
    source,
    shared,
    size,
    href,
    data,
    index = 0,
    sortKey,
    editing = false,
    onhide
  }: {
    title: string;
    source: string;
    shared: boolean;
    size: TileSize;
    href: string;
    data: Promise<Result>;
    index?: number;
    /** The tile's key for the dashboard's drag to reorder (data-sort-key). */
    sortKey?: string;
    /** Arranging: the tile wiggles, its link is off and "−" hides it. */
    editing?: boolean;
    onhide?: () => void;
  } = $props();

  /** The whole card is one link (stretched title link); an action button sits above it. */
  const linkOf = (r: Result | null) => (r?.ok && r.data.href ? r.data.href : href);
  /** Beni in the tile wears the accessory of the app the tile comes from. */
  const worn = $derived(accessoryFor(href, page.data?.extensions ?? []));
  let resolved = $state<Result | null>(null);
  $effect(() => {
    resolved = null;
    data.then((r) => (resolved = r));
  });
</script>

<!-- Arranging: focusable, so the arrow keys can move it (lib/ui/sortable.ts). -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<article
  class="card tile {size}"
  class:editing
  style:--i={index}
  data-sort-key={sortKey}
  tabindex={editing ? 0 : undefined}
  aria-label={editing ? t('{title}: arrow keys move it', { title }) : undefined}
>
  {#if editing && onhide}
    <button type="button" class="hide-btn" aria-label={t('Hide {title}', { title })} onclick={onhide}>−</button>
  {/if}
  <header>
    <h2><a href={linkOf(resolved)} tabindex={editing ? -1 : undefined}>{title}</a></h2>
    <!-- Where the tile comes from: only while arranging (the tile itself says enough otherwise). -->
    {#if editing || shared}
      <span class="src" title={shared ? t('Shared by all profiles') : t('Your profile')}>
        {#if editing && source !== title}{source}{/if}{#if shared}<span class="shared" aria-hidden="true">⇄</span><span class="sr">{t('shared')}</span>{/if}
      </span>
    {/if}
  </header>

  {#await data}
    <div class="skel" aria-hidden="true">
      <span class="b1"></span>
      {#if size !== 'sm'}<span class="b2"></span>{/if}
    </div>
    <span class="sr">{t('Loading')}</span>
  {:then r}
    {#if !r.ok}
      <div class="empty">
        <div class="pipnote">
          <Mascot mood="tired" size={36} accessory={worn} decorative />
          <p class="soft">{r.reason === 'timeout' ? t('Still loading. Open to see more.') : t('Unavailable right now.')}</p>
        </div>
        <button type="button" class="btn retry" onclick={() => invalidateAll()}>{t('Try again')}</button>
      </div>
    {:else}
      {@const d = r.data}
      {#if d.kpis}
        <div class="kpis">
          {#each d.kpis as k, n}
            {@const delta = formatDelta(k, t.locale)}
            <div class="kpi" class:main={n === 0}>
              <span class="label">{k.label}</span>
              <span class="value">
                {#if n === 0 && k.value !== null && Number.isInteger(k.value) && k.format !== 'duration' && Math.abs(k.value) < 100000}
                  <span class="fig" use:countUp={k.value}>{formatKpi(k, t.locale)}</span>
                {:else}
                  <span class="fig">{formatKpi(k, t.locale)}</span>
                {/if}
                {#if k.unit && k.value !== null}<span class="unit">{k.unit}</span>{/if}
              </span>
              {#if delta || k.status}
                <span class="aux">
                  {#if delta}
                    <span class="delta {delta.tone}" title={t("Change against the extension's baseline")}
                      ><span aria-hidden="true">{delta.arrow}</span> {delta.text}</span
                    >
                  {/if}
                  {#if k.status}<span class="status {k.status.tone}">{k.status.label}</span>{/if}
                </span>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
      {#if d.series && size !== 'sm'}
        <TileChart series={d.series} height={size === 'lg' ? 64 : 44} />
      {/if}
      {#if d.list}
        {#if d.list.length}
          <ul class="list">
            {#each d.list as item}
              <li><span>{item.label}</span>{#if item.meta}<span class="meta">{item.meta}</span>{/if}</li>
            {/each}
          </ul>
        {:else if !d.kpis}
          <div class="pipnote">
            <Mascot mood="steady" size={36} accessory={worn} decorative />
            <p class="soft">{t('Nothing coming up.')}</p>
          </div>
        {/if}
      {/if}
      {#if d.empty}
        <div class="empty">
          <div class="pipnote">
            <Mascot mood="idle" size={36} accessory={worn} decorative />
            <p>{t(d.empty.message)}</p>
          </div>
          {#if d.empty.action}<a class="btn action" href={d.empty.action.href}>{d.empty.action.label}</a>{/if}
        </div>
      {/if}
      {#if d.note}<p class="note">{d.note}</p>{/if}
    {/if}
  {/await}
</article>

<style>
  .tile {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-height: 132px;
    transition:
      border-color var(--dur-fast) var(--ease-out),
      transform var(--dur-press) var(--ease-out);
  }
  .tile.lg {
    grid-column: span 2;
  }
  @media (hover: hover) {
    .tile:not(.editing):hover {
      border-color: var(--accent);
    }
  }
  /* Pressed: the card gives a little under the finger (the whole card is the link). */
  .tile:not(.editing):has(h2 a:active) {
    transform: scale(0.985);
  }
  .tile.editing {
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .tile.editing :global(a),
  .tile.editing :global(button:not(.hide-btn)) {
    pointer-events: none;
  }
  .tile:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-2);
  }
  h2 {
    margin: 0;
    font-size: 0.875rem;
    font-weight: var(--weight-bold);
    color: var(--ink-2);
    letter-spacing: 0;
  }
  h2 a {
    color: inherit;
    text-decoration: none;
    outline: none;
  }
  /* Stretched link: the whole card is clickable without nesting interactive elements. */
  h2 a::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }
  .src {
    font-size: var(--text-xs);
    color: var(--ink-3);
    white-space: nowrap;
  }
  .shared {
    margin-left: 4px;
  }
  .kpis {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-2) var(--space-5);
  }
  .kpi {
    display: grid;
    gap: 2px;
  }
  .kpi .label {
    font-size: var(--text-xs);
    color: var(--ink-3);
  }
  .value {
    display: inline-flex;
    align-items: baseline;
    gap: 4px;
  }
  .fig {
    font-size: 1.375rem;
    font-weight: 650;
    letter-spacing: -0.01em;
    line-height: 1.1;
  }
  .main .fig {
    font-size: var(--text-2xl);
  }
  .unit {
    font-size: 0.875rem;
    color: var(--ink-2);
  }
  .aux {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    font-size: var(--text-xs);
  }
  .delta {
    color: var(--ink-2);
    font-weight: var(--weight-bold);
  }
  .delta.good {
    color: var(--good-ink);
  }
  .delta.bad {
    color: var(--critical-ink);
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    font-size: 0.875rem;
  }
  .list li {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .list li span:first-child {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .meta {
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .empty {
    display: grid;
    gap: var(--space-3);
    justify-items: start;
    margin-top: auto;
  }
  .pipnote {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .empty p,
  .soft {
    margin: 0;
    color: var(--ink-2);
    font-size: 0.875rem;
  }
  .action {
    display: inline-flex;
    align-items: center;
    position: relative;
    z-index: 1;
    font-size: var(--text-sm);
    text-decoration: none;
  }
  .note {
    margin: auto 0 0;
    font-size: var(--text-xs);
    color: var(--ink-3);
  }
  .skel {
    display: grid;
    gap: var(--space-2);
  }
  .skel span {
    display: block;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }
  .b1 {
    width: 40%;
    height: 32px;
  }
  .b2 {
    height: 44px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .tile {
      animation: rise var(--dur-base) var(--ease-out) both;
      animation-delay: calc(var(--i) * 40ms);
    }
    @media (hover: hover) {
      .tile:hover {
        transform: translateY(-1px);
      }
    }
    .tile.editing:not(:global(.sort-lifted)) {
      animation: wiggle 300ms ease-in-out infinite alternate;
      animation-delay: calc(var(--i) * -70ms);
    }
    .skel span {
      animation: pulse 1.2s ease-in-out infinite alternate;
    }
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
  @keyframes wiggle {
    from {
      transform: rotate(-0.35deg);
    }
    to {
      transform: rotate(0.35deg);
    }
  }
  @keyframes pulse {
    to {
      opacity: 0.45;
    }
  }
  @media (max-width: 560px) {
    .tile.lg {
      grid-column: auto;
    }
  }
  /* Above the card's stretched link. */
  /* Under the message, never squeezed beside it: a long word ("Spróbuj ponownie") stays on one line. */
  .retry {
    position: relative;
    z-index: 2;
    white-space: nowrap;
  }
</style>
