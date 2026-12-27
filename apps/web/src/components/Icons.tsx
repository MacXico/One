import type { SVGProps } from 'react';

export function CoinHexIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M12 2.2 20.5 7v10L12 21.8 3.5 17V7L12 2.2Z"
        fill="#e0a943"
        stroke="#0a151c"
        strokeWidth="1.6"
      />
      <path
        d="M12 5.2 17.8 8.6v6.8L12 18.8 6.2 15.4V8.6L12 5.2Z"
        fill="#f2c96b"
        fillOpacity="0.45"
        stroke="#b88224"
        strokeWidth="1"
      />
      <circle cx="12" cy="12" r="2.6" fill="#0a151c" fillOpacity="0.72" />
    </svg>
  );
}

export function WillowTokenIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path
        d="M6.4 17.6 15 9l1.8 1.8-8.6 8.6-1.8-1.8Z"
        fill="#e0a943"
        stroke="#0a151c"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M15.8 8.2 19 5" stroke="#f4f7f5" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M17.6 17.6 9 9 7.2 10.8l8.6 8.6 1.8-1.8Z"
        fill="#f2c96b"
        stroke="#0a151c"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M8.2 8.2 5 5" stroke="#f4f7f5" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function PitchCraftMonogram(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="28" height="28" rx="7" fill="#1a303f" stroke="#e0a943" strokeWidth="1.5" />
      <rect x="11" y="9" width="2" height="15" rx="1" fill="#f4f7f5" />
      <rect x="15" y="9" width="2" height="15" rx="1" fill="#f4f7f5" />
      <rect x="19" y="9" width="2" height="15" rx="1" fill="#f4f7f5" />
      <rect x="10.5" y="7.5" width="5" height="1.6" rx="0.8" fill="#e0a943" />
      <rect x="16.5" y="7.5" width="5" height="1.6" rx="0.8" fill="#e0a943" />
      <circle cx="21.5" cy="18.5" r="4.5" fill="#c93832" stroke="#f4f7f5" strokeWidth="1.1" />
    </svg>
  );
}

export function CricketBallShineDot({ shine }: { shine: number }) {
  if (shine < 35) {
    // Dual-tone reverse swing ready indicator ringed in Hawk-Eye cyan
    return (
      <span
        className="inline-block h-3 w-3 rounded-full border-[1.5px] border-hawkeye-cyan relative overflow-hidden shrink-0"
        title={`Ball Shine ${Math.round(shine)}% • Reverse Swing Ready`}
      >
        <span className="absolute inset-y-0 left-0 w-1/2 bg-seam-red-bright" />
        <span className="absolute inset-y-0 right-0 w-1/2 bg-[#9b6c50]" />
      </span>
    );
  }
  if (shine < 65) {
    return (
      <span
        className="inline-block h-3 w-3 rounded-full border border-broadcast-950 bg-[#b86b42] shrink-0"
        title={`Ball Shine ${Math.round(shine)}% • Cutter Grip`}
      />
    );
  }
  return (
    <span
      className="inline-block h-3 w-3 rounded-full border border-broadcast-950 bg-seam-red-bright relative shrink-0"
      title={`Ball Shine ${Math.round(shine)}% • Conventional Swing`}
    >
      <span className="absolute top-[2px] left-[2px] h-[3px] w-[3px] rounded-full bg-chalk" />
    </span>
  );
}

export function StadiumSilhouetteBanner({
  stadiumId,
  className = '',
}: {
  stadiumId: string;
  className?: string;
}) {
  const skyMap: Record<string, [string, string, string, string]> = {
    MUMBAI_BOWL: ['#0d263d', '#245276', '#163354', '#38bdf8'],
    MELBOURNE_COLOSSEUM: ['#0f2433', '#2d536c', '#1a2832', '#e0a943'],
    LONDON_PAVILION: ['#204f7a', '#86b2d0', '#3c5e4b', '#ebe7dc'],
    CHENNAI_FORTRESS: ['#2b3949', '#cc8e4c', '#1f2e3a', '#f5b942'],
    HIMALAYAN_ARENA: ['#16304c', '#9c7166', '#2c3e4c', '#e8f1f5'],
    WORLD_XI_DOME: ['#060d16', '#1b3144', '#111e28', '#e0a943'],
  };
  const [skyTop, skyBot, stand, accent] = skyMap[stadiumId] ?? skyMap.MUMBAI_BOWL!;
  const gradId = `sky-${stadiumId}`;

  return (
    <svg
      viewBox="0 0 360 140"
      className={`w-full h-full object-cover ${className}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="100%" stopColor={skyBot} />
        </linearGradient>
      </defs>
      <rect width="360" height="140" fill={`url(#${gradId})`} />

      {/* Distant sky landmark per stadium */}
      {stadiumId === 'HIMALAYAN_ARENA' && (
        <g>
          <polygon points="0,84 52,34 104,76 154,28 214,72 268,24 322,68 360,42 360,96 0,96" fill="#2e4152" />
          <polygon points="52,34 74,52 58,54 44,48" fill="#e8f1f5" />
          <polygon points="154,28 178,48 160,52 142,46" fill="#f2a882" />
          <polygon points="268,24 294,48 272,52 252,46" fill="#e8f1f5" />
          <path d="M0 84 Q180 76 360 84 L360 100 L0 100 Z" fill="#143326" />
        </g>
      )}

      {stadiumId === 'MELBOURNE_COLOSSEUM' && (
        <g stroke="#4a5c68" strokeWidth="2.5">
          <line x1="48" y1="88" x2="38" y2="24" />
          <rect x="29" y="18" width="18" height="8" rx="1" fill="#f5b942" stroke="none" opacity="0.85" />
          <line x1="128" y1="82" x2="122" y2="26" />
          <rect x="114" y="20" width="16" height="7" rx="1" fill="#f2f6ff" stroke="none" opacity="0.85" />
          <line x1="232" y1="82" x2="238" y2="26" />
          <rect x="230" y="20" width="16" height="7" rx="1" fill="#f2f6ff" stroke="none" opacity="0.85" />
          <line x1="312" y1="88" x2="322" y2="24" />
          <rect x="313" y="18" width="18" height="8" rx="1" fill="#f5b942" stroke="none" opacity="0.85" />
        </g>
      )}

      {stadiumId === 'LONDON_PAVILION' && (
        <g>
          {/* Classic Victorian pavilion */}
          <rect x="108" y="48" width="144" height="44" fill="#ebe7dc" />
          <polygon points="102,48 180,30 258,48" fill="#3c5e4b" />
          <rect x="120" y="60" width="16" height="22" rx="8" fill="#7d2927" />
          <rect x="148" y="60" width="16" height="22" rx="8" fill="#7d2927" />
          <rect x="176" y="60" width="16" height="22" rx="8" fill="#7d2927" />
          <rect x="204" y="60" width="16" height="22" rx="8" fill="#7d2927" />
          <rect x="232" y="60" width="12" height="22" rx="6" fill="#7d2927" />
          {/* Media Pod */}
          <rect x="284" y="54" width="52" height="18" rx="9" fill="#f1f5f4" />
          <rect x="292" y="59" width="36" height="7" rx="3" fill="#1c3342" />
          <line x1="296" y1="72" x2="290" y2="92" stroke="#3d4e59" strokeWidth="3" />
          <line x1="324" y1="72" x2="330" y2="92" stroke="#3d4e59" strokeWidth="3" />
        </g>
      )}

      {stadiumId === 'CHENNAI_FORTRESS' && (
        <g>
          <polygon points="12,86 58,44 114,52 124,86" fill="#d8d2c3" />
          <polygon points="130,84 180,40 230,50 238,84" fill="#d8d2c3" />
          <polygon points="246,86 300,44 348,54 354,86" fill="#d8d2c3" />
          <rect x="0" y="82" width="360" height="8" fill="#f5b942" opacity="0.65" />
        </g>
      )}

      {stadiumId === 'MUMBAI_BOWL' && (
        <g opacity="0.55">
          <rect x="28" y="44" width="16" height="44" fill="#0d1d2d" />
          <rect x="50" y="34" width="18" height="54" fill="#0d1d2d" />
          <rect x="294" y="40" width="22" height="48" fill="#0d1d2d" />
          <rect x="322" y="50" width="14" height="38" fill="#0d1d2d" />
          <path d="M0 78 Q180 56 360 78 L360 92 L0 92 Z" fill={stand} />
        </g>
      )}

      {stadiumId === 'WORLD_XI_DOME' && (
        <g>
          <ellipse cx="180" cy="64" rx="166" ry="28" fill="none" stroke="#e0a943" strokeWidth="3" opacity="0.9" />
          <ellipse cx="180" cy="68" rx="154" ry="22" fill="none" stroke="#f4f7f5" strokeWidth="1.5" opacity="0.55" />
          <path d="M12 84 Q180 50 348 84 L348 96 L12 96 Z" fill="#111e28" />
        </g>
      )}

      {/* Floodlight subtle glow beams */}
      <polygon points="40,22 160,118 90,118" fill={accent} opacity="0.06" />
      <polygon points="320,22 270,118 200,118" fill={accent} opacity="0.06" />

      {/* Bowl fascia & LED ribbon */}
      <path d="M0 88 Q180 76 360 88 L360 100 L0 100 Z" fill={stand} />
      <path d="M0 95 Q180 86 360 95" fill="none" stroke={accent} strokeWidth="2.5" opacity="0.85" />

      {/* Mowed outfield turf + pitch strip */}
      <rect y="98" width="360" height="42" fill="#1c6a3e" />
      <polygon points="0,140 60,98 110,98 60,140" fill="#258a51" opacity="0.6" />
      <polygon points="120,140 155,98 205,98 240,140" fill="#258a51" opacity="0.6" />
      <polygon points="250,140 250,98 300,98 360,140" fill="#258a51" opacity="0.6" />
      <polygon points="168,140 176,102 184,102 192,140" fill="#c59b70" />
      <line x1="0" y1="104" x2="360" y2="104" stroke="#f4f7f5" strokeWidth="1" opacity="0.45" />
    </svg>
  );
}
