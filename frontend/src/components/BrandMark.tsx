export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="2.5"
        width="27"
        height="27"
        rx="8"
        className="fill-accent"
      />
      <path
        d="M9.5 11.5H20.5M9.5 16H16.5M9.5 20.5H14"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="text-accent-ink"
      />
      <path
        d="M17.5 19.8L19.6 21.8L23.5 16.8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-accent-ink"
      />
    </svg>
  );
}
