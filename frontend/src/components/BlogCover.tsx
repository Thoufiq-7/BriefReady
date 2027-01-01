import type { DeepDivePost } from "../data/blogPosts";

export function BlogCover({
  variant,
  className = "h-44 w-full",
}: {
  variant: DeepDivePost["coverVariant"];
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-line bg-subtle ${className}`}
      aria-hidden="true"
    >
      {variant === "modern-simple" && (
        <svg viewBox="0 0 420 200" className="h-full w-full" fill="none">
          <rect width="420" height="200" fill="var(--br-subtle)" />
          <circle cx="330" cy="60" r="88" fill="var(--br-unclear-bg)" opacity="0.9" />
          <rect x="28" y="34" width="210" height="38" rx="10" fill="var(--br-surface)" stroke="var(--br-border)" />
          <text x="44" y="58" fill="var(--br-unclear-text)" fontSize="13" fontFamily="JetBrains Mono, monospace" fontWeight="600">
            &ldquo;modern &amp; simple&rdquo;
          </text>
          <path d="M44 102H220M44 122H180" stroke="var(--br-border)" strokeWidth="2" strokeLinecap="round" />
          <rect x="28" y="138" width="142" height="28" rx="14" fill="var(--br-missing-bg)" stroke="var(--br-missing-border)" />
          <text x="42" y="156" fill="var(--br-missing-text)" fontSize="11" fontFamily="JetBrains Mono, monospace" fontWeight="700">
            +12h scope risk
          </text>
        </svg>
      )}

      {variant === "substring-guard" && (
        <svg viewBox="0 0 420 200" className="h-full w-full" fill="none">
          <rect width="420" height="200" fill="var(--br-subtle)" />
          <rect x="30" y="36" width="160" height="58" rx="12" fill="var(--br-surface)" stroke="var(--br-confirmed-border)" />
          <text x="46" y="61" fill="var(--br-confirmed-text)" fontSize="11" fontFamily="JetBrains Mono, monospace" fontWeight="700">
            ✓ exact match
          </text>
          <text x="46" y="79" fill="var(--br-muted)" fontSize="11" fontFamily="JetBrains Mono, monospace">
            span [18, 34]
          </text>
          <path d="M190 65H230" stroke="var(--br-accent)" strokeWidth="2" strokeDasharray="4 4" />
          <rect x="230" y="96" width="160" height="58" rx="12" fill="var(--br-missing-bg)" stroke="var(--br-missing-border)" />
          <text x="246" y="121" fill="var(--br-missing-text)" fontSize="11" fontFamily="JetBrains Mono, monospace" fontWeight="700">
            ✕ demoted
          </text>
          <text x="246" y="139" fill="var(--br-missing-text)" fontSize="10.5" fontFamily="JetBrains Mono, monospace" opacity="0.85">
            quote not verbatim
          </text>
        </svg>
      )}

      {variant === "nine-pillars" && (
        <svg viewBox="0 0 420 200" className="h-full w-full" fill="none">
          <rect width="420" height="200" fill="var(--br-subtle)" />
          {[0, 1, 2].map((row) =>
            [0, 1, 2].map((col) => {
              const confirmed = (row === 0 && col < 2) || (row === 1 && col === 0);
              const unclear = (row === 0 && col === 2) || (row === 1 && col === 1);
              const fill = confirmed
                ? "var(--br-confirmed-bg)"
                : unclear
                  ? "var(--br-unclear-bg)"
                  : "var(--br-missing-bg)";
              const stroke = confirmed
                ? "var(--br-confirmed-border)"
                : unclear
                  ? "var(--br-unclear-border)"
                  : "var(--br-missing-border)";
              return (
                <rect
                  key={`${row}-${col}`}
                  x={42 + col * 116}
                  y={30 + row * 48}
                  width="102"
                  height="36"
                  rx="8"
                  fill={fill}
                  stroke={stroke}
                />
              );
            }),
          )}
        </svg>
      )}

      {variant === "hinglish-chat" && (
        <svg viewBox="0 0 420 200" className="h-full w-full" fill="none">
          <rect width="420" height="200" fill="var(--br-subtle)" />
          <rect x="28" y="34" width="230" height="52" rx="14" fill="var(--br-surface)" stroke="var(--br-border)" />
          <text x="44" y="57" fill="var(--br-ink)" fontSize="12" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="600">
            &ldquo;simple sa website, jaldi chahiye&rdquo;
          </text>
          <text x="44" y="74" fill="var(--br-unclear-text)" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
            flagged: simple sa · jaldi
          </text>
          <rect x="162" y="114" width="230" height="52" rx="14" fill="var(--br-confirmed-bg)" stroke="var(--br-confirmed-border)" />
          <text x="178" y="137" fill="var(--br-confirmed-text)" fontSize="11.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">
            → 4 clear English questions
          </text>
          <text x="178" y="154" fill="var(--br-muted)" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
            [PHONE_1] masked cleanly
          </text>
        </svg>
      )}
    </div>
  );
}
