// Inline SVG illustrations. Following the Notion guide, colour lives here and
// nowhere else in the interface. All are decorative (aria-hidden).

const INK = "#2c2c2b";
const PAPER = "#ffffff";
const WARM = "#f6f5f4";
const GREEN = "#2f9e6e";
const RED = "#e0533d";
const ORANGE = "#f2994a";
const YELLOW = "#f6c445";
const BLUE = "#3e7bd6";
const PURPLE = "#8b6cd9";

// Home hero: a stack of documents turning into a house and a summary card.
export function HeroIllustration({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 300" className={className} aria-hidden="true" fill="none">
      <circle cx="372" cy="70" r="40" fill={YELLOW} />
      <path d="M0 250 C 90 200, 170 230, 250 214 S 410 180, 480 206 V300 H0Z" fill="#cfe8d9" />
      <path d="M0 270 C 120 236, 220 262, 330 246 S 440 236, 480 244 V300 H0Z" fill={GREEN} opacity="0.85" />

      {/* documents */}
      <g className="float" style={{ animationDelay: "0s" }}>
        <rect x="58" y="64" width="120" height="150" rx="10" fill={PAPER} stroke={INK} strokeWidth="2.5" transform="rotate(-8 118 139)" />
        <g transform="rotate(-8 118 139)">
          <rect x="76" y="86" width="56" height="8" rx="4" fill={INK} />
          <rect x="76" y="106" width="84" height="5" rx="2.5" fill="#d9d7d3" />
          <rect x="76" y="118" width="72" height="5" rx="2.5" fill="#d9d7d3" />
          <rect x="76" y="130" width="80" height="5" rx="2.5" fill="#d9d7d3" />
          <rect x="76" y="152" width="40" height="24" rx="5" fill={ORANGE} />
        </g>
      </g>
      <g className="float" style={{ animationDelay: "-2s" }}>
        <rect x="112" y="52" width="120" height="150" rx="10" fill={PAPER} stroke={INK} strokeWidth="2.5" transform="rotate(5 172 127)" />
        <g transform="rotate(5 172 127)">
          <rect x="130" y="74" width="64" height="8" rx="4" fill={INK} />
          <rect x="130" y="94" width="84" height="5" rx="2.5" fill="#d9d7d3" />
          <rect x="130" y="106" width="60" height="5" rx="2.5" fill="#d9d7d3" />
          <circle cx="150" cy="150" r="18" fill={BLUE} />
          <path d="M142 150 l6 6 l11 -12" stroke={PAPER} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="176" y="142" width="36" height="5" rx="2.5" fill="#d9d7d3" />
          <rect x="176" y="154" width="26" height="5" rx="2.5" fill="#d9d7d3" />
        </g>
      </g>

      {/* arrow */}
      <path d="M248 130 C 270 118, 284 118, 302 128" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="2 7" />
      <path d="M296 120 l8 8 l-10 4" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* house */}
      <g>
        <path d="M320 150 L370 108 L420 150 V214 H320Z" fill={PAPER} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M308 158 L370 104 L432 158" stroke={RED} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="356" y="170" width="28" height="44" rx="3" fill={ORANGE} stroke={INK} strokeWidth="2.5" />
        <rect x="332" y="160" width="18" height="18" rx="3" fill="#bfe0f2" stroke={INK} strokeWidth="2" />
        <rect x="390" y="160" width="18" height="18" rx="3" fill="#bfe0f2" stroke={INK} strokeWidth="2" />
      </g>
    </svg>
  );
}

// Executive summary banner: a street on a clear day, the file approved. The bottom edge
// is kept when the frame is shorter than the drawing (print).
export function SummaryBanner({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 768 220" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true" fill="none">
      <rect width="768" height="220" fill="#e7f1fb" />
      <circle cx="650" cy="84" r="30" fill={YELLOW} />
      <path d="M96 88h62a13 13 0 0 0 0-26 21 21 0 0 0-39-6 16 16 0 0 0-23 32Z" fill={PAPER} />
      <path d="M520 62h40a9 9 0 0 0 0-18 15 15 0 0 0-28-3 11 11 0 0 0-12 21Z" fill={PAPER} />
      <path d="M0 176 C 120 128, 230 158, 330 150 S 560 118, 768 160 V220 H0Z" fill="#cfe8d9" />
      <path d="M0 200 C 150 176, 300 204, 450 190 S 660 180, 768 192 V220 H0Z" fill={GREEN} />

      {/* neighbours */}
      <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
        <path d="M176 156 L206 130 L236 156 V194 H176Z" fill={PURPLE} />
        <rect x="199" y="170" width="14" height="24" rx="2" fill={PAPER} />
        <path d="M492 144 L526 116 L560 144 V190 H492Z" fill={BLUE} />
        <rect x="506" y="152" width="14" height="14" rx="2" fill={PAPER} />
        <rect x="532" y="152" width="14" height="14" rx="2" fill={PAPER} />
      </g>

      {/* the property */}
      <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
        <path d="M312 130 L384 72 L456 130 V198 H312Z" fill={PAPER} />
        <rect x="370" y="152" width="30" height="46" rx="3" fill={ORANGE} />
        <rect x="328" y="142" width="24" height="24" rx="3" fill="#bfe0f2" />
        <rect x="418" y="142" width="24" height="24" rx="3" fill="#bfe0f2" />
      </g>
      <path d="M300 138 L384 70 L468 138" stroke={RED} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />

      {/* trees */}
      <g stroke={INK} strokeWidth="2.5" strokeLinecap="round">
        <path d="M268 196v-30M130 198v-24M600 190v-32M640 192v-20" />
        <circle cx="268" cy="152" r="18" fill={GREEN} />
        <circle cx="130" cy="164" r="14" fill={ORANGE} />
        <circle cx="600" cy="142" r="20" fill={GREEN} />
        <circle cx="640" cy="164" r="12" fill={YELLOW} />
      </g>

      {/* approved */}
      <circle cx="456" cy="86" r="17" fill={GREEN} stroke={INK} strokeWidth="2.5" />
      <path d="M448 86l6 6 11-12" stroke={PAPER} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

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
