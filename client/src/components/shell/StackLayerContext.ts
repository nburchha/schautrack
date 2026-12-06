import { createContext, useContext, type MutableRefObject } from 'react';

/** What a pushed page tells the layer it sits in: how to go back (for the edge swipe). */
export interface StackLayerApi {
  backRef: MutableRefObject<(() => void) | null>;
}

export const StackLayerContext = createContext<StackLayerApi | null>(null);

export function useStackLayer(): StackLayerApi | null {
  return useContext(StackLayerContext);
}
