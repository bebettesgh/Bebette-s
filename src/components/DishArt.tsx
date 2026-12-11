import type { DishArtKind } from "@/lib/marketplace";

export function DishArt({
  kind,
  hue = 30,
  variant = 0,
  alt = "",
  imageUrl,
}: {
  kind: DishArtKind;
  hue?: number;
  variant?: number;
  alt?: string;
  imageUrl?: string | null;
}) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        loading="lazy"
        style={{
          width: "100%",
          aspectRatio: "4/3",
          objectFit: "cover",
          display: "block",
        }}
      />
    );
  }

  const bg = `hsl(${hue} 38% ${91 - variant * 4}%)`;
  const a = `hsl(${hue} 65% 48%)`;
  const b = `hsl(${(hue + 28) % 360} 68% 42%)`;
  const c = `#39291F`;

  return (
    <svg
      className="pic"
      viewBox="0 0 200 150"
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    >
      <defs>
        <radialGradient id={`g-${kind}-${hue}-${variant}`} cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor={`hsl(${hue} 42% 96%)`} />
          <stop offset="100%" stopColor={bg} />
        </radialGradient>
      </defs>
      <rect width="200" height="150" fill={`url(#g-${kind}-${hue}-${variant})`} />
      <g transform="translate(100 78)">
        {kind === "plate" && (
          <>
            <ellipse cy="40" rx="78" ry="13" fill="#0005" />
            <ellipse rx="74" ry="44" fill="#fff" />
            <ellipse rx="56" ry="32" fill="none" stroke="#e5dcd2" strokeWidth="2" />
            <ellipse cx="-14" cy="-2" rx="30" ry="18" fill={a} />
            <circle cx="24" cy="-6" r="15" fill={b} />
            <ellipse cx="16" cy="14" rx="14" ry="7" fill={c} />
            <circle cx="-30" cy="14" r="7" fill="#5aa469" />
          </>
        )}
        {kind === "bowl" && (
          <>
            <ellipse cy="42" rx="68" ry="10" fill="#0005" />
            <path d="M-60 -6A60 46 0 0 0 60 -6Z" fill="#fff" />
            <ellipse cy="-6" rx="60" ry="14" fill={a} />
            <circle cx="-18" cy="-12" r="10" fill={b} />
            <circle cx="18" cy="-10" r="8" fill="#5aa469" />
            <ellipse cx="0" cy="-16" rx="13" ry="5" fill={c} />
          </>
        )}
        {kind === "salad" && (
          <>
            <ellipse cy="42" rx="68" ry="10" fill="#0005" />
            <path d="M-60 -6A60 46 0 0 0 60 -6Z" fill="#fff" />
            <ellipse cy="-8" rx="58" ry="15" fill="#4f8f47" />
            <ellipse cx="-22" cy="-16" rx="17" ry="8" fill="#6ab55b" transform="rotate(-18)" />
            <ellipse cx="20" cy="-18" rx="16" ry="7" fill="#5aa469" transform="rotate(14)" />
            <circle cx="0" cy="-14" r="8" fill={a} />
            <circle cx="-34" cy="-6" r="6" fill={c} />
          </>
        )}
        {kind === "sandwich" && (
          <>
            <ellipse cy="42" rx="68" ry="10" fill="#0005" />
            <path d="M-60 32L0 -42 60 32Z" fill="#e9c88f" />
            <path d="M-54 24L0 -32 54 24Z" fill={a} />
            <path d="M-48 16L0 -26 48 16Z" fill="#5aa469" />
            <path d="M-42 8L0 -20 42 8Z" fill="#f7ebd2" />
          </>
        )}
        {kind === "pot" && (
          <>
            <ellipse cy="46" rx="66" ry="10" fill="#0005" />
            <rect x="-54" y="-20" width="108" height="60" rx="14" fill={c} />
            <ellipse cy="-20" rx="54" ry="12" fill={a} />
            <rect x="-70" y="-10" width="16" height="8" rx="4" fill="#d4cabf" />
            <rect x="54" y="-10" width="16" height="8" rx="4" fill="#d4cabf" />
            <circle cx="-14" cy="-22" r="6" fill={b} />
            <circle cx="16" cy="-20" r="5" fill="#fff" />
          </>
        )}
        {kind === "cake" && (
          <>
            <ellipse cy="44" rx="64" ry="10" fill="#0005" />
            <rect x="-48" y="-6" width="96" height="44" rx="6" fill={a} />
            <rect x="-48" y="13" width="96" height="6" fill="#fffb" />
            <path d="M-48 -6h96v8c-10 8-15 0-24 6s-15-6-24 2-15-4-24 4-14-6-24-2z" fill="#fff" />
            <rect x="-3" y="-28" width="6" height="22" fill={c} />
            <ellipse cy="-34" rx="4" ry="7" fill="#fff" />
          </>
        )}
        {kind === "bread" && (
          <>
            <ellipse cy="42" rx="68" ry="10" fill="#0005" />
            <path d="M-60 32c-6-50 20-62 60-62s66 12 60 62z" fill="#d49b56" />
            <path d="M-22 -16l10 18M4 -20l10 18M30 -16l10 18" stroke="#fff8" strokeWidth="5" strokeLinecap="round" />
          </>
        )}
        {kind === "snack" && (
          <>
            <ellipse cy="46" rx="76" ry="10" fill="#0005" />
            <rect x="-74" y="-32" width="148" height="72" rx="14" fill="#fff" />
            <rect x="-56" y="-20" width="32" height="16" rx="8" fill={c} transform="rotate(-18 -40 -12)" />
            <rect x="-14" y="-22" width="32" height="16" rx="8" fill={a} transform="rotate(10 2 -14)" />
            <rect x="26" y="-18" width="32" height="16" rx="8" fill={b} transform="rotate(-12 42 -10)" />
            <rect x="-48" y="8" width="32" height="16" rx="8" fill={b} transform="rotate(14 -32 16)" />
            <rect x="-4" y="8" width="32" height="16" rx="8" fill={c} transform="rotate(-8 12 16)" />
            <rect x="34" y="10" width="28" height="15" rx="7" fill={a} transform="rotate(20 48 17)" />
          </>
        )}
        {kind === "drink" && (
          <>
            <ellipse cy="52" rx="34" ry="7" fill="#0005" />
            <path d="M-26 -48h52l-6 98h-40z" fill="#fffc" />
            <path d="M-23 -16h46l-5 64h-36z" fill={a} />
            <circle cx="18" cy="-44" r="11" fill={c} />
            <rect x="6" y="-78" width="5" height="60" rx="2" fill="#fff" transform="rotate(14)" />
          </>
        )}
        {kind === "jar" && (
          <>
            <ellipse cy="52" rx="40" ry="8" fill="#0005" />
            <rect x="-32" y="-34" width="64" height="84" rx="12" fill={a} />
            <rect x="-36" y="-48" width="72" height="16" rx="5" fill={c} />
            <rect x="-26" y="-4" width="52" height="30" rx="4" fill="#fff" />
            <rect x="-18" y="4" width="36" height="5" fill={c} />
            <rect x="-14" y="14" width="28" height="4" fill="#0004" />
          </>
        )}
        {kind === "tag" && (
          <>
            <circle r="52" fill={c} />
            <circle r="40" fill="none" stroke="#fff" strokeWidth="3.5" strokeDasharray="7 5" />
            <text y="14" textAnchor="middle" fontFamily="Rubik, sans-serif" fontWeight="800" fontSize="40" fill="#141414">
              %
            </text>
          </>
        )}
        {kind === "atlas" && (
          <>
            <circle r="52" fill="#214d6e" />
            <path d="M-30 -28c18 10 10 28 28 28s10 28-8 38M20 -44c-10 18 18 18 28 36" stroke={c} strokeWidth="13" fill="none" strokeLinecap="round" />
            <ellipse rx="52" ry="18" fill="none" stroke="#fff7" strokeWidth="2" />
            <ellipse rx="18" ry="52" fill="none" stroke="#fff7" strokeWidth="2" />
          </>
        )}
        {kind === "catering" && (
          <>
            <ellipse cy="44" rx="78" ry="11" fill="#0005" />
            <path d="M-64 16A64 56 0 0 1 64 16Z" fill="#fff" />
            <rect x="-70" y="16" width="140" height="10" rx="5" fill={c} />
            <circle cy="-40" r="8" fill={c} />
          </>
        )}
      </g>
    </svg>
  );
}

export function HeroEditorialArt() {
  return (
    <svg
      viewBox="0 0 460 360"
      role="img"
      aria-label="Editorial food collage of Bebette's dishes, pastries, drinks, and Taste Atlas dining"
      style={{ width: "100%", height: "auto", display: "block" }}
    >
      <rect width="460" height="360" rx="22" fill="#29231F" stroke="#F4D6AD" strokeWidth="2" />
      <circle cx="230" cy="180" r="136" fill="#39291F" stroke="#F4D6AD" strokeOpacity="0.35" strokeWidth="2" />
      <circle cx="230" cy="180" r="108" fill="#FFFFFF" />
      <circle cx="230" cy="180" r="88" fill="none" stroke="#E5D9CA" strokeWidth="3" />
      <ellipse cx="212" cy="176" rx="44" ry="30" fill="#c94b2d" />
      <circle cx="264" cy="164" r="24" fill="#d48c46" />
      <ellipse cx="250" cy="208" rx="26" ry="14" fill="#e6a635" />
      <circle cx="182" cy="206" r="13" fill="#4f8f47" />
      <circle cx="192" cy="148" r="10" fill="#F3EDE4" />
      <g transform="translate(34 38)">
        <rect width="106" height="72" rx="14" fill="#39291F" stroke="#F4D6AD" strokeWidth="1.5" />
        <circle cx="30" cy="36" r="16" fill="#F4D6AD" />
        <rect x="54" y="24" width="38" height="7" rx="3.5" fill="#F3EDE4" />
        <rect x="54" y="38" width="26" height="6" rx="3" fill="#E5D9CA" />
      </g>
      <g transform="translate(320 248)">
        <rect width="112" height="72" rx="14" fill="#39291F" stroke="#F4D6AD" strokeWidth="1.5" />
        <circle cx="30" cy="36" r="16" fill="#F3EDE4" />
        <circle cx="30" cy="36" r="8" fill="#39291F" />
        <rect x="54" y="24" width="44" height="7" rx="3.5" fill="#F3EDE4" />
        <rect x="54" y="38" width="32" height="6" rx="3" fill="#F4D6AD" />
      </g>
    </svg>
  );
}
