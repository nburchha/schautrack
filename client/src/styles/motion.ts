import type { Transition } from 'motion/react';

/**
 * The motion vocabulary of the app. Four named curves, so a push, a sheet and a
 * ring all move the way iOS moves them instead of each component inventing its
 * own numbers. Animate transform and opacity only (never layout, never blur).
 *
 * MotionConfig reducedMotion="user" (main.tsx) already turns transform
 * animations off for people who ask; `fade` is what stays.
 */
export const push: Transition = { type: 'spring', duration: 0.5, bounce: 0 };
export const sheet: Transition = { type: 'spring', duration: 0.45, bounce: 0.1 };
export const snappy: Transition = { type: 'spring', duration: 0.3, bounce: 0.15 };
export const fade: Transition = { duration: 0.2, ease: 'easeOut' };

/** A pushed layer slides this far under its child (fraction of the width) and dims. */
export const PARENT_SHIFT = -0.3;
