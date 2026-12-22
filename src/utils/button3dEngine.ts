let initialized = false;

/**
 * Lightweight global 3D tactile button engine (zero React re-renders).
 * Tracks pointer position for dynamic 3D tilt + specular spotlight and triggers
 * compositor-only press shockwave feedback across all interactive buttons.
 */
export function init3DButtonEngine(): void {
  if (initialized || typeof window === 'undefined' || typeof document === 'undefined') return;
  initialized = true;

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let activeHoverBtn: HTMLElement | null = null;
  let rafId = 0;
  let pendingClientX = 0;
  let pendingClientY = 0;

  const findButtonTarget = (target: EventTarget | null): HTMLElement | null => {
    if (!(target instanceof Element)) return null;
    const btn = target.closest('button, [data-btn-3d="true"]');
    if (!(btn instanceof HTMLElement)) return null;
    if (btn.hasAttribute('disabled') || btn.getAttribute('aria-disabled') === 'true') return null;
    if (btn.classList.contains('underline') || btn.dataset.flat === 'true') return null;
    return btn;
  };

  const applyTiltAndSpotlight = () => {
    rafId = 0;
    const btn = activeHoverBtn;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const x = Math.max(0, Math.min(rect.width, pendingClientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, pendingClientY - rect.top));
    const px = (x / rect.width) * 100;
    const py = (y / rect.height) * 100;

    btn.style.setProperty('--bx', `${px.toFixed(1)}%`);
    btn.style.setProperty('--by', `${py.toFixed(1)}%`);

    if (!prefersReducedMotion() && rect.width <= 520 && rect.height <= 180) {
      const tiltX = ((0.5 - y / rect.height) * 6).toFixed(2);
      const tiltY = ((x / rect.width - 0.5) * 6).toFixed(2);
      btn.style.setProperty('--rx', `${tiltX}deg`);
      btn.style.setProperty('--ry', `${tiltY}deg`);
    } else {
      btn.style.setProperty('--rx', '0deg');
      btn.style.setProperty('--ry', '0deg');
    }
  };

  document.addEventListener(
    'pointermove',
    (e: PointerEvent) => {
      const btn = findButtonTarget(e.target);
      if (activeHoverBtn && activeHoverBtn !== btn) {
        activeHoverBtn.style.setProperty('--rx', '0deg');
        activeHoverBtn.style.setProperty('--ry', '0deg');
      }
      activeHoverBtn = btn;
      if (!btn) return;
      pendingClientX = e.clientX;
      pendingClientY = e.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(applyTiltAndSpotlight);
      }
    },
    { passive: true }
  );

  document.addEventListener(
    'pointerleave',
    () => {
      if (activeHoverBtn) {
        activeHoverBtn.style.setProperty('--rx', '0deg');
        activeHoverBtn.style.setProperty('--ry', '0deg');
        activeHoverBtn = null;
      }
    },
    true
  );

  document.addEventListener(
    'pointerdown',
    (e: PointerEvent) => {
      const btn = findButtonTarget(e.target);
      if (!btn || prefersReducedMotion()) return;
      const rect = btn.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const px = (((e.clientX - rect.left) / rect.width) * 100).toFixed(1);
        const py = (((e.clientY - rect.top) / rect.height) * 100).toFixed(1);
        btn.style.setProperty('--bx', `${px}%`);
        btn.style.setProperty('--by', `${py}%`);
      }
      btn.removeAttribute('data-kg-pulse');
      // Force quick attribute re-trigger without full layout reflow
      window.requestAnimationFrame(() => {
        btn.setAttribute('data-kg-pulse', '1');
        window.setTimeout(() => {
          btn.removeAttribute('data-kg-pulse');
        }, 420);
      });
    },
    { passive: true }
  );
}
