import type { CSSProperties } from 'react';
import { classNames } from '../../primitives/class-names';
import { GRID, HELIO, PRODUCT_NAME } from './Wordmark.name';
import type { WordmarkProps } from './Wordmark.types';

/**
 * Per-instance numbers (the caller's `size`, `radius`) ride into Wordmark.css as custom
 * properties rather than as loose inline declarations — the values stay in the stylesheet.
 */
type CssVars = CSSProperties & Record<`--${string}`, string>;

interface WebWordmarkProps extends WordmarkProps {
  className?: string;
  style?: CSSProperties;
}

/**
 * The HelioGrid wordmark: Geist, tightly tracked, the logo gradient on "Grid" only — the one place
 * the gradient fills type.
 */
export function Wordmark({ size = 22, tone = 'default', className, style }: WebWordmarkProps) {
  const vars: CssVars = { '--hg-wordmark-size': `${size}px`, ...style };
  if (tone === 'mono') {
    return (
      <span className={classNames('hg-wordmark', className)} data-tone={tone} style={vars}>
        {PRODUCT_NAME}
      </span>
    );
  }
  return (
    <span className={classNames('hg-wordmark', className)} data-tone={tone} style={vars}>
      {HELIO}
      <span className="hg-wordmark-grid">{GRID}</span>
    </span>
  );
}
