/**
 * Рисунки на картах (SVG 120×80). Ключ — поле `art` карты (по умолчанию её id).
 * Нет рисунка — покажется общий значок атаки/защиты.
 */
const svg = (body) => `<svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;

const burst = (x, y, r, fill = '#ffd36b') => {
  const points = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const radius = i % 2 ? r * 0.45 : r * (i % 4 ? 0.8 : 1);
    return `${(x + Math.cos(a) * radius).toFixed(1)},${(y + Math.sin(a) * radius).toFixed(1)}`;
  });
  return `<polygon points="${points.join(' ')}" fill="${fill}"/>`;
};

const beam = (path, color, width = 9) => `
  <path d="${path}" stroke="${color}" stroke-width="${width}" opacity=".35" stroke-linecap="round" fill="none"/>
  <path d="${path}" stroke="${color}" stroke-width="${width * 0.45}" stroke-linecap="round" fill="none"/>
  <path d="${path}" stroke="#fff" stroke-width="${width * 0.16}" stroke-linecap="round" fill="none"/>`;

const barrel = `
  <polygon points="0,46 26,40 30,44 30,62 26,66 0,60" fill="#5c6390"/>
  <polygon points="0,46 26,40 30,44 0,50" fill="#8a93c4"/>
  <rect x="28" y="46" width="12" height="14" rx="2" fill="#aab2da"/>
  <rect x="37" y="48" width="4" height="10" fill="#ff7a5c"/>`;

const rocket = (x, y, angle, s = 1) => `
  <g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})">
    <path d="M-26 0 L-12 -4 L-12 4 Z" fill="#ffd36b"/><path d="M-34 0 L-14 -2.5 L-14 2.5 Z" fill="#ff8a3c" opacity=".8"/>
    <polygon points="-12,-10 -4,-5 -12,-5" fill="#e2504c"/><polygon points="-12,10 -4,5 -12,5" fill="#e2504c"/>
    <rect x="-12" y="-5" width="22" height="10" fill="#dfe3f5"/><rect x="-12" y="0" width="22" height="5" fill="#b4bad6"/>
    <polygon points="10,-5 20,0 10,5" fill="#e2504c"/>
  </g>`;

const hexPoints = (x, y, r) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');

const hex = (x, y, r, attrs) => `<polygon points="${hexPoints(x, y, r)}" ${attrs}/>`;

export const CARD_ART = {
  laser: svg(`${beam('M41 53 L96 33', '#ff4f43', 11)}${barrel}${burst(98, 32, 18)}${burst(98, 32, 8, '#fff')}
    <circle cx="68" cy="24" r="1.5" fill="#ffd36b"/><circle cx="82" cy="56" r="2" fill="#ff8a3c"/>`),

  gatling: svg(`
    <g fill="#6a719f"><rect x="6" y="28" width="34" height="7" rx="2"/><rect x="6" y="37" width="38" height="7" rx="2" fill="#8f97c6"/><rect x="6" y="46" width="34" height="7" rx="2"/></g>
    <rect x="0" y="24" width="14" height="34" rx="4" fill="#4a507a"/><rect x="28" y="26" width="5" height="30" fill="#ffb347"/>
    ${beam('M56 32 L78 26', '#ffc14d', 6)}${beam('M62 43 L94 43', '#ffc14d', 7)}${beam('M54 52 L80 60', '#ffc14d', 6)}
    ${burst(48, 41, 11)}${burst(102, 43, 8)}<circle cx="86" cy="25" r="2" fill="#fff"/><circle cx="90" cy="62" r="2.5" fill="#fff"/>`),

  rockets: svg(`
    <path d="M0 72 Q40 40 66 48" stroke="#8c86b8" stroke-width="6" fill="none" opacity=".5" stroke-linecap="round"/>
    <path d="M0 62 Q30 10 58 18" stroke="#8c86b8" stroke-width="6" fill="none" opacity=".5" stroke-linecap="round"/>
    ${rocket(72, 18, 8, 1)}${rocket(90, 44, 12, 1.15)}${rocket(56, 60, -14, 0.9)}
    ${burst(112, 66, 8, '#ff8a3c')}`),

  plasma: svg(`
    <circle cx="66" cy="40" r="34" fill="#a34bff" opacity=".18"/><circle cx="66" cy="40" r="25" fill="#b86bff" opacity=".35"/>
    <circle cx="66" cy="40" r="16" fill="#d8a8ff"/><circle cx="66" cy="40" r="9" fill="#fff"/>
    <ellipse cx="66" cy="40" rx="34" ry="10" fill="none" stroke="#7df3ff" stroke-width="1.6" transform="rotate(-22 66 40)"/>
    <ellipse cx="66" cy="40" rx="32" ry="12" fill="none" stroke="#ff7ad9" stroke-width="1.4" transform="rotate(34 66 40)"/>
    ${beam('M0 40 L40 40', '#c46bff', 10)}
    <path d="M78 14 l8 -8 -2 9 10 -3 -10 11" fill="none" stroke="#fff" stroke-width="1.3"/>`),

  emp: svg(`
    <g fill="none" stroke="#5ff0ff"><circle cx="60" cy="40" r="12" stroke-width="3"/><circle cx="60" cy="40" r="24" stroke-width="2" opacity=".7" stroke-dasharray="14 6"/><circle cx="60" cy="40" r="36" stroke-width="1.5" opacity=".4" stroke-dasharray="8 8"/></g>
    <path d="M66 6 L52 38 L63 38 L50 74 L74 32 L62 32 L72 6 Z" fill="#fff36b" stroke="#fff" stroke-width="1"/>
    <path d="M6 30 l14 6 -6 6 14 4 M114 22 l-14 10 6 4 -14 10" fill="none" stroke="#c9a2ff" stroke-width="2"/>`),

  rail: svg(`
    ${hex(70, 40, 26, 'fill="#3a86c8" fill-opacity=".35" stroke="#7fd4ff" stroke-width="2.5"')}
    ${hex(70, 40, 17, 'fill="none" stroke="#7fd4ff" stroke-width="1" opacity=".6"')}
    <path d="M70 40 l-9 -18 M70 40 l14 -10 M70 40 l-4 19 M70 40 l16 12" stroke="#e8f8ff" stroke-width="1.4"/>
    ${beam('M0 58 L120 27', '#ff4fc8', 9)}${burst(70, 40, 10, '#fff')}
    <polygon points="0,52 20,48 22,62 2,66" fill="#5c6390"/>`),

  ram: svg(`
    <g stroke="#ffb347" stroke-width="3" stroke-linecap="round" opacity=".8"><path d="M4 22h28M10 36h20M2 50h24M14 64h18"/></g>
    <polygon points="34,26 62,20 78,32 80,52 64,62 36,58" fill="#f2a033"/>
    <polygon points="34,26 62,20 78,32 50,36" fill="#ffc46b"/>
    <g fill="#3a3f66"><rect x="70" y="30" width="16" height="9" rx="2"/><rect x="72" y="41" width="17" height="9" rx="2"/><rect x="68" y="52" width="15" height="9" rx="2"/></g>
    ${burst(102, 42, 19)}${burst(102, 42, 9, '#fff')}`),

  overload: svg(`
    <polygon points="60,10 84,20 92,42 82,64 60,72 38,64 28,42 36,20" fill="#3b2342" stroke="#ff6b4a" stroke-width="3"/>
    <circle cx="60" cy="41" r="17" fill="#ff5a3c" opacity=".5"/><circle cx="60" cy="41" r="10" fill="#ffd36b"/>
    <path d="M60 10 L55 28 L64 33 M92 42 L76 44 L72 56 M38 64 L46 52 L42 42" fill="none" stroke="#fff3d0" stroke-width="2"/>
    <path d="M28 42 l-14 -6 8 -4 -14 -10 M84 20 l12 -8 0 9 14 -6 M82 64 l16 8 -2 -10 16 2" fill="none" stroke="#ffb347" stroke-width="2"/>`),

  shield: svg(`
    ${hex(60, 40, 36, 'fill="#2aa8ff" fill-opacity=".15" stroke="#41c8ff" stroke-width="1" stroke-dasharray="6 4"')}
    <path d="M60 10 L86 20 V40 C86 56 74 66 60 72 C46 66 34 56 34 40 V20 Z" fill="#1f6fd1"/>
    <path d="M60 10 L86 20 V40 C86 56 74 66 60 72 Z" fill="#2f9be8"/>
    <path d="M60 20 L76 26 V40 C76 50 69 57 60 61 C51 57 44 50 44 40 V26 Z" fill="none" stroke="#c6f1ff" stroke-width="2.5"/>
    ${hex(60, 40, 8, 'fill="#eafcff"')}`),

  armor: svg(`
    <g stroke="#0e1a33" stroke-width="1.5">
      <polygon points="24,14 60,6 96,14 90,30 60,24 30,30" fill="#9fb3d9"/>
      <polygon points="28,32 60,26 92,32 86,50 60,44 34,50" fill="#7c91bd"/>
      <polygon points="34,52 60,46 86,52 78,68 60,74 42,68" fill="#5f739f"/>
    </g>
    <g fill="#43f5c0"><circle cx="34" cy="19" r="2.2"/><circle cx="86" cy="19" r="2.2"/><circle cx="39" cy="39" r="2.2"/><circle cx="81" cy="39" r="2.2"/><rect x="54" y="54" width="12" height="4" rx="2"/></g>
    <path d="M8 40 h12 M14 34 v12 M100 40 h12 M106 34 v12" stroke="#43f5c0" stroke-width="2" opacity=".6"/>`),

  repair: svg(`
    <circle cx="60" cy="40" r="32" fill="#2bd67b" opacity=".14"/>
    <g transform="rotate(-42 60 40)">
      <rect x="53" y="30" width="14" height="44" rx="6" fill="#b9c3e6"/>
      <path d="M60 4 a18 18 0 0 0 -8 34 l8 -6 8 6 a18 18 0 0 0 -8 -34 M54 6 v14 l6 5 6 -5 V6" fill="#d9e0fa" fill-rule="evenodd"/>
    </g>
    <path d="M92 14h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill="#5dff9c"/>
    <path d="M18 46h5v5h5v5h-5v5h-5v-5h-5v-5h5z M26 14h4v4h4v4h-4v4h-4v-4h-4v-4h4z" fill="#43e88a" opacity=".85"/>`),

  mirror: svg(`
    <polygon points="62,6 92,16 92,62 62,74" fill="#8f7bd9" fill-opacity=".55" stroke="#e2d6ff" stroke-width="2.5"/>
    <path d="M68 22 L84 40 M68 40 L78 52" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/>
    ${beam('M6 18 L58 40', '#ff6b4a', 8)}${beam('M58 40 L14 66', '#b98bff', 8)}
    <polygon points="6,72 22,68 16,58" fill="#e2d6ff"/>${burst(60, 40, 10, '#fff')}`),

  phase: svg(`
    <g opacity=".25" fill="#6dffd0"><path d="M22 70 L28 46 L20 42 V28 L34 22 H38 V14 H50 V22 H54 L68 28 V42 L60 46 L66 70 H52 L44 52 L36 70 Z"/></g>
    <g opacity=".5" fill="#6dffd0" transform="translate(16 0)"><path d="M22 70 L28 46 L20 42 V28 L34 22 H38 V14 H50 V22 H54 L68 28 V42 L60 46 L66 70 H52 L44 52 L36 70 Z"/></g>
    <g fill="#d9fff4" transform="translate(36 0)"><path d="M22 70 L28 46 L20 42 V28 L34 22 H38 V14 H50 V22 H54 L68 28 V42 L60 46 L66 70 H52 L44 52 L36 70 Z"/><rect x="39" y="16" width="10" height="3" fill="#1fbf96"/></g>
    <path d="M4 34h16M2 48h14M8 60h10" stroke="#6dffd0" stroke-width="2.5" stroke-linecap="round"/>`),

  recharge: svg(`
    <rect x="40" y="18" width="40" height="52" rx="6" fill="#20315c" stroke="#8fd8ff" stroke-width="3"/>
    <rect x="52" y="10" width="16" height="8" rx="2" fill="#8fd8ff"/>
    <rect x="46" y="52" width="28" height="11" rx="2" fill="#43f5c0"/><rect x="46" y="38" width="28" height="11" rx="2" fill="#43f5c0" opacity=".75"/><rect x="46" y="24" width="28" height="11" rx="2" fill="#43f5c0" opacity=".35"/>
    <path d="M28 22 a32 32 0 0 0 0 38 M92 58 a32 32 0 0 0 0 -38" fill="none" stroke="#8fd8ff" stroke-width="3" stroke-linecap="round"/>
    <polygon points="22,58 34,62 32,50" fill="#8fd8ff"/><polygon points="98,22 86,18 88,30" fill="#8fd8ff"/>`),
};
