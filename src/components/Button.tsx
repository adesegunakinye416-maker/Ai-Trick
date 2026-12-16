import React from 'react';
import { ArrowRight } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'violet' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  href?: string;
  withArrow?: boolean;
  fullWidthOnMobile?: boolean;
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  href,
  withArrow = false,
  fullWidthOnMobile = false,
  className = '',
  children,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center gap-2.5 font-semibold tracking-tight rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F542] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101323] whitespace-nowrap shrink-0 cursor-pointer';

  const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#C8F542] text-[#101323] hover:bg-[#d4f862] active:scale-[0.99]',
    secondary:
      'bg-[#161A2E] text-[#F5F6F8] border border-[#F5F6F8]/15 hover:border-[#F5F6F8]/35 hover:bg-[#1C213A]',
    violet:
      'bg-[#8B5CF6]/15 text-[#F5F6F8] border border-[#8B5CF6]/40 hover:bg-[#8B5CF6]/25 hover:border-[#8B5CF6]/65',
    ghost:
      'bg-transparent text-[#F5F6F8]/80 hover:text-[#F5F6F8] hover:bg-[#161A2E]',
  };

  const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'min-h-[40px] px-4 py-2 text-xs',
    md: 'min-h-[46px] px-5 py-2.5 text-sm',
    lg: 'min-h-[52px] px-7 py-3.5 text-base',
  };

  const widthClass = fullWidthOnMobile ? 'w-full sm:w-auto' : '';
  const combinedClasses = `${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${widthClass} ${className}`.trim();

  if (href) {
    return (
      <a href={href} className={combinedClasses}>
        <span>{children}</span>
        {withArrow && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
      </a>
    );
  }

  return (
    <button type="button" className={combinedClasses} {...props}>
      <span>{children}</span>
      {withArrow && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
    </button>
  );
};
