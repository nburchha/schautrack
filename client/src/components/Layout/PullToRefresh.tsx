import { useQueryClient } from '@tanstack/react-query';
import { PULL_THRESHOLD, usePullToRefresh } from '@/hooks/usePullToRefresh';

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
        className={`grid size-9 place-items-center rounded-full border border-white/10 bg-[#131b36] shadow-lg ${refreshing ? 'animate-spin' : ''}`}
        style={refreshing ? undefined : { transform: `rotate(${progress * 270}deg)` }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-primary">
          <path d="M21 12a9 9 0 1 1-3-6.7" /><path d="M21 4v5h-5" />
        </svg>
      </div>
    </div>
  );
}
