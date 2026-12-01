// Efeitos de interface sem dependência: ondinha de toque, troca de tema com revelação circular
// e gesto de arrastar. Tudo respeita "reduzir movimento" do sistema.
import { useRef, type PointerEvent as RPointerEvent } from 'react';

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const RIPPLE = '.btn, .chip, .icon, .tabs a, .fab, .shortcuts > *, .menu a, .keypad button, .fold-head, .segmented button, .alert-act, .swatch';

/**
 * Ondinha a partir do ponto tocado (estilo Material). Um único listener no documento, em vez de um
 * componente por botão: vale para qualquer elemento que case com RIPPLE, inclusive os que já existem.
 */
export function initRipple() {
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (reducedMotion() || e.button !== 0) return;
      const host = (e.target as Element | null)?.closest<HTMLElement>(RIPPLE);
      if (!host || (host as HTMLButtonElement).disabled) return;
      const r = host.getBoundingClientRect();
      const size = Math.hypot(r.width, r.height) * 2;
      const dot = document.createElement('span');
      dot.className = 'ripple';
      dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
      host.appendChild(dot);
      dot.addEventListener('animationend', () => dot.remove(), { once: true });
    },
    { passive: true },
  );
}

/**
 * Roda `update` dentro de uma View Transition com revelação circular a partir de (x, y).
 * Sem suporte (navegador antigo) ou com movimento reduzido, só aplica a mudança.
 */
export function circularTransition(x: number, y: number, update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  if (!doc.startViewTransition || reducedMotion()) return update();
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const t = doc.startViewTransition(update);
  t.ready
    .then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => {});
}

/**
 * Arrastar na horizontal para a esquerda. Passou de `threshold` px → chama `onCommit`.
 * Movimento mais vertical que horizontal é tratado como rolagem e ignorado.
 */
export function useSwipeLeft(onCommit: () => void, threshold = 96) {
  const st = useRef<{ x: number; y: number; dx: number; locked: boolean | null; el: HTMLElement } | null>(null);

  const set = (el: HTMLElement, dx: number, anim: boolean) => {
    el.style.transition = anim ? 'transform .25s cubic-bezier(.2,.8,.2,1)' : 'none';
    el.style.transform = dx ? `translateX(${dx}px)` : '';
    el.parentElement?.style.setProperty('--swipe', String(Math.min(1, -dx / threshold)));
  };

  return {
    onPointerDown(e: RPointerEvent<HTMLElement>) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      st.current = { x: e.clientX, y: e.clientY, dx: 0, locked: null, el: e.currentTarget };
    },
    onPointerMove(e: RPointerEvent<HTMLElement>) {
      const s = st.current;
      if (!s) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (s.locked === null && Math.hypot(dx, dy) > 8) {
        s.locked = Math.abs(dx) > Math.abs(dy) * 1.2;
        if (s.locked) s.el.setPointerCapture(e.pointerId);
      }
      if (!s.locked) return;
      s.dx = Math.min(0, dx);
      set(s.el, s.dx, false);
    },
    onPointerUp() {
      const s = st.current;
      st.current = null;
      if (!s || !s.locked) return;
      if (-s.dx >= threshold) {
        set(s.el, -s.el.offsetWidth, true);
        window.setTimeout(onCommit, 180);
      } else set(s.el, 0, true);
    },
    onPointerCancel() {
      const s = st.current;
      st.current = null;
      if (s) set(s.el, 0, true);
    },
  };
}
