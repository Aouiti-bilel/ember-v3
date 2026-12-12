type DashboardEmptyIllustrationProps = {
  kind: "activity" | "consultation" | "appointments" | "waiting";
};

export function DashboardEmptyIllustration({ kind }: DashboardEmptyIllustrationProps) {
  return (
    <svg className={`dashboard-empty-art dashboard-empty-art-${kind}`} viewBox="0 0 144 104" fill="none" aria-hidden="true" focusable="false">
      <ellipse cx="72" cy="91" rx="49" ry="7" fill="#dfe9dc" fillOpacity=".72" />
      {kind === "activity" && <>
        <rect x="27" y="18" width="90" height="62" rx="12" fill="#f4f7ef" stroke="#dce7da" />
        <path d="M39 65h66" stroke="#d4e0d2" strokeLinecap="round" />
        <path d="M46 61V49m17 12V40m17 21V52m17 9V32" stroke="#9cbea3" strokeWidth="8" strokeLinecap="round" />
        <path d="M45 28h54" stroke="#dce7da" strokeLinecap="round" />
        <path d="M52 22v12m40-12v12" stroke="#83a68d" strokeWidth="2.5" strokeLinecap="round" />
      </>}
      {(kind === "consultation" || kind === "appointments") && <>
        <rect x="37" y="17" width="67" height="66" rx="11" fill="#f9fbf5" stroke="#cdddcf" strokeWidth="1.5" />
        <path d="M38 34h65" stroke="#cdddcf" strokeWidth="1.5" />
        <path d="M54 12v12m33-12v12" stroke="#719477" strokeWidth="3" strokeLinecap="round" />
        <rect x="48" y="44" width="12" height="11" rx="3" fill="#dce9dc" />
        <rect x="66" y="44" width="12" height="11" rx="3" fill="#e9efe3" />
        <rect x="84" y="44" width="9" height="11" rx="3" fill="#dce9dc" />
        <rect x="48" y="61" width="12" height="10" rx="3" fill="#e9efe3" />
        <rect x="66" y="61" width="12" height="10" rx="3" fill="#dce9dc" />
        <path d="M26 78c-1-10 4-17 9-17 5 0 8 6 8 13m76 4c0-8 3-14 8-14 4 0 7 4 8 11" stroke="#92aa8b" strokeWidth="2" strokeLinecap="round" />
        {kind === "consultation" && <>
          <circle cx="97" cy="70" r="16" fill="#edf4e9" stroke="#91ad91" strokeWidth="2" />
          <path d="M97 61v10l6 4" stroke="#5e8069" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>}
      </>}
      {kind === "waiting" && <>
        <path d="M39 64V51c0-5 4-9 9-9h10c5 0 9 4 9 9v13m18 0V51c0-5 4-9 9-9h3c5 0 9 4 9 9v13" stroke="#92aa92" strokeWidth="4" strokeLinecap="round" />
        <path d="M43 65v12m20-12v12m25-12v12m22-12v12" stroke="#78977d" strokeWidth="3" strokeLinecap="round" />
        <circle cx="53" cy="27" r="10" fill="#dce8d8" />
        <circle cx="94" cy="27" r="10" fill="#e6ecdf" />
        <path d="M36 56c1-11 7-17 17-17s16 6 17 17m8 0c1-11 7-17 16-17 10 0 16 6 17 17" fill="#e9f0e5" stroke="#b9ccb7" />
      </>}
    </svg>
  );
}
