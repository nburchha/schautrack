import { createContext } from 'react';

/**
 * The element pushed layers portal into. `undefined` means no shell provides one
 * (a bare test render) and layers use document.body; `null` means the shell
 * exists but its root has not mounted yet, so layers wait one commit.
 *
 * It is state, not a `document.getElementById` in render: on a deep link the
 * first layer renders in the same pass that creates the root, and a portal whose
 * container changes between renders is torn down and remounted — which threw
 * away the layer's state and replayed its enter animation.
 */
export const StackRootContext = createContext<HTMLElement | null | undefined>(undefined);
