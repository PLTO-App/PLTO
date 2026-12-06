// איורים מקוריים (SVG וקטורי) לכל וריאציה, בשפה הגרפית שלה. לא נלקח דבר מאיורי האתר.
// A: קווי מתאר דקים (1.5px), מילוי מינימלי, מנטה/ירוק על נייבי או דיו על בהיר.
// B: צורות שטוחות מלאות בצבעי השלבים, כתום כנקודת מיקוד.
(function () {
'use strict';
const A = {
  hero: (w = 320) => `<svg viewBox="0 0 320 190" width="${w}" height="${Math.round(w * 190 / 320)}" fill="none" role="img" aria-label="איור: מסלול ליד לעסקה סגורה">
    <g stroke="rgba(255,255,255,.08)" stroke-width="1"><path d="M10 40h300M10 80h300M10 120h300M10 160h300"/></g>
    <path d="M284 152 L224 128 L164 106 L104 70 L44 36" stroke="#7DE0B5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 7"/>
    <path d="M284 152 L224 128 L164 106 L104 70" stroke="#7DE0B5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="#0B1A33" stroke="#fff" stroke-width="1.8"><circle cx="284" cy="152" r="7"/><circle cx="224" cy="128" r="7"/><circle cx="164" cy="106" r="7"/><circle cx="104" cy="70" r="7"/></g>
    <circle cx="44" cy="36" r="17" fill="#7DE0B5"/><path d="M36 36.5l6 6 11-12" stroke="#0B1A33" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <g stroke="rgba(255,255,255,.42)" stroke-width="1.4"><rect x="196" y="76" width="64" height="34" rx="9"/><rect x="108" y="108" width="64" height="34" rx="9"/><rect x="236" y="154" width="0" height="0"/></g>
    <g stroke="rgba(255,255,255,.42)" stroke-width="1.4" stroke-linecap="round"><path d="M208 88h28M208 98h16M120 120h28M120 130h16"/></g>
    <circle cx="222" cy="93" r="0"/>
  </svg>`,
  allclear: (w = 160) => `<svg viewBox="0 0 160 120" width="${w}" height="${Math.round(w * .75)}" fill="none" role="img" aria-label="איור: הכול טופל">
    <rect x="30" y="20" width="100" height="78" rx="12" fill="#fff" stroke="#0F1B2D" stroke-width="1.5"/>
    <path d="M46 42h54M46 56h38" stroke="#CBD3DD" stroke-width="2" stroke-linecap="round"/>
    <circle cx="112" cy="86" r="19" fill="#0C7C59"/><path d="M103 86.5l6.5 6.5 12-13" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    <g stroke="#0C7C59" stroke-width="1.5" stroke-linecap="round"><path d="M18 22v8M14 26h8M144 30v6M141 33h6M16 98v6M13 101h6"/></g>
  </svg>`,
  emptyStage: (w = 160) => `<svg viewBox="0 0 160 120" width="${w}" height="${Math.round(w * .75)}" fill="none" role="img" aria-label="איור: שלב ריק">
    <rect x="44" y="24" width="90" height="62" rx="12" stroke="#CBD3DD" stroke-width="1.5" stroke-dasharray="4 5"/>
    <rect x="30" y="38" width="100" height="66" rx="12" fill="#fff" stroke="#0F1B2D" stroke-width="1.5" stroke-dasharray="4 5"/>
    <circle cx="80" cy="71" r="17" stroke="#0C7C59" stroke-width="1.6"/><path d="M80 63v16M72 71h16" stroke="#0C7C59" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  won: (w = 120) => `<svg viewBox="0 0 120 120" width="${w}" height="${w}" fill="none" role="img" aria-label="איור: עסקה נסגרה">
    <path d="M47 82L38 110l22-9 22 9-9-28" stroke="#0C7C59" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="60" cy="52" r="34" fill="#E3F5EE" stroke="#0C7C59" stroke-width="1.6"/><circle cx="60" cy="52" r="25" stroke="#0C7C59" stroke-width="1.2" stroke-dasharray="2 4"/>
    <path d="M47 53l9 9 17-19" stroke="#0C7C59" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <g stroke="#0C7C59" stroke-width="1.5" stroke-linecap="round"><path d="M16 22v8M12 26h8M104 14v6M101 17h6"/></g>
  </svg>`,
};
const B = {
  hero: (w = 320) => `<svg viewBox="0 0 320 190" width="${w}" height="${Math.round(w * 190 / 320)}" fill="none" role="img" aria-label="איור: משפך מכירות">
    <rect x="70" y="16" width="240" height="24" rx="12" fill="#8C96B2"/><rect x="100" y="48" width="210" height="24" rx="12" fill="#4B8BF5"/>
    <rect x="130" y="80" width="180" height="24" rx="12" fill="#7B52E6"/><rect x="160" y="112" width="150" height="24" rx="12" fill="#F59B23"/>
    <rect x="190" y="144" width="120" height="24" rx="12" fill="#12A56B"/>
    <g fill="#fff" opacity=".85"><circle cx="294" cy="28" r="6"/><circle cx="294" cy="60" r="6"/><circle cx="294" cy="92" r="6"/><circle cx="294" cy="124" r="6"/><circle cx="294" cy="156" r="6"/></g>
    <g stroke="#fff" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"><path d="M250 28h-30M250 60h-24M250 92h-18M250 124h-12M250 156h-8"/></g>
    <g><rect x="14" y="104" width="124" height="66" rx="16" fill="#fff"/><circle cx="46" cy="137" r="17" stroke="#E2F6EC" stroke-width="6"/><path d="M46 120a17 17 0 1 1-14 26" stroke="#12A56B" stroke-width="6" stroke-linecap="round"/>
    <path d="M74 126h50M74 140h34" stroke="#DDE1EC" stroke-width="5" stroke-linecap="round"/><path d="M74 154h22" stroke="#FF6B2C" stroke-width="5" stroke-linecap="round"/></g>
    <circle cx="20" cy="36" r="9" fill="#FF6B2C"/><circle cx="52" cy="70" r="5" fill="#4B55E0"/>
  </svg>`,
  allclear: (w = 160) => `<svg viewBox="0 0 160 120" width="${w}" height="${Math.round(w * .75)}" fill="none" role="img" aria-label="איור: הכול טופל">
    <rect x="34" y="22" width="92" height="76" rx="18" fill="#fff" stroke="#DDE1EC" stroke-width="2"/>
    <circle cx="80" cy="58" r="22" fill="#12A56B"/><path d="M69 58.5l8 8 15-16" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="58" y="86" width="44" height="5" rx="2.5" fill="#DDE1EC"/>
    <circle cx="24" cy="32" r="6" fill="#FF6B2C"/><circle cx="138" cy="26" r="5" fill="#4B55E0"/><rect x="134" y="84" width="10" height="10" rx="3" transform="rotate(20 139 89)" fill="#7B52E6"/><path d="M20 90l6 10 6-10z" fill="#F59B23"/>
  </svg>`,
  emptyStage: (w = 160) => `<svg viewBox="0 0 160 120" width="${w}" height="${Math.round(w * .75)}" fill="none" role="img" aria-label="איור: שלב ריק">
    <rect x="46" y="22" width="88" height="62" rx="16" fill="#E4E7F1"/><rect x="28" y="38" width="100" height="66" rx="16" fill="#fff" stroke="#DDE1EC" stroke-width="2"/>
    <path d="M46 60h40M46 72h26" stroke="#DDE1EC" stroke-width="5" stroke-linecap="round"/>
    <circle cx="116" cy="92" r="19" fill="#FF6B2C"/><path d="M116 83v18M107 92h18" stroke="#141A33" stroke-width="3.2" stroke-linecap="round"/>
  </svg>`,
  won: (w = 120) => `<svg viewBox="0 0 120 120" width="${w}" height="${w}" fill="none" role="img" aria-label="איור: עסקה נסגרה">
    <g><circle cx="60" cy="60" r="44" fill="#E2F6EC"/><circle cx="60" cy="60" r="30" fill="#12A56B"/></g>
    <path d="M47 60.5l9 9 18-19" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="16" cy="30" r="6" fill="#FF6B2C"/><circle cx="104" cy="22" r="5" fill="#4B55E0"/><rect x="100" y="86" width="12" height="12" rx="3" transform="rotate(18 106 92)" fill="#7B52E6"/><path d="M14 92l7 12 7-12z" fill="#F59B23"/><circle cx="92" cy="104" r="3.5" fill="#FF6B2C"/>
  </svg>`,
};
window.ART = { A, B };
})();
