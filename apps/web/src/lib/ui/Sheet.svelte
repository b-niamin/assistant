<script lang="ts">
  /**
   * A bottom sheet (a centred window on a computer, spec 001): a title, a round close button, an optional
   * fixed head and action, and a body that scrolls. Escape and the backdrop close it, and on a phone so does
   * pulling it down by its top (the grab bar). Focus moves in when it opens, Tab stays inside, and goes back
   * where it was when it closes. `full` takes the whole screen on a phone (a long list, a timer).
   */
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import { quintOut, cubicOut } from 'svelte/easing';
  import Icon from './Icon.svelte';
  import { reducedMotion } from '#lib/motion.ts';
  import { useT } from '#lib/i18n/index.ts';

  let {
    title = '',
    full = false,
    onclose,
    head,
    action,
    children
  }: { title?: string; full?: boolean; onclose: () => void; head?: Snippet; action?: Snippet; children: Snippet } = $props();
  const t = useT();
  const reduced = typeof matchMedia === 'function' && reducedMotion();
  const wide = typeof matchMedia === 'function' && matchMedia('(min-width: 960px)').matches;
  let body = $state<HTMLDivElement>();
  let sheet = $state<HTMLDivElement>();

  // Focus: into the sheet on open, kept inside with Tab, back to where it was on close.
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
  onMount(() => {
    const before = document.activeElement as HTMLElement | null;
    const first = body?.querySelector<HTMLElement>('input:not([type=hidden]):not([disabled]), select, textarea');
    // A phone keeps its keyboard down: only a computer jumps into the first field.
    (wide && first ? first : sheet)?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  });
  const trap = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !sheet) return;
    const list = [...sheet.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
    if (!list.length) return;
    const [a, z] = [list[0], list[list.length - 1]];
    if (e.shiftKey && (document.activeElement === a || document.activeElement === sheet)) {
      e.preventDefault();
      z.focus();
    } else if (!e.shiftKey && document.activeElement === z) {
      e.preventDefault();
      a.focus();
    }
  };

  // Pull down to close (phones): the sheet follows the finger from its top bar; let go past a third of
  // its height, or with a quick flick, and it closes; otherwise it springs back.
  let pull = $state<{ id: number; y0: number; t0: number; dy: number } | null>(null);
  let settling = $state(false);
  const grabDown = (e: PointerEvent) => {
    if (wide || (e.target as HTMLElement).closest('button, a, input')) return;
    pull = { id: e.pointerId, y0: e.clientY, t0: performance.now(), dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const grabMove = (e: PointerEvent) => {
    if (!pull || e.pointerId !== pull.id) return;
    const d = e.clientY - pull.y0;
    // Upwards it only gives a little (rising friction), downwards it follows.
    pull.dy = d >= 0 ? d : -Math.sqrt(-d) * 2;
  };
  const grabUp = (e: PointerEvent) => {
    if (!pull || e.pointerId !== pull.id) return;
    const h = sheet?.offsetHeight ?? 600;
    const speed = pull.dy / Math.max(1, performance.now() - pull.t0);
    const close = pull.dy > h / 3 || (pull.dy > 24 && speed > 0.11);
    settling = true;
    if (close) {
      pull.dy = h;
      setTimeout(onclose, reduced ? 0 : 200);
    } else {
      pull = null;
    }
    setTimeout(() => (settling = false), 260);
  };
  /** Back to the top of the body (a new step in the same sheet). */
  export function scrollTop() {
    body?.scrollTo(0, 0);
  }
</script>

<svelte:window onkeydown={(e) => (e.key === 'Escape' ? onclose() : trap(e))} />
<div
  class="sheet-bg"
  role="presentation"
  onclick={onclose}
  style:opacity={pull ? Math.max(0, 1 - pull.dy / 400) : undefined}
  in:fade={{ duration: reduced ? 0 : 240 }}
  out:fade={{ duration: reduced ? 0 : 180 }}
></div>
<div
  bind:this={sheet}
  class="sheet"
  class:full
  class:settling
  role="dialog"
  aria-modal="true"
  aria-label={title || t('Details')}
  tabindex="-1"
  style:translate={pull ? `0 ${pull.dy}px` : undefined}
  in:fly={{ y: wide ? 16 : '100%', duration: reduced ? 0 : 380, easing: quintOut, opacity: wide ? 0 : 1 }}
  out:fly={{ y: wide ? 16 : '100%', duration: reduced ? 0 : 220, easing: cubicOut, opacity: wide ? 0 : 1 }}>
  <!-- The pull handle: the grab bar and the title row. -->
  <div class="pull" role="presentation" onpointerdown={grabDown} onpointermove={grabMove} onpointerup={grabUp} onpointercancel={() => (pull = null)}>
  <div class="grab" aria-hidden="true"></div>
  <div class="top">
    <h2>{title}</h2>
    {#if action}{@render action()}{/if}
    <button class="btn btn-icon btn-sm" type="button" onclick={onclose} aria-label={t('Close')}><Icon name="close" size={18} /></button>
  </div>
  </div>
  {#if head}<div class="head">{@render head()}</div>{/if}
  <div class="body" bind:this={body}>{@render children()}</div>
</div>

<style>
  .sheet-bg {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: 60;
  }
  .sheet {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 90dvh;
    z-index: 61;
    display: flex;
    flex-direction: column;
    background: var(--surface);
    color: var(--ink);
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
    box-shadow: var(--shadow-pop);
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
  .sheet.full {
    height: 100dvh;
    max-height: none;
    border-radius: 0;
    padding-top: env(safe-area-inset-top, 0px);
  }
  .sheet:focus {
    outline: none;
  }
  .pull {
    flex: none;
    touch-action: none;
  }
  .sheet.settling {
    transition: translate var(--dur-base) var(--ease-sheet);
  }
  .grab {
    flex: none;
    width: 38px;
    height: 5px;
    margin: 8px auto 0;
    border-radius: 3px;
    background: var(--fill-1);
  }
  .top,
  .head,
  .body {
    width: 100%;
    max-width: 600px;
    margin: 0 auto;
    padding-left: var(--space-4);
    padding-right: var(--space-4);
  }
  .top {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding-top: var(--space-2);
    padding-bottom: var(--space-2);
  }
  .top h2 {
    flex: 1;
    min-width: 0;
    font-size: var(--text-lg);
    font-weight: var(--weight-bold);
  }
  .head {
    flex: none;
    padding-bottom: var(--space-2);
  }
  .body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding-bottom: var(--space-6);
  }
  @media (min-width: 960px) {
    .sheet,
    .sheet.full {
      left: 50%;
      right: auto;
      top: 50%;
      bottom: auto;
      width: min(640px, calc(100vw - 48px));
      height: auto;
      max-height: 86vh;
      border-radius: var(--radius-lg);
      transform: translate(-50%, -50%);
      overflow: hidden;
      padding-top: 0;
    }
    .grab {
      display: none;
    }
  }
</style>
