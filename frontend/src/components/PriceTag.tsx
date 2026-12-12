import { formatCurrency } from '../utils/format';

interface PriceTagProps {
  price: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  suffix?: string;
  size?: 'sm' | 'md' | 'lg';
  align?: 'left' | 'right';
}

export function PriceTag({
  price,
  originalPrice = null,
  discountPercent = null,
  suffix,
  size = 'md',
  align = 'left',
}: PriceTagProps) {
  const hasDiscount = originalPrice !== null && originalPrice > price;
  const computedDiscount =
    hasDiscount && discountPercent !== null
      ? discountPercent
      : hasDiscount
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : null;

  const priceSizeClass =
    size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-xl';

  return (
    <div className={align === 'right' ? 'text-left sm:text-right' : 'text-left'}>
      <div
        className={`flex flex-wrap items-baseline gap-2 ${
          align === 'right' ? 'sm:justify-end' : ''
        }`}
      >
        {hasDiscount && (
          <span className="text-xs font-medium line-through tabular-nums text-[var(--text-muted)]">
            {formatCurrency(originalPrice)}
          </span>
        )}
        <strong
          className={`font-display ${priceSizeClass} font-extrabold tabular-nums text-[var(--text-primary)]`}
        >
          {formatCurrency(price)}
        </strong>
        {hasDiscount && computedDiscount !== null && computedDiscount > 0 && (
          <span
            className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold"
            style={{
              backgroundColor: 'var(--success-bg)',
              borderColor: 'var(--success-border)',
              color: 'var(--success-text)',
            }}
          >
            {computedDiscount}% OFF
          </span>
        )}
      </div>
      {suffix && (
        <span className="block text-xs font-medium text-[var(--text-muted)]">
          {suffix}
        </span>
      )}
    </div>
  );
}
