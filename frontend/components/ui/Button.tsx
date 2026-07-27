'use client';

import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * 공통 버튼 — 프로젝트 전역 버튼 스타일의 단일 소스.
 *
 * 기존에 37곳 이상 흩어져 있던 `bg-accent-600 hover:bg-accent-700 ...` 조합을 대체한다.
 * 색상은 accent 토큰(tailwind.config)에 연결되어 있어 리브랜딩이 자동 반영된다.
 */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-accent-600 hover:bg-accent-700 text-white ' +
    'disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:text-gray-500',
  secondary:
    'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 ' +
    'text-gray-700 dark:text-gray-300 disabled:opacity-50',
  ghost:
    'bg-transparent hover:bg-gray-100 dark:hover:bg-gray-800 ' +
    'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 disabled:opacity-40',
  danger:
    'bg-red-600 hover:bg-red-700 text-white disabled:bg-gray-300 dark:disabled:bg-gray-700',
  soft:
    'bg-accent-100 dark:bg-accent-900/30 hover:bg-accent-200 dark:hover:bg-accent-900/50 ' +
    'text-accent-700 dark:text-accent-300 disabled:opacity-50',
};

const SIZES: Record<ButtonSize, string> = {
  xs: 'px-2 py-1 text-xs gap-1 rounded',
  sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-lg',
  md: 'px-4 py-2 text-sm gap-2 rounded-lg',
  lg: 'px-4 py-2.5 text-sm gap-2 rounded-xl',
};

const SPINNER_SIZE: Record<ButtonSize, number> = { xs: 11, sm: 13, md: 15, lg: 16 };

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  /** true면 스피너를 보여주고 버튼을 비활성화한다 */
  loading?: boolean;
  /** 좌측 아이콘 (loading 중에는 스피너로 대체) */
  icon?: React.ReactNode;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    loading = false,
    icon,
    disabled,
    className = '',
    children,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={[
        'inline-flex items-center justify-center font-medium transition',
        'disabled:cursor-not-allowed',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-gray-900',
        VARIANTS[variant],
        SIZES[size],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...props}
    >
      {loading ? <Loader2 size={SPINNER_SIZE[size]} className="animate-spin" /> : icon}
      {children}
    </button>
  );
});

export default Button;
