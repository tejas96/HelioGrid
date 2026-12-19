import type { CSSProperties } from 'react';
import { classNames } from '../../primitives/class-names';
import { LINEA, PRODUCT_NAME, RAY } from './Wordmark.name';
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
 * The Raylinea wordmark: Geist, tightly tracked, the logo gradient on "linea" only — the one place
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
      {RAY}
      <span className="hg-wordmark-tail">{LINEA}</span>
    </span>
  );
}
