interface CategoryCoverArtProps {
  category: string;
  compact?: boolean;
}

function getCategoryPalette(category: string): {
  from: string;
  to: string;
  accent: string;
  key: string;
} {
  switch (category.toLowerCase()) {
    case 'concert':
      return { from: '#0b2247', to: '#1e3a8a', accent: '#fb923c', key: 'concert' };
    case 'conference':
      return { from: '#0c2d48', to: '#0e7490', accent: '#38bdf8', key: 'conference' };
    case 'sports':
      return { from: '#064e3b', to: '#047857', accent: '#34d399', key: 'sports' };
    case 'theatre':
      return { from: '#4c1d24', to: '#9a3412', accent: '#fbbf24', key: 'theatre' };
    case 'workshop':
      return { from: '#1e293b', to: '#0f4c81', accent: '#a5f3fc', key: 'workshop' };
    default:
      return { from: '#0f172a', to: '#1d4ed8', accent: '#93c5fd', key: 'other' };
  }
}

export function CategoryCoverArt({ category, compact = false }: CategoryCoverArtProps) {
  const palette = getCategoryPalette(category);

  return (
    <div
      data-testid={`category-cover-${palette.key}`}
      className={`relative w-full overflow-hidden ${compact ? 'h-16' : 'h-24'}`}
      style={{
        backgroundImage: `linear-gradient(135deg, ${palette.from} 0%, ${palette.to} 100%)`,
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 320 96"
        preserveAspectRatio="none"
        className="h-full w-full opacity-35"
      >
        {palette.key === 'concert' && (
          <>
            <path
              d="M0 72 Q 80 28 160 66 T 320 52"
              fill="none"
              stroke={palette.accent}
              strokeWidth="2.5"
            />
            <path
              d="M0 54 Q 90 12 180 50 T 320 34"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
            <circle cx="265" cy="24" r="34" fill={palette.accent} fillOpacity="0.22" />
          </>
        )}
        {palette.key === 'conference' && (
          <>
            <path
              d="M20 76 L95 34 L175 56 L260 22 L305 46"
              fill="none"
              stroke={palette.accent}
              strokeWidth="2"
            />
            <circle cx="95" cy="34" r="5" fill={palette.accent} />
            <circle cx="175" cy="56" r="5" fill="#ffffff" />
            <circle cx="260" cy="22" r="6" fill={palette.accent} />
            <rect x="20" y="18" width="52" height="52" rx="10" stroke="#ffffff" strokeOpacity="0.2" fill="none" />
          </>
        )}
        {palette.key === 'sports' && (
          <>
            <ellipse cx="265" cy="56" rx="70" ry="38" fill="none" stroke={palette.accent} strokeWidth="2.5" />
            <ellipse cx="265" cy="56" rx="46" ry="24" fill="none" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1.5" />
            <line x1="0" y1="82" x2="170" y2="12" stroke={palette.accent} strokeOpacity="0.45" strokeWidth="2" />
          </>
        )}
        {palette.key === 'theatre' && (
          <>
            <path d="M0 0 Q 65 72 0 96 Z" fill={palette.accent} fillOpacity="0.25" />
            <path d="M320 0 Q 255 72 320 96 Z" fill={palette.accent} fillOpacity="0.25" />
            <circle cx="160" cy="48" r="40" fill="#ffffff" fillOpacity="0.14" />
          </>
        )}
        {(palette.key === 'workshop' || palette.key === 'other') && (
          <>
            <circle cx="260" cy="48" r="42" stroke={palette.accent} strokeWidth="2" fill="none" />
            <circle cx="260" cy="48" r="24" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.5" fill="none" />
            <polygon points="36,78 72,22 108,78" fill={palette.accent} fillOpacity="0.22" />
          </>
        )}
      </svg>
    </div>
  );
}
