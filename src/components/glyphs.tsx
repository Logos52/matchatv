// The signs on the player's controls. Drawn for Matcha TV on a 24 by 24 grid, in lines 2 wide. What is filled has the class f.

const speaker = "M11.4 2.3 4.6 6.5a6.5 6.5 0 0 0 0 11l6.8 4.2c.9.5 1.9-.1 1.9-1.1V3.4c0-1-1-1.6-1.9-1.1z";
const screen = (
  <>
    <rect x="2" y="4" width="20" height="16" rx="1.4" />
    <path d="M3 16h18" />
  </>
);

const GLYPHS = {
  play: <path className="f" d="M5.2 4.6c0-1.3 1.4-2.1 2.5-1.5l13.2 7.5c1.1.6 1.1 2.2 0 2.8L7.7 20.9c-1.1.6-2.5-.2-2.5-1.5z" />,
  pause: (
    <>
      <rect className="f" x="5" y="3" width="5" height="18" rx="1.5" />
      <rect className="f" x="14" y="3" width="5" height="18" rx="1.5" />
    </>
  ),
  again: <path d="M5.1 8.2A8 8 0 1 1 4 12.6M4.6 3.6v5h5" />,
  next: (
    <>
      <path className="f" d="M3 5.4C3 4.2 4.3 3.5 5.3 4.1l10.9 6.6c1 .6 1 2 0 2.6L5.3 19.9C4.3 20.5 3 19.8 3 18.6z" />
      <path d="M19.8 5v14" />
    </>
  ),
  before: (
    <>
      <path className="f" d="M21 5.4c0-1.2-1.3-1.9-2.3-1.3L7.8 10.7c-1 .6-1 2 0 2.6l10.9 6.6c1 .6 2.3-.1 2.3-1.3z" />
      <path d="M4.2 5v14" />
    </>
  ),
  faster: <path className="f" d="M2.5 6.6c0-1 1.1-1.6 1.9-1l7.1 5.2c.7.5.7 1.6 0 2.1l-7.1 5.3c-.8.6-1.9 0-1.9-1zM12.5 6.6c0-1 1.1-1.6 1.9-1l7.1 5.2c.7.5.7 1.6 0 2.1l-7.1 5.3c-.8.6-1.9 0-1.9-1z" />,
  slower: <path className="f" d="M21.5 6.6c0-1-1.1-1.6-1.9-1l-7.1 5.2c-.7.5-.7 1.6 0 2.1l7.1 5.3c.8.6 1.9 0 1.9-1zM11.5 6.6c0-1-1.1-1.6-1.9-1l-7.1 5.2c-.7.5-.7 1.6 0 2.1l7.1 5.3c.8.6 1.9 0 1.9-1z" />,
  loud: (
    <>
      <path className="f" d={speaker} />
      <path d="M16.6 7.9a5.6 5.6 0 0 1 0 8.2M19.6 4.9a10 10 0 0 1 0 14.2" />
    </>
  ),
  soft: (
    <>
      <path className="f" d={speaker} />
      <path d="M16.6 7.9a5.6 5.6 0 0 1 0 8.2" />
    </>
  ),
  mute: <path d="M5.2 7.4 12.3 3v18l-7.1-4.4a5.5 5.5 0 0 1 0-9.2zM16.6 9.2l5.6 5.6M22.2 9.2l-5.6 5.6" />,
  captions: <path className="f" fillRule="evenodd" d="M3 3h18a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm7.85 6.52a3.7 3.7 0 1 0 0 4.96 1 1 0 0 0-1.49-1.34 1.7 1.7 0 1 1 0-2.28 1 1 0 0 0 1.49-1.34zm8 0a3.7 3.7 0 1 0 0 4.96 1 1 0 0 0-1.49-1.34 1.7 1.7 0 1 1 0-2.28 1 1 0 0 0 1.49-1.34z" />,
  "captions-off": (
    <>
      <rect x="2" y="4" width="20" height="16" rx="1.4" />
      <path d="M10.1 10.2a2.7 2.7 0 1 0 0 3.6M18.1 10.2a2.7 2.7 0 1 0 0 3.6" />
    </>
  ),
  settings: (
    <>
      <path d="M10 2.3a2.6 2.6 0 0 1 4 0 5.2 5.2 0 0 0 5.4 3.1 2.6 2.6 0 0 1 2 3.5 5.2 5.2 0 0 0 0 6.2 2.6 2.6 0 0 1-2 3.5 5.2 5.2 0 0 0-5.4 3.1 2.6 2.6 0 0 1-4 0 5.2 5.2 0 0 0-5.4-3.1 2.6 2.6 0 0 1-2-3.5 5.2 5.2 0 0 0 0-6.2 2.6 2.6 0 0 1 2-3.5A5.2 5.2 0 0 0 10 2.3z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  theater: (
    <>
      {screen}
      <path d="M8.9 7.5 6.4 10l2.5 2.5M15.1 7.5l2.5 2.5-2.5 2.5" />
    </>
  ),
  "theater-off": (
    <>
      {screen}
      <path d="M6.9 7.5 9.4 10l-2.5 2.5M17.1 7.5 14.6 10l2.5 2.5" />
    </>
  ),
  full: <path d="M4 10V4h6M4.4 4.4l6 6M20 14v6h-6M19.6 19.6l-6-6" />,
  "full-off": <path d="M10.5 4.5v6h-6M10.1 10.1l-6-6M13.5 19.5v-6h6M13.9 13.9l6 6" />,
  sleep: <path d="M20.5 14.6A8.9 8.9 0 1 1 9.4 3.5a7.1 7.1 0 0 0 11.1 11.1z" />,
  speed: <path d="M5.3 18.8a9.3 9.3 0 1 1 13.4 0M12 13l3.8-4.6" />,
  quality: (
    <>
      <path d="M3 7h9.5M18.5 7H21M3 17h2.5M11.5 17H21" />
      <circle cx="15.5" cy="7" r="2.6" />
      <circle cx="8.5" cy="17" r="2.6" />
    </>
  ),
  loop: <path d="m16.5 2.5 3.5 3.5-3.5 3.5M19.5 6H7a4 4 0 0 0-4 4v1.5M7.5 21.5 4 18l3.5-3.5M4.5 18H17a4 4 0 0 0 4-4v-1.5" />,
  mini: (
    <>
      <path d="M21.5 9.5v-4a1.5 1.5 0 0 0-1.5-1.5H4a1.5 1.5 0 0 0-1.5 1.5v11A1.5 1.5 0 0 0 4 18h4.5" />
      <rect className="f" x="11.5" y="12.5" width="11" height="8" rx="1.5" />
    </>
  ),
  link: <path d="M10 7.5H7a4.5 4.5 0 0 0 0 9h3M14 7.5h3a4.5 4.5 0 0 1 0 9h-3M8.5 12h7" />,
  code: <path d="m8 6.5-5.5 5.5L8 17.5M16 6.5l5.5 5.5-5.5 5.5" />,
  left: <path d="m14.5 5.5-6.5 6.5 6.5 6.5" />,
  right: <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
} satisfies Record<string, React.ReactNode>;

export type GlyphName = keyof typeof GLYPHS;

export const Glyph = ({ name }: { name: GlyphName }) => (
  <svg className="glyph" viewBox="0 0 24 24" aria-hidden>
    {GLYPHS[name]}
  </svg>
);
