/**
 * Drag to reorder (spec 001, "Arranging"): a Svelte action for a container whose children carry
 * `data-sort-key`. The owner keeps the array; the action only reports moves (`onmove(from, to)`) while the
 * item follows the finger, and slides the other items to their new places (FLIP), so a keyed `{#each}` can
 * reorder its array live.
 *
 * - Touch: press and hold (`hold` ms, default 350) lifts an item; moving first scrolls the page as usual.
 *   With `immediate`, a touch lifts the item as soon as it moves (an edit mode where scrolling is the
 *   exception, e.g. a short bar). Mouse and pen: the item lifts after a 4 px move.
 * - Keyboard: with an item focused, the arrow keys move it one place (the alternative to the gesture).
 * - `enabled: false` turns it all off (the list is not in edit mode).
 * - `onlift` is called when a hold lifts an item (e.g. to enter an edit mode from a long press).
 */
export interface SortableOptions {
  enabled?: boolean;
  onmove: (from: number, to: number) => void;
  ondrop?: () => void;
  onlift?: (index: number) => void;
  hold?: number;
  immediate?: boolean;
  /** Only start a drag from inside this selector (a handle); default: anywhere on the item. */
  handle?: string;
  /** false: only a touch hold lifts an item (mouse drags and arrow keys are off), e.g. outside edit mode. */
  mouse?: boolean;
}

const SLOP = 8;
const ease = 'cubic-bezier(0.23, 1, 0.32, 1)';

function reduced(): boolean {
  return document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function sortable(node: HTMLElement, initial: SortableOptions) {
  let opts = initial;
  const items = () => [...node.querySelectorAll<HTMLElement>(':scope > [data-sort-key]')];

  let pressed: { el: HTMLElement; id: number; x: number; y: number; type: string } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settling = false;
  let drag: { el: HTMLElement; id: number; dx: number; dy: number; x: number; y: number; index: number } | null = null;

  /** Slide every item except the dragged one from where it was to where it is now. */
  const flip = (before: Map<HTMLElement, DOMRect>) => {
    if (reduced()) return;
    for (const el of items()) {
      if (el === drag?.el) continue;
      const a = before.get(el);
      if (!a) continue;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (!dx && !dy) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 220, easing: ease });
    }
  };

  /** Reorder through the owner, then settle the DOM and slide the others. */
  const moveTo = (to: number) => {
    if (!drag || settling || to === drag.index) return;
    settling = true;
    const before = new Map(items().map((el) => [el, el.getBoundingClientRect()]));
    const from = drag.index;
    drag.index = to;
    opts.onmove(from, to);
    queueMicrotask(() =>
      requestAnimationFrame(() => {
        settling = false;
        follow();
        flip(before);
      })
    );
  };

  /** Where the layout puts an item, without the drag's own offset. */
  const homeOf = (el: HTMLElement): DOMRect => {
    const t = el.style.transform;
    el.style.transform = 'none';
    const r = el.getBoundingClientRect();
    el.style.transform = t;
    return r;
  };

  /** The dragged item under the pointer: its offset from where the layout puts it. */
  const follow = () => {
    if (!drag) return;
    const el = drag.el;
    el.style.transform = 'none';
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${drag.x - drag.dx - r.left}px, ${drag.y - drag.dy - r.top}px) scale(1.04)`;
  };

  /** The index the pointer is over: the item whose box holds it, else the nearest centre. */
  const indexAt = (x: number, y: number): number => {
    const home = homeOf(drag!.el);
    // Still over its own place: stay (else two items would swap back and forth).
    if (x >= home.left && x <= home.right && y >= home.top && y <= home.bottom) return drag!.index;
    const list = items();
    let best = drag!.index;
    let bestD = Infinity;
    list.forEach((el, i) => {
      if (el === drag!.el) return;
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        best = i;
        bestD = -1;
        return;
      }
      if (bestD < 0) return;
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bestD && d < Math.max(r.width, r.height)) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };

  const lift = () => {
    if (!pressed) return;
    const el = pressed.el;
    const index = items().indexOf(el);
    if (index < 0) return;
    const r = el.getBoundingClientRect();
    drag = { el, id: pressed.id, dx: pressed.x - r.left, dy: pressed.y - r.top, x: pressed.x, y: pressed.y, index };
    try {
      el.setPointerCapture(pressed.id);
    } catch {
      // the pointer is gone already
    }
    el.classList.add('sort-lifted');
    node.classList.add('sort-dragging');
    document.documentElement.setAttribute('data-sorting', '');
    if (navigator.vibrate) navigator.vibrate(8);
    opts.onlift?.(index);
    follow();
  };

  const end = (drop: boolean) => {
    clearTimeout(timer);
    pressed = null;
    if (!drag) return;
    const el = drag.el;
    const at = el.getBoundingClientRect();
    el.style.transform = '';
    el.classList.remove('sort-lifted');
    node.classList.remove('sort-dragging');
    document.documentElement.removeAttribute('data-sorting');
    const home = el.getBoundingClientRect();
    if (!reduced()) {
      el.animate([{ transform: `translate(${at.left - home.left}px, ${at.top - home.top}px) scale(1.04)` }, { transform: 'none' }], {
        duration: 260,
        easing: ease
      });
    }
    drag = null;
    if (drop) opts.ondrop?.();
  };

  const down = (e: PointerEvent) => {
    if (opts.enabled === false || e.button > 0) return;
    if (opts.mouse === false && e.pointerType !== 'touch') return;
    const target = e.target as HTMLElement;
    if (opts.handle && !target.closest(opts.handle)) return;
    if (!opts.handle && target.closest('input, textarea, select, [data-no-sort]')) return;
    const el = target.closest<HTMLElement>('[data-sort-key]');
    if (!el || el.parentElement !== node) return;
    pressed = { el, id: e.pointerId, x: e.clientX, y: e.clientY, type: e.pointerType };
    if (e.pointerType === 'touch' && !opts.immediate) timer = setTimeout(lift, opts.hold ?? 350);
  };

  const move = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) {
      drag.x = e.clientX;
      drag.y = e.clientY;
      follow();
      moveTo(indexAt(e.clientX, e.clientY));
      return;
    }
    if (!pressed || e.pointerId !== pressed.id) return;
    const far = Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > (pressed.type === 'touch' ? SLOP : 4);
    if (!far) return;
    if (pressed.type === 'touch' && !opts.immediate && !drag) {
      // Moved before the hold: the finger is scrolling, not dragging.
      clearTimeout(timer);
      pressed = null;
      return;
    }
    lift();
  };

  /** While an item is lifted, the page must not scroll under the finger (iOS needs a cancelled touchmove). */
  const touchmove = (e: TouchEvent) => {
    if (drag || (pressed && opts.immediate)) e.preventDefault();
  };
  /** A drag ends without a click on what was dragged (a link would open otherwise). */
  let swallow = false;
  const up = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) swallow = true;
    end(true);
  };
  const click = (e: MouseEvent) => {
    if (swallow) {
      e.preventDefault();
      e.stopPropagation();
      swallow = false;
    }
  };
  const contextmenu = (e: Event) => {
    if (pressed || drag) e.preventDefault();
  };

  const key = (e: KeyboardEvent) => {
    if (opts.enabled === false || opts.mouse === false) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-sort-key]');
    if (!el || el.parentElement !== node || (e.target as HTMLElement).closest('input, textarea, select')) return;
    const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (!d) return;
    const list = items();
    const from = list.indexOf(el);
    const to = from + d;
    if (to < 0 || to >= list.length) return;
    e.preventDefault();
    const before = new Map(list.map((x) => [x, x.getBoundingClientRect()]));
    opts.onmove(from, to);
    queueMicrotask(() =>
      requestAnimationFrame(() => {
        flip(before);
        (el.matches(':focus-visible, :focus') ? el : el.querySelector<HTMLElement>(':focus')) ?? el.focus();
        opts.ondrop?.();
      })
    );
  };

  node.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', () => end(false));
  node.addEventListener('touchmove', touchmove, { passive: false });
  node.addEventListener('click', click, true);
  node.addEventListener('contextmenu', contextmenu);
  node.addEventListener('keydown', key);

  return {
    update(next: SortableOptions) {
      opts = next;
      if (next.enabled === false) end(false);
    },
    destroy() {
      clearTimeout(timer);
      node.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      node.removeEventListener('touchmove', touchmove);
      node.removeEventListener('click', click, true);
      node.removeEventListener('contextmenu', contextmenu);
      node.removeEventListener('keydown', key);
    }
  };
}

/** The array with one item moved from `from` to `to` (a copy). */
export function moved<T>(list: T[], from: number, to: number): T[] {
  const out = list.slice();
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x);
  return out;
}
