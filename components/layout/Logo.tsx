import { cn } from '@/lib/utils';

const MARK_SRC = '/android-chrome-192x192.png';

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 text-sidebar-foreground', className)}>
      <Mark className="size-8" />
      {compact ? null : <span className="font-serif text-[1.65rem] leading-none tracking-tight">Saga</span>}
    </span>
  );
}

export function Mark({ className }: { className?: string }) {
  return (
    <img
      src={MARK_SRC}
      alt=""
      width={32}
      height={32}
      decoding="async"
      className={cn('size-8 shrink-0 rounded-lg', className)}
    />
  );
}