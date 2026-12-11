interface PassHarborLogoProps {
  compact?: boolean;
  onDark?: boolean;
}

export function PassHarborLogo({ compact = false, onDark = false }: PassHarborLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-hero-canopy text-white shadow-sm ring-1 ring-white/15">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4 8.5C4 6.843 5.343 5.5 7 5.5H17C18.657 5.5 20 6.843 20 8.5V10.2C18.9 10.5 18.1 11.5 18.1 12.7C18.1 13.9 18.9 14.9 20 15.2V16.5C20 18.157 18.657 19.5 17 19.5H7C5.343 19.5 4 18.157 4 16.5V15.2C5.1 14.9 5.9 13.9 5.9 12.7C5.9 11.5 5.1 10.5 4 10.2V8.5Z"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path
            d="M8.5 15.5C9.5 12 11 10.2 12 10.2C13 10.2 14.5 12 15.5 15.5"
            stroke="#fb923c"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="12" cy="8.2" r="1" fill="#fb923c" />
        </svg>
      </span>
      <span className="flex flex-col text-left leading-tight">
        <span
          className={`font-display text-lg font-extrabold tracking-tight ${
            onDark ? 'text-white' : 'text-[var(--text-primary)]'
          }`}
        >
          PassHarbor
        </span>
        {!compact && (
          <span
            className={`hidden text-[11px] font-medium sm:block ${
              onDark ? 'text-blue-200' : 'text-[var(--text-muted)]'
            }`}
          >
            Verified Live Experiences
          </span>
        )}
      </span>
    </span>
  );
}
