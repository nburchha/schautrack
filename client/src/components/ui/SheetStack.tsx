import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { push } from '@/styles/motion';

export interface SheetPage {
  key: string;
  node: ReactNode;
}

/**
 * Push/pop navigation inside one sheet. The root stays mounted — hidden and
 * inert while a page covers it — so what you typed or picked there survives the
 * round trip; the pages above slide in from the right. Which title and Back
 * button the sheet shows is the owner's business (it knows `pages`).
 */
export function SheetStack({ root, pages }: { root: ReactNode; pages: SheetPage[] }) {
  const reduceMotion = useReducedMotion();
  const covered = pages.length > 0;
  return (
    <div className="relative" data-testid="sheet-stack">
      <div hidden={covered} inert={covered || undefined} aria-hidden={covered || undefined}>
        {root}
      </div>
      <AnimatePresence initial={false}>
        {pages.map((page, i) => {
          const top = i === pages.length - 1;
          return (
            <motion.div
              key={page.key}
              data-testid="sheet-page"
              hidden={!top}
              inert={!top || undefined}
              initial={reduceMotion ? false : { x: '100%' }}
              animate={{ x: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { x: '100%' }}
              transition={reduceMotion ? { duration: 0 } : push}
            >
              {page.node}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export default SheetStack;
