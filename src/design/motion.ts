import type { Transition, Variants } from 'motion/react';

/** Segmented pill, checkboxes, micro-toggles, button press */
export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 36,
  mass: 0.7,
};

/** Modals, sheets, drawers, swipe-to-reveal snap */
export const SPRING_FLUID: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

/** List item layout reflow, ambient floating, page crossfades */
export const SPRING_GENTLE: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 28,
  mass: 1,
};

/** Cherry feeding bounce, orb magnetize, celebration ring */
export const SPRING_BOUNCY: Transition = {
  type: 'spring',
  stiffness: 440,
  damping: 20,
  mass: 0.75,
};

export const SHEET_VARIANTS: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 12 },
  visible: { opacity: 1, scale: 1, y: 0, transition: SPRING_FLUID },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 8,
    transition: { duration: 0.16, ease: [0.32, 0.72, 0, 1] },
  },
};

export const BACKDROP_VARIANTS: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.16 } },
};

export const TASK_ITEM_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 6, scale: 0.985 },
  visible: { opacity: 1, y: 0, scale: 1, transition: SPRING_GENTLE },
  exit: { opacity: 0, scale: 0.96, transition: { duration: 0.14 } },
};
