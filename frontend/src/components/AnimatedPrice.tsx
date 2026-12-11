import { CSSProperties } from 'react';
import { formatCurrency } from '../utils/format';

interface AnimatedPriceProps {
  amount: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Renders formatted currency and replays a subtle keyframed motion pop
 * whenever the amount changes, disabled cleanly when prefers-reduced-motion is set.
 */
export function AnimatedPrice({
  amount,
  className = '',
  style,
}: AnimatedPriceProps) {
  return (
    <span
      key={amount}
      data-testid="animated-price-total"
      className={`inline-block animate-price-pop tabular-nums motion-reduce:animate-none ${className}`}
      style={style}
    >
      {formatCurrency(amount)}
    </span>
  );
}
