<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import { enhance } from '#lib/forms.ts';
  import Icon from '#lib/ui/Icon.svelte';
  import PageHead from '#lib/ui/PageHead.svelte';
  import { tabsOf } from '#lib/ui/nav.ts';
  import { sortable, moved } from '#lib/ui/sortable.ts';
  import { MENU_NAME_MAX, START_DASHBOARD } from '#lib/menu.ts';
  import { useT } from '#lib/i18n/index.ts';
  let { data, form } = $props();
  const t = useT();

  type Item = { id: string; name: string; own: string; short: string | null; icon: string | null; hidden: boolean };
  // svelte-ignore state_referenced_locally
  let items = $state<Item[]>(data.items.map((i) => ({ ...i, icon: i.icon ?? null })));
  // svelte-ignore state_referenced_locally
  let start = $state(data.start);
  $effect(() => {
    items = data.items.map((i) => ({ ...i, icon: i.icon ?? null }));
    start = data.start;
  });
  // Drag to reorder: the list by its grip, or the tab bar preview itself (its apps in the bar).
  let formEl = $state<HTMLFormElement>();
  let dirty = false;
  const listMove = (from: number, to: number) => {
    items = moved(items, from, to);
    dirty = true;
  };
  const barMove = (from: number, to: number) => {
    const shownIds = moved(
      preview.shown.map((e) => e.id),
      from,
      to
    );
    items = [...shownIds.map((id) => items.find((i) => i.id === id)!), ...items.filter((i) => !shownIds.includes(i.id))];
    dirty = true;
  };
  // A drop saves at once (with whatever else changed), like rearranging apps on a phone.
  const dropped = () => {
    if (dirty) formEl?.requestSubmit();
    dirty = false;
  };
  const label = (i: Item) => i.name.trim() || i.own;
  /** What the phone's tab bar says: a name of the owner's own, else the app's short name. */
  const tabLabel = (i: Item) => (i.name.trim() && i.name.trim() !== i.own ? i.name.trim() : (i.short ?? i.own));
  // The phone's tab bar as it will look.
  const preview = $derived(tabsOf(items.map((i) => ({ ...i, href: i.id, navHidden: i.hidden }))));
  const changed = $derived(JSON.stringify(items.map((i) => [i.id, i.name.trim(), i.hidden])) + start !== JSON.stringify(data.items.map((i) => [i.id, i.name, i.hidden])) + data.start);
  const after = () => async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
    await update({ reset: false });
    await invalidateAll();
  };
</script>

<svelte:head><title>{t('Menu')}</title></svelte:head>

<PageHead title={t('Menu')} sub={t('The order and names of your apps, and where the assistant opens. Only for you.')} />

{#if !items.length}
  <p class="muted">{t('No apps yet: add some in System settings -> Apps.')}</p>
{:else}
  <form method="POST" action="?/save" class="menu" use:enhance={after} bind:this={formEl}>
    <p class="hint top">{t('Drag the apps in the bar, or hold one in the tab bar at the bottom, to change their order.')}</p>
    <div class="preview">
      <span class="tab on"><Icon name="home" size={20} /><span>{t('Home')}</span></span>
      <span class="bar-apps" style:--n={preview.shown.length} use:sortable={{ onmove: barMove, ondrop: dropped, immediate: true }}>
        {#each preview.shown as e (e.id)}
          <span class="tab app" data-sort-key={e.id} tabindex="0" role="button" aria-label={t('{app}: arrow keys move it', { app: tabLabel(e) })}
            ><Icon name={e.icon ?? 'apps'} size={20} /><span>{tabLabel(e)}</span></span
          >
        {/each}
      </span>
      {#if preview.more}<span class="tab"><Icon name="more" size={20} /><span>{t('More')}</span></span>{/if}
    </div>

    <div class="section-head"><h2>{t('Apps')}</h2></div>
    <ol class="list-group" use:sortable={{ onmove: listMove, ondrop: dropped, handle: '.grip', immediate: true }}>
      {#each items as it (it.id)}
        <li class="list-row" class:off={it.hidden} data-sort-key={it.id}>
          <input type="hidden" name="order" value={it.id} />
          {#if it.hidden}<input type="hidden" name="hidden" value={it.id} />{/if}
          <span class="list-icon"><Icon name={it.icon ?? 'apps'} size={18} /></span>
          <label class="name">
            <span class="sr">{t('Name of {app}', { app: it.own })}</span>
            <input name="name:{it.id}" bind:value={it.name} placeholder={it.own} maxlength={MENU_NAME_MAX} autocomplete="off" />
          </label>
          <span class="list-end">
            <input
              type="checkbox"
              role="switch"
              checked={!it.hidden}
              onchange={(e) => (it.hidden = !e.currentTarget.checked)}
              aria-label={t('Show {app} in the menu', { app: label(it) })}
              title={t('In the menu')}
            />
            <span class="grip" tabindex="0" role="button" aria-label={t('Move {title}: drag, or arrow keys', { title: label(it) })}><Icon name="grip" size={20} /></span>
          </span>
        </li>
      {/each}
    </ol>
    <p class="hint">{t('Switched off, an app is only under More.')}</p>

    <div class="section-head"><h2>{t('Open on')}</h2></div>
    <div class="list-group" role="radiogroup" aria-label={t('Open on')}>
      {#each [{ id: START_DASHBOARD, label: t('Home'), icon: 'home' }, ...items.map((i) => ({ id: i.id, label: label(i), icon: i.icon ?? 'apps' }))] as o (o.id)}
        <label class="list-row pick">
          <span class="list-icon"><Icon name={o.icon} size={18} /></span>
          <span class="list-text"><span class="list-title">{o.label}</span></span>
          <input type="radio" name="start" value={o.id} bind:group={start} />
        </label>
      {/each}
    </div>

    {#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
    <div class="buttons">
      <button class="btn-primary btn-lg btn-block" disabled={!changed}>{t('Save')}</button>
    </div>
  </form>
  <form method="POST" action="?/reset" class="reset" use:enhance={after}>
    <button class="btn-plain">{t('Back to the default menu')}</button>
  </form>
{/if}

<style>
  .menu {
    display: grid;
    gap: var(--space-2);
    max-width: 640px;
  }
  .preview {
    display: flex;
    gap: 2px;
    max-width: 420px;
    margin: 0 auto var(--space-3);
    padding: 5px;
    border-radius: var(--radius-lg);
    background: var(--fill-2);
  }
  .tab {
    flex: 1;
    min-width: 0;
    display: grid;
    justify-items: center;
    gap: 2px;
    padding: var(--space-2) 2px;
    border-radius: 20px;
    color: var(--ink-3);
    font-size: var(--text-xs);
  }
  .bar-apps {
    flex: var(--n, 3);
    display: flex;
    gap: 2px;
    min-width: 0;
  }
  .tab.app {
    cursor: grab;
    color: var(--ink-2);
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--ring);
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
  .grip {
    display: grid;
    place-items: center;
    width: var(--tap, 44px);
    height: var(--tap, 44px);
    margin-right: calc(var(--space-2) * -1);
    color: var(--ink-4);
    cursor: grab;
    touch-action: none;
  }
  .hint.top {
    margin: 0 auto var(--space-2);
    text-align: center;
  }
  .tab.on {
    color: var(--accent-ink);
    background: var(--accent-tint);
  }
  .tab span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  ol.list-group {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .name {
    flex: 1;
    min-width: 0;
  }
  .name input {
    width: 100%;
    text-overflow: ellipsis;
    min-height: var(--tap, 44px);
    border: 0;
    background: transparent;
    font-size: max(16px, var(--text-base));
    padding: 0;
  }
  .name input:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
    border-radius: var(--radius-xs);
  }
  .list-end {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .list-end input[type='checkbox'] {
    margin-left: var(--space-2);
  }
  .off .name input,
  .off .list-icon {
    opacity: 0.5;
  }
  .pick {
    cursor: pointer;
  }
  .pick input {
    margin-left: auto;
  }
  .hint {
    margin: 0 0 var(--space-3);
    font-size: var(--text-sm);
    color: var(--ink-3);
  }
  .error {
    color: var(--critical-ink);
  }
  .buttons {
    margin-top: var(--space-4);
  }
  .reset {
    max-width: 640px;
    margin-top: var(--space-2);
    text-align: center;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
