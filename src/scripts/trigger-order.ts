import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * ScrollTrigger menghitung posisi pin sesuai urutan refresh. Bila pin dibuat tidak
 * berurutan dengan letaknya di halaman (atau dibuat ulang setelah resize), pin di
 * bawahnya dihitung tanpa ruang pin di atasnya dan bergeser ±1 layar.
 * Fungsi ini memberi refreshPriority menurut urutan DOM, lalu mengurutkan ulang.
 */
export function orderTriggers(): void {
  const all = ScrollTrigger.getAll().filter((trigger) => trigger.trigger instanceof Element);
  const sorted = [...all].sort((a, b) => {
    const ta = a.trigger as Element;
    const tb = b.trigger as Element;
    if (ta === tb) return 0;
    const position = ta.compareDocumentPosition(tb);
    if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
    if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
    return 0;
  });
  sorted.forEach((trigger, index) => { trigger.vars.refreshPriority = sorted.length - index; });
  ScrollTrigger.sort();
}

/** Satu refresh terjadwal (debounce) agar banyak gambar/resize tidak memicu refresh beruntun. */
let timer = 0;
export function scheduleRefresh(delay = 200): void {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    orderTriggers();
    ScrollTrigger.refresh();
  }, delay);
}
