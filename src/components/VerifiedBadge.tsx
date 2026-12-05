import { BadgeCheck } from 'lucide-react';

export function VerifiedBadge({
  verified,
  className = 'w-3.5 h-3.5',
}: {
  verified?: boolean;
  className?: string;
}) {
  if (!verified) return null;
  return (
    <span
      title="Verified account"
      aria-label="Verified account"
      className="inline-flex items-center shrink-0 text-sky-500 dark:text-sky-400"
    >
      <BadgeCheck className={className} strokeWidth={2.35} />
    </span>
  );
}
