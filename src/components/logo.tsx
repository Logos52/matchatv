import Link from "next/link";

// The mark is a circle in the brand green. It holds the place of an icon that is still to come.

export function LogoMark({ size = 13, className = "" }: { size?: number; className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 rounded-full bg-brand ${className}`} style={{ width: size, height: size }} />;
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
      className={`press flex h-10 shrink-0 items-center gap-2 rounded-lg pr-2 ${className}`}
    >
      <LogoMark size={13} />
      <span aria-hidden className={`text-[21px] font-bold leading-7 tracking-[-0.01em] ${collapse ? "hidden min-[400px]:inline" : ""}`}>
        Matcha TV
      </span>
    </Link>
  );
}
