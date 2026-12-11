<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import { enhance } from '#lib/forms.ts';
  import Icon from '#lib/ui/Icon.svelte';
  import PageHead from '#lib/ui/PageHead.svelte';
  import { tabsOf } from '#lib/ui/nav.ts';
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
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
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
  <form method="POST" action="?/save" class="menu" use:enhance={after}>
    <div class="preview" aria-hidden="true">
      <span class="tab on"><Icon name="home" size={20} /><span>{t('Home')}</span></span>
      {#each preview.shown as e (e.id)}
        <span class="tab"><Icon name={e.icon ?? 'apps'} size={20} /><span>{tabLabel(e)}</span></span>
      {/each}
      {#if preview.more}<span class="tab"><Icon name="more" size={20} /><span>{t('More')}</span></span>{/if}
    </div>

    <div class="section-head"><h2>{t('Apps')}</h2></div>
    <ol class="list-group">
      {#each items as it, i (it.id)}
        <li class="list-row" class:off={it.hidden}>
          <input type="hidden" name="order" value={it.id} />
          {#if it.hidden}<input type="hidden" name="hidden" value={it.id} />{/if}
          <span class="list-icon"><Icon name={it.icon ?? 'apps'} size={18} /></span>
          <label class="name">
            <span class="sr">{t('Name of {app}', { app: it.own })}</span>
            <input name="name:{it.id}" bind:value={it.name} placeholder={it.own} maxlength={MENU_NAME_MAX} autocomplete="off" />
          </label>
          <span class="list-end">
            <button type="button" class="btn btn-icon btn-sm" aria-label={t('Move {title} up', { title: label(it) })} disabled={i === 0} onclick={() => move(i, -1)}><Icon name="up" size={18} /></button>
            <button type="button" class="btn btn-icon btn-sm" aria-label={t('Move {title} down', { title: label(it) })} disabled={i === items.length - 1} onclick={() => move(i, 1)}><Icon name="down" size={18} /></button>
            <input
              type="checkbox"
              role="switch"
              checked={!it.hidden}
              onchange={(e) => (it.hidden = !e.currentTarget.checked)}
              aria-label={t('Show {app} in the menu', { app: label(it) })}
              title={t('In the menu')}
            />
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
