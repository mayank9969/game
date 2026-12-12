export function Brand(){
  return <svg className="brand" viewBox="0 0 271 114" role="img" aria-label="Wildbond Island">
    <defs>
      <linearGradient id="coconut" x2="0" y2="1">
        <stop offset="0%" stopColor="#fffef0"/><stop offset="61%" stopColor="#fffbe7"/><stop offset="100%" stopColor="#ffe6a9"/>
      </linearGradient>
      <linearGradient id="banana" x2="0" y2="1"><stop stopColor="#fff473"/><stop offset="1" stopColor="#ffb42f"/></linearGradient>
    </defs>
    <g transform="rotate(-4 135 46)" strokeLinejoin="round" strokeLinecap="round" stroke="#124b39">
      <g className="logo-main" strokeWidth="11" fill="#093e35">
        <text x="10" y="75" textLength="248" lengthAdjust="spacingAndGlyphs">Wildbond</text>
        <text x="10" y="70" textLength="248" lengthAdjust="spacingAndGlyphs" strokeWidth="10" paintOrder="stroke" fill="url(#coconut)">Wildbond</text>
      </g>
      <path strokeWidth="4.8" fill="#93df3e" d="M62 36C63 15 76 9 88 10C87 24 79 37 62 36Z"/>
      <path fill="#2dab48" stroke="none" d="M65 33L83 15C80 26 75 31 65 33Z"/>
      <path fill="#bcea3b" strokeWidth="4.6" d="M61 36C50 36 43 30 41 19C53 18 61 23 61 36Z"/>
      <g className="logo-sub" strokeWidth="8.6" fill="#104937"><text x="136" y="100" textAnchor="middle">ISLAND</text><text x="136" y="97" textAnchor="middle" paintOrder="stroke" fill="url(#banana)">ISLAND</text></g>
      <path d="M44 80l23 3-2 6zM224 81l-22 2 1 7z" strokeWidth="3" fill="#ffd453"/>
    </g>
  </svg>
}

export function CapsuleIcon(){
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <path d="M12 2c-3 2-9 7-9 12a9 8 0 0 0 18 0c0-5-6-10-9-12Z"/>
    <path d="M12 3v8M3 13h6m6 0h6"/><circle cx="12" cy="13" r="2.6"/>
  </svg>
}