// Small tactile feedback for taps and gestures. Android/Chromium expose
// navigator.vibrate; iOS Safari does not, but toggling an <input switch>
// (Safari 17.4+) makes the system play its selection haptic, so that is used
// as a best-effort fallback. Anything unsupported is silently a no-op.

type Haptic = 'tap' | 'select' | 'success' | 'warning';

const PATTERNS: Record<Haptic, number | number[]> = {
  tap: 8,
  select: 12,
  success: [10, 40, 14],
  warning: [20, 50, 20],
};

let iosSwitch: HTMLInputElement | null = null;

function iosTick() {
  if (!iosSwitch) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.setAttribute('aria-hidden', 'true');
    input.tabIndex = -1;
    input.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
    document.body.appendChild(input);
    iosSwitch = input;
  }
  iosSwitch.click();
}

function reducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function haptic(kind: Haptic = 'tap'): void {
  if (typeof navigator === 'undefined' || reducedMotion()) return;
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(PATTERNS[kind]);
    return;
  }
  try {
    iosTick();
  } catch {
    /* no haptics on this device */
  }
}
