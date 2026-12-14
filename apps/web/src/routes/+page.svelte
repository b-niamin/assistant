<script lang="ts">
  import { onMount } from 'svelte';
  import { deserialize } from '$app/forms';
  import { invalidateAll } from '$app/navigation';
  import { sortable, moved } from '#lib/ui/sortable.ts';
  import Tile from '#lib/dashboard/Tile.svelte';
  import Mascot from '#lib/Mascot.svelte';
  import PageHead from '#lib/ui/PageHead.svelte';
  import Icon from '#lib/ui/Icon.svelte';
  import { moodForHour, type Mood } from '#lib/mascot.ts';
  import { useT } from '#lib/i18n/index.ts';
  let { data, form } = $props();
  const t = useT();

  // The server renders its own clock; the browser re-reads its local time after hydration.
  const greet = (now: Date) => {
    const h = now.getHours();
    return {
      mood: moodForHour(h) as Mood,
      greeting: h < 5 ? t('Good night') : h < 12 ? t('Good morning') : h < 18 ? t('Good afternoon') : t('Good evening'),
      today: now.toLocaleDateString(t.locale, { weekday: 'long', day: 'numeric', month: 'long' })
    };
  };
  let clock = $state(greet(new Date()));
  onMount(() => (clock = greet(new Date())));
  // Arrange (spec 003): the grid itself goes into edit mode, like a phone's home screen. Tiles are dragged
  // into place (a long press lifts one, and also starts edit mode), "−" hides a tile, hidden ones wait in a
  // tray under the grid; Done saves the order for this profile.
  let arranging = $state(false);
  let order = $state<string[]>([]);
  let hidden = $state<string[]>([]);
  let saving = $state(false);
  let error = $state('');
  const startArrange = () => {
    if (arranging) return;
    order = data.layout.map((x) => x.key);
    hidden = data.layout.filter((x) => x.hidden).map((x) => x.key);
    error = '';
    arranging = true;
  };
  const byKey = $derived(new Map(data.tiles.map((x) => [x.key, x])));
  const meta = $derived(new Map(data.layout.map((x) => [x.key, x])));
  // What the grid shows: the saved tiles, or the draft while arranging.
  const shown = $derived(arranging ? order.filter((k) => !hidden.includes(k)) : data.tiles.map((x) => x.key));
  const tray = $derived(order.filter((k) => hidden.includes(k)));
  const onmove = (from: number, to: number) => {
    const next = moved(shown, from, to);
    order = [...next, ...order.filter((k) => !next.includes(k))];
  };
  const hide = (key: string) => (hidden = [...hidden, key]);
  const show = (key: string) => {
    hidden = hidden.filter((k) => k !== key);
    // Back at the end of the shown tiles.
    order = [...order.filter((k) => k !== key && !hidden.includes(k)), key, ...order.filter((k) => hidden.includes(k))];
  };
  const done = async () => {
    saving = true;
    const body = new FormData();
    for (const k of order) body.append('order', k);
    for (const k of hidden) body.append('hidden', k);
    try {
      const res = await fetch('?/layout', { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } });
      const r = deserialize(await res.text());
      if (r.type === 'failure') {
        error = String((r.data as { error?: string })?.error ?? t('Could not save. Try again.'));
        return;
      }
      await invalidateAll();
      arranging = false;
    } catch {
      error = t('Could not save. Try again.');
    } finally {
      saving = false;
    }
  };
  const profileName = $derived(data.profiles.find((p) => p.id === data.profileId)?.name ?? data.profileId);
</script>

<svelte:head><title>{t('Assistant')}</title></svelte:head>

<PageHead title={`${clock.greeting}, ${profileName}`} sub={clock.today} mood={clock.mood}>
  {#snippet actions()}
    {#if arranging}
      <button class="btn-primary btn-sm" onclick={done} disabled={saving} aria-busy={saving}>{saving ? t('Saving…') : t('Done')}</button>
    {:else if data.layout.length}
      <button class="btn-glass btn-icon btn-sm" onclick={startArrange} aria-label={t('Arrange')} title={t('Arrange')}><Icon name="apps" size={18} /></button>
    {/if}
  {/snippet}
</PageHead>

{#if arranging}
  <p class="arrange-hint" aria-live="polite">
    {t('Drag tiles to reorder them, − hides one. Saved for {name} only.', { name: profileName })}
  </p>
  {#if error}<p class="status critical" role="alert">{error}</p>{/if}
{/if}

<section
  class="grid"
  class:arranging
  aria-label={t('Dashboard')}
  use:sortable={{ enabled: data.layout.length > 0, mouse: arranging, onmove, onlift: startArrange }}
>
  {#each shown as key, i (key)}
    {@const tile = byKey.get(key)}
    {#if tile}
      <Tile
        title={tile.title}
        source={tile.extensionName}
        shared={tile.scope === 'shared'}
        size={tile.size}
        href={tile.href}
        data={tile.data}
        index={i}
        sortKey={key}
        editing={arranging}
        onhide={() => hide(key)}
      />
    {:else}
      <!-- Shown again while arranging: its data comes after Done. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <article class="card placeholder" data-sort-key={key} tabindex="0" aria-label={meta.get(key)?.title}>
        <button type="button" class="hide-btn" aria-label={t('Hide {title}', { title: meta.get(key)?.title ?? key })} onclick={() => hide(key)}>−</button>
        <h2>{meta.get(key)?.title}</h2>
        <p class="muted">{meta.get(key)?.source}</p>
      </article>
    {/if}
  {:else}
    <div class="card none">
      <Mascot mood="idle" size={72} decorative />
      <p class="muted">
        {data.layout.length
          ? t('All tiles are hidden: use Arrange to show some.')
          : t('No apps for this profile yet. Ask Claude to build one, or turn one on in Settings.')}
      </p>
    </div>
  {/each}
</section>

{#if arranging && tray.length}
  <section class="tray" aria-label={t('Hidden tiles')}>
    <h2>{t('Hidden tiles')}</h2>
    <div class="chips">
      {#each tray as key (key)}
        <button type="button" class="chip" onclick={() => show(key)} aria-label={t('Show {title}', { title: meta.get(key)?.title ?? key })}>
          <span aria-hidden="true">+</span> {meta.get(key)?.title} <span class="muted">{meta.get(key)?.source}</span>
        </button>
      {/each}
    </div>
  </section>
{/if}

<style>
  .arrange-hint {
    margin: 0 0 var(--space-3);
    color: var(--ink-2);
    font-size: var(--text-md);
  }
  .placeholder {
    position: relative;
    min-height: 132px;
    display: grid;
    align-content: start;
    gap: var(--space-1);
  }
  .placeholder h2 {
    margin: 0;
    font-size: 0.875rem;
    color: var(--ink-2);
  }
  .placeholder p {
    margin: 0;
    font-size: var(--text-xs);
  }
  .tray {
    margin-top: var(--space-5);
    display: grid;
    gap: var(--space-2);
  }
  .tray h2 {
    margin: 0;
    font-size: var(--text-md);
    color: var(--ink-2);
  }
  .tray .chips {
    flex-wrap: wrap;
    overflow: visible;
  }
  .tray .chip .muted {
    font-size: var(--text-xs);
  }
  .none {
    grid-column: 1 / -1;
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    padding: var(--space-6) var(--space-4);
    text-align: center;
  }
  .none p {
    margin: 0;
    max-width: 40ch;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    grid-auto-flow: dense;
    gap: var(--space-3);
  }
</style>
