import { RefreshCw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { PULL_THRESHOLD, usePullToRefresh } from '@/hooks/usePullToRefresh';
import { cn } from '@/lib/utils';

/** Spinner that follows the finger while pulling down; mounted once in the authenticated shell. */
export default function PullToRefresh() {
  const queryClient = useQueryClient();
  const { pull, refreshing } = usePullToRefresh({
    onRefresh: () => queryClient.refetchQueries({ type: 'active' }),
  });
  if (pull === 0 && !refreshing) return null;
  const progress = Math.min(pull / PULL_THRESHOLD, 1);
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-[70] flex justify-center"
      style={{ transform: `translateY(${pull - 28}px)`, opacity: progress }}
    >
      <div
        className="grid size-9 place-items-center rounded-full bg-elevated-cell text-tint shadow-thumb"
        style={refreshing ? undefined : { transform: `rotate(${progress * 270}deg)` }}
      >
        <RefreshCw className={cn('size-[18px]', refreshing && 'animate-spin')} strokeWidth={2.5} />
      </div>
    </div>
  );
}
