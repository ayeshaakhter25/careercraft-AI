import React from 'react';

/** Decorative laptop illustration for the sign-in screen (navy and gold theme). */
export default function AuthIllustration() {
  return (
    <svg className="auth-illustration" viewBox="0 0 440 340" role="img" aria-label="A laptop showing a CV match score of 85 percent">
      {/* soft ground shadow */}
      <ellipse cx="220" cy="296" rx="170" ry="14" fill="#0d1f3c" opacity=".25" />

      {/* laptop screen */}
      <rect x="96" y="62" width="248" height="160" rx="12" fill="#0d1f3c" stroke="#C9A84C" strokeWidth="2" />
      <rect x="108" y="74" width="224" height="136" rx="6" fill="#fff" />

      {/* CV document on screen */}
      <rect x="120" y="88" width="104" height="108" rx="5" fill="#f5f8fd" stroke="#dde3ef" />
      <circle cx="140" cy="108" r="9" fill="#1a3a6b" />
      <rect x="156" y="102" width="52" height="5" rx="2.5" fill="#1a3a6b" />
      <rect x="156" y="112" width="34" height="4" rx="2" fill="#94a3b8" />
      <rect x="130" y="130" width="84" height="4" rx="2" fill="#cbd5e1" />
      <rect x="130" y="141" width="76" height="4" rx="2" fill="#cbd5e1" />
      <rect x="130" y="152" width="84" height="4" rx="2" fill="#cbd5e1" />
      <rect x="130" y="168" width="40" height="8" rx="4" fill="#C9A84C" />
      <rect x="176" y="168" width="30" height="8" rx="4" fill="#1a3a6b" opacity=".85" />

      {/* match gauge on screen */}
      <circle cx="282" cy="128" r="30" fill="none" stroke="#e2e8f0" strokeWidth="9" />
      <circle cx="282" cy="128" r="30" fill="none" stroke="#C9A84C" strokeWidth="9" strokeLinecap="round" strokeDasharray="160 189" transform="rotate(-90 282 128)" />
      <text x="282" y="133" textAnchor="middle" fontSize="15" fontWeight="800" fill="#0d1f3c" fontFamily="Inter, system-ui, sans-serif">85%</text>
      <rect x="252" y="170" width="60" height="5" rx="2.5" fill="#94a3b8" />
      <rect x="260" y="180" width="44" height="4" rx="2" fill="#cbd5e1" />

      {/* laptop base */}
      <path d="M70 222 H370 L356 246 Q354 250 348 250 H92 Q86 250 84 246 Z" fill="#e8eef8" />
      <rect x="190" y="222" width="60" height="6" rx="3" fill="#c7d4ea" />

      {/* floating chips */}
      <g>
        <rect x="26" y="44" width="124" height="38" rx="19" fill="#fff" />
        <circle cx="48" cy="63" r="10" fill="#15803d" />
        <path d="M43.5 63.2l3.2 3.2 5.2-5.6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="65" y="67" fontSize="12" fontWeight="700" fill="#0d1f3c" fontFamily="Inter, system-ui, sans-serif">CV matched</text>
      </g>
      <g>
        <rect x="292" y="248" width="132" height="38" rx="19" fill="#fff" />
        <circle cx="314" cy="267" r="10" fill="#C9A84C" />
        <path d="M309.5 267.2l3.2 3.2 5.2-5.6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="331" y="271" fontSize="12" fontWeight="700" fill="#0d1f3c" fontFamily="Inter, system-ui, sans-serif">Letter ready</text>
      </g>

      {/* mug */}
      <rect x="38" y="228" width="30" height="24" rx="5" fill="#fff" />
      <path d="M68 234 q10 0 10 9 t-10 9" fill="none" stroke="#fff" strokeWidth="4" />
      <rect x="42" y="232" width="22" height="6" rx="3" fill="#C9A84C" />

      {/* plant */}
      <path d="M392 232 q-26-22-14-58 q18 14 14 58z" fill="#2e5fa3" />
      <path d="M392 232 q4-34 26-52 q8 28-26 52z" fill="#1e4d8c" />
      <path d="M392 232 q-4-26 6-44 q14 22-6 44z" fill="#C9A84C" opacity=".9" />
      <path d="M376 232 h32 l-5 26 q-1 4-5 4 h-12 q-4 0-5-4z" fill="#fff" />
    </svg>
  );
}
