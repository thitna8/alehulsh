/** Clean custom SVG spot illustrations (Deep Navy + Muted Teal + Warm Off-White) */

export function IllustrationShield({ size = 120 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="52" fill="#EAF2FB" />
      <circle cx="60" cy="60" r="39" fill="#E6F4F1" />
      <path
        d="M60 22L28 35v22c0 19.6 13.4 33.4 32 41 18.6-7.6 32-21.4 32-41V35L60 22Z"
        fill="#102A43"
      />
      <path
        d="M60 32L37 41.5v15c0 14 9.5 24 23 29.8 13.5-5.8 23-15.8 23-29.8v-15L60 32Z"
        fill="#17365D"
      />
      <circle cx="60" cy="57" r="13" fill="#1E7F74" />
      <path d="M54 57l4 4 8-8" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IllustrationTrustedCircle({ size = 120 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="52" fill="#EAF2FB" />
      <circle cx="60" cy="60" r="36" stroke="#2A9D8F" strokeWidth="2" strokeDasharray="5 5" />
      <circle cx="60" cy="36" r="11" fill="#102A43" />
      <path d="M44 64c0-8.8 7.2-14 16-14s16 5.2 16 14" fill="#17365D" />
      <circle cx="32" cy="72" r="9" fill="#1E7F74" />
      <circle cx="88" cy="72" r="9" fill="#1E7F74" />
      <path d="M22 90c0-5.5 4.5-9 10-9s10 3.5 10 9" fill="#2A9D8F" />
      <path d="M78 90c0-5.5 4.5-9 10-9s10 3.5 10 9" fill="#2A9D8F" />
    </svg>
  );
}

export function IllustrationLearnSupport({ size = 120 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="52" fill="#E6F4F1" />
      <rect x="28" y="34" width="64" height="50" rx="8" fill="#102A43" />
      <rect x="34" y="40" width="24" height="38" rx="4" fill="#FFFFFF" />
      <rect x="62" y="40" width="24" height="38" rx="4" fill="#EAF2FB" />
      <path d="M40 50h12M40 58h12M40 66h8" stroke="#1E7F74" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M68 50h12M68 58h12M68 66h8" stroke="#17365D" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="86" cy="34" r="12" fill="#239B68" />
      <path d="M81 34l3.5 3.5 6.5-6.5" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
