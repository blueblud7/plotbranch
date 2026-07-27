'use client';

/**
 * 공통 배지 — 상태/심각도 표시용 pill의 단일 소스.
 *
 * 가디언(심각도), 비트 상태, 복선 상태, 장르 태그 등에서 반복되던
 * `text-xs px-1.5 py-0.5 rounded bg-*-100 text-*-700` 조합을 대체한다.
 */

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';
export type BadgeSize = 'xs' | 'sm';

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300',
  accent: 'bg-accent-100 dark:bg-accent-900/40 text-accent-700 dark:text-accent-300',
  success: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  warning: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300',
  danger: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
  info: 'bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300',
};

const SIZES: Record<BadgeSize, string> = {
  xs: 'text-[11px] px-1.5 py-0.5 gap-0.5',
  sm: 'text-xs px-2 py-0.5 gap-1',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  size?: BadgeSize;
  icon?: React.ReactNode;
}

export default function Badge({
  tone = 'neutral',
  size = 'xs',
  icon,
  className = '',
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center rounded font-medium whitespace-nowrap',
        TONES[tone],
        SIZES[size],
        className,
      ].join(' ')}
      {...props}
    >
      {icon}
      {children}
    </span>
  );
}

/** AICheck / 이탈 감지의 severity → BadgeTone 매핑 */
export function severityTone(severity?: string): BadgeTone {
  if (severity === 'error') return 'danger';
  if (severity === 'warning') return 'warning';
  return 'info';
}
