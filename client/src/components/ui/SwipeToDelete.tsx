import { useRef, type ReactNode } from 'react';
import { motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { Trash2 } from 'lucide-react';
import { useCoarsePointer } from '@/hooks/useCoarsePointer';
import { haptic } from '@/lib/haptics';

// Past this leftward distance (px) or release speed (px/s) the swipe deletes.
const DELETE_DISTANCE = 96;
const DELETE_VELOCITY = 600;

/**
 * Swipe a row left to reveal a delete action and commit by letting go past the
 * threshold. Touch devices only: with a mouse the visible delete button is the
 * affordance, and a drag handler would only fight text selection. The caller's
 * delete flow (including its Undo toast) is reused as is.
 */
export function SwipeToDelete({ enabled, onDelete, label, children }: {
  enabled: boolean;
  onDelete: () => void;
  /** Accessible name only; the revealed strip is decorative (the row's own delete button is the AT path). */
  label: string;
  children: ReactNode;
}) {
  const coarse = useCoarsePointer();
  const justDragged = useRef(false);
  const armed = useRef(false);
  // The red strip sits under the row, so at rest its edge shows through the
  // row's anti-aliased rounded corners as a pink outline. Reveal it only once
  // the row has actually moved.
  const x = useMotionValue(0);
  const stripOpacity = useTransform(x, [-6, 0], [1, 0]);

  if (!enabled || !coarse) return <>{children}</>;

  const handleDrag = (_: PointerEvent, info: PanInfo) => {
    const past = info.offset.x < -DELETE_DISTANCE;
    if (past && !armed.current) haptic('select'); // tick when crossing the commit line
    armed.current = past;
  };

  const handleDragEnd = (_: PointerEvent, info: PanInfo) => {
    armed.current = false;
    // A drag ends in a click on the same element; swallow that one click so
    // swiping a card does not also open the meal page.
    justDragged.current = true;
    setTimeout(() => {
      justDragged.current = false;
    }, 0);
    if (info.offset.x < -DELETE_DISTANCE || info.velocity.x < -DELETE_VELOCITY) {
      haptic('warning');
      onDelete();
    }
  };

  return (
    <div
      className="relative overflow-hidden"
      onClickCapture={(e) => {
        if (justDragged.current) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
    >
      <motion.div
        aria-hidden="true"
        style={{ opacity: stripOpacity }}
        data-testid="swipe-delete-strip"
        className="absolute inset-y-0 right-0 flex w-full items-center justify-end gap-1.5 bg-red pr-5 text-body font-semibold text-on-red"
      >
        <Trash2 className="size-5" strokeWidth={2.25} />
        <span className="sr-only">{label}</span>
      </motion.div>
      <motion.div
        drag="x"
        style={{ x }}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0.5, right: 0 }}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        className="relative bg-cell"
        data-testid="swipe-delete-content"
      >
        {children}
      </motion.div>
    </div>
  );
}
