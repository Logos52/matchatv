import Link from "next/link";

// A rounded square with a play triangle, in the text colour so it follows the theme.
const PLAY = "M12 9l12 7-12 7z";

export function LogoMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" width={size} height={size} className={className} focusable="false">
      <rect width="32" height="32" rx="8" fill="currentColor" />
      <path fill="var(--background)" d={PLAY} />
    </svg>
  );
}

/** `collapse` hides the text under 400px (top bar on narrow phones); the drawer keeps it. */
export function Wordmark({
  onNavigate,
  className = "",
  collapse = false,
}: {
  onNavigate?: () => void;
  className?: string;
  collapse?: boolean;
}) {
  return (
    <Link
      href="/"
      onClick={onNavigate}
      aria-label="Matcha TV, home"
      className={`press flex h-10 shrink-0 items-center gap-1.5 rounded-lg pr-2 ${className}`}
    >
      <LogoMark size={24} className="shrink-0" />
      <span aria-hidden className={`text-[19px] leading-none tracking-[-0.015em] ${collapse ? "hidden min-[400px]:inline" : ""}`}>
        <span className="font-semibold">Matcha TV</span>
      </span>
    </Link>
  );
}
