// Inline SVG icons and small drawings used on the case pages. All are decorative (aria-hidden).

const INK = "#2c2c2b";
const PAPER = "#ffffff";
const WARM = "#f6f5f4";
const GREEN = "#2f9e6e";
const RED = "#e0533d";
const ORANGE = "#f2994a";
const YELLOW = "#f6c445";
const BLUE = "#3e7bd6";
const PURPLE = "#8b6cd9";

// Empty state: an open folder waiting for its first case.
export function EmptyCasesIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 140" className={className} aria-hidden="true" fill="none">
      <ellipse cx="100" cy="124" rx="70" ry="8" fill={WARM} />
      <path d="M38 44 h40 l10 10 h74 a6 6 0 0 1 6 6 v58 a6 6 0 0 1 -6 6 H38 a6 6 0 0 1 -6 -6 V50 a6 6 0 0 1 6 -6Z" fill={YELLOW} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="54" y="30" width="76" height="62" rx="6" fill={PAPER} stroke={INK} strokeWidth="2.5" transform="rotate(-6 92 61)" />
      <rect x="64" y="42" width="36" height="5" rx="2.5" fill={INK} transform="rotate(-6 92 61)" />
      <rect x="64" y="54" width="52" height="4" rx="2" fill="#d9d7d3" transform="rotate(-6 92 61)" />
      <path d="M32 70 h136 l-8 48 a6 6 0 0 1 -6 5 H46 a6 6 0 0 1 -6 -5Z" fill={ORANGE} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M150 22 v10 M145 27 h10" stroke={BLUE} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M168 44 v6 M165 47 h6" stroke={RED} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="30" cy="30" r="4" fill={GREEN} />
    </svg>
  );
}

// Summary ready: a document with a check and a little burst.
export function SummaryIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 100" className={className} aria-hidden="true" fill="none">
      <circle cx="60" cy="50" r="40" fill={WARM} />
      <rect x="38" y="20" width="44" height="58" rx="6" fill={PAPER} stroke={INK} strokeWidth="2.5" />
      <rect x="46" y="30" width="22" height="4" rx="2" fill={INK} />
      <rect x="46" y="40" width="28" height="3" rx="1.5" fill="#d9d7d3" />
      <rect x="46" y="48" width="24" height="3" rx="1.5" fill="#d9d7d3" />
      <circle cx="80" cy="70" r="13" fill={GREEN} stroke={INK} strokeWidth="2.5" />
      <path className="check-draw" d="M74 70 l4.5 4.5 L86 66" stroke={PAPER} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 30 l6 2 M24 50 h6 M96 26 l-5 4" stroke={ORANGE} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

// Small tiles for each document type (40x40, inside a warm rounded square).

type DocKind = "applications" | "pnw" | "credit" | "income" | "appraisal" | "cps";

export function DocIcon({ kind }: { kind: DocKind }) {
  return (
    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-warm)]">
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" fill="none">
        {kind === "applications" && (
          <>
            <rect x="7" y="4" width="18" height="24" rx="3" fill={PAPER} stroke={INK} strokeWidth="1.8" />
            <circle cx="16" cy="12" r="3.2" fill={BLUE} />
            <path d="M10.5 21c1-3 3-4.4 5.5-4.4s4.5 1.4 5.5 4.4" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
        {kind === "pnw" && (
          <>
            <ellipse cx="16" cy="22" rx="9" ry="3.5" fill={YELLOW} stroke={INK} strokeWidth="1.8" />
            <path d="M7 22v-4c0 1.9 4 3.5 9 3.5s9-1.6 9-3.5v4" fill={YELLOW} />
            <ellipse cx="16" cy="17" rx="9" ry="3.5" fill={YELLOW} stroke={INK} strokeWidth="1.8" />
            <ellipse cx="16" cy="11" rx="9" ry="3.5" fill={ORANGE} stroke={INK} strokeWidth="1.8" />
          </>
        )}
        {kind === "credit" && (
          <>
            <path d="M5 21a11 11 0 0 1 22 0" stroke="#e4e2df" strokeWidth="4" strokeLinecap="round" />
            <path d="M5 21a11 11 0 0 1 17.5-8.9" stroke={GREEN} strokeWidth="4" strokeLinecap="round" />
            <path d="M16 21l5-6" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <circle cx="16" cy="21" r="2.2" fill={INK} />
          </>
        )}
        {kind === "income" && (
          <>
            <path d="M8 4h16v24l-2.7-2-2.6 2-2.7-2-2.7 2-2.6-2L8 28Z" fill={PAPER} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M12 10h8M12 14h6" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="19" cy="20" r="3.4" fill={RED} />
          </>
        )}
        {kind === "appraisal" && (
          <>
            <path d="M6 15 16 7l10 8v12H6Z" fill={PAPER} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M4 16 16 6l12 10" stroke={RED} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="13" y="19" width="6" height="8" rx="1" fill={ORANGE} stroke={INK} strokeWidth="1.5" />
          </>
        )}
        {kind === "cps" && (
          <>
            <rect x="6" y="4" width="17" height="23" rx="3" fill={PAPER} stroke={INK} strokeWidth="1.8" />
            <path d="M10 10h9M10 14h7" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M10 21c1.5-2 2.5 1.5 4 0s2-1.5 3 0" stroke={PURPLE} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M21 26l6-11 2 1-6 11-2.5 1.2Z" fill={YELLOW} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </span>
  );
}

// Upload glyph for the dropzone.
export function UploadGlyph({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={"transition-transform duration-200 " + (active ? "-translate-y-0.5 scale-110" : "")}
    >
      <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

export function CheckGlyph({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" fill="none">
      <path className="check-draw" d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
