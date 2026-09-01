import React from 'react';

interface BrandLogoProps {
  variant?: 'full' | 'icon' | 'mark';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero' | 'custom';
  className?: string;
  showSubtitle?: boolean;
  subtitleText?: string;
  theme?: 'light' | 'dark' | 'auto';
}

export function BrandLogo({
  variant = 'full',
  size = 'md',
  className = '',
  showSubtitle = false,
  subtitleText = 'Handcrafted Slow Fashion',
  theme = 'auto',
}: BrandLogoProps) {
  // Height and style mappings
  const heightClasses = {
    xs: variant === 'full' ? 'h-6' : 'h-6 w-auto',
    sm: variant === 'full' ? 'h-8' : 'h-8 w-auto',
    md: variant === 'full' ? 'h-10' : 'h-10 w-auto',
    lg: variant === 'full' ? 'h-14' : 'h-14 w-auto',
    xl: variant === 'full' ? 'h-20' : 'h-20 w-auto',
    hero: variant === 'full' ? 'h-28 sm:h-36' : 'h-24 w-auto',
    custom: '',
  };

  const imageSrc = variant === 'icon' || variant === 'mark' ? '/icon.svg' : '/logo.svg';
  const altText = variant === 'icon' || variant === 'mark' ? 'Hook & Chain Icon' : 'Hook & Chain Official Logo';

  return (
    <div className={`inline-flex flex-col items-center justify-center ${className}`}>
      <img
        src={imageSrc}
        alt={altText}
        referrerPolicy="no-referrer"
        className={`${heightClasses[size]} object-contain select-none transition-transform hover:scale-[1.02] duration-200 rounded-xl bg-white p-1 shadow-2xs border border-stone-100/90`}
        loading="eager"
      />
      {showSubtitle && (
        <span className="text-[11px] tracking-widest uppercase font-medium text-stone-500 mt-1">
          {subtitleText}
        </span>
      )}
    </div>
  );
}

/**
 * Compact Icon / Favicon badge with pure white background & crisp border
 */
export function BrandIconBadge({
  size = 36,
  className = '',
  onClick,
}: {
  size?: number;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{ width: size, height: size }}
      className={`rounded-xl bg-white border border-stone-200/90 p-1 flex items-center justify-center shadow-xs shrink-0 overflow-hidden ${
        onClick ? 'cursor-pointer hover:border-teal-400 transition-colors' : ''
      } ${className}`}
    >
      <img
        src="/icon.svg"
        alt="Hook & Chain Icon"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain"
      />
    </div>
  );
}
