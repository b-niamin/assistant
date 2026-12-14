/**
 * Saving the menu's order from the menu itself (TabBar on a phone, the header on a computer): dragging an
 * app there posts the new order to /menu's `order` action, which keeps names, hidden apps and the start page.
 */
import { deserialize } from '$app/forms';
import { invalidateAll } from '$app/navigation';

/** The full order after the visible ids were rearranged: those first, the rest as they were. */
export function withVisibleOrder(all: string[], visible: string[]): string[] {
  return [...visible, ...all.filter((id) => !visible.includes(id))];
}

export async function saveMenuOrder(order: string[]): Promise<boolean> {
  const body = new FormData();
  for (const id of order) body.append('order', id);
  try {
    const res = await fetch('/menu?/order', { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } });
    const ok = deserialize(await res.text()).type === 'success';
    await invalidateAll();
    return ok;
  } catch {
    await invalidateAll();
    return false;
  }
}
