import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// The text-style utilities in styles/global.css (text-body, text-footnote, …)
// are font sizes. Left unregistered, tailwind-merge reads `text-<unknown>` as a
// text *color* and lets `text-footnote` and `text-label-2` knock each other out.
const TEXT_STYLES = [
  'large-title',
  'title1',
  'title2',
  'title3',
  'headline',
  'body',
  'callout',
  'subheadline',
  'footnote',
  'caption1',
  'caption2',
];

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: TEXT_STYLES }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
