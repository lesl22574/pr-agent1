/** Векторные иллюстрации карт и значки. Всё рисуется кодом — без внешних файлов. */

let uid = 0;

const svg = (body, viewBox = '0 0 120 80', extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" ${extra} aria-hidden="true">${body}</svg>`;

const glow = (id, inner, outer) =>
  `<radialGradient id="${id}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${inner}"/><stop offset="1" stop-color="${outer}" stop-opacity="0"/></radialGradient>`;

const linear = (id, from, to, angle = '0 0 0 1') => {
  const [x1, y1, x2, y2] = angle.split(' ');
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
};

const star = (cx, cy, r, color, points = 8) => {
  const coords = Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 ? r * 0.42 : r;
    const a = (i / (points * 2)) * Math.PI * 2;
    return `${(cx + Math.cos(a) * radius).toFixed(1)},${(cy + Math.sin(a) * radius).toFixed(1)}`;
  });
  return `<polygon points="${coords.join(' ')}" fill="${color}"/>`;
};

const hexPoints = (cx, cy, r) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');

const rocket = (x, y, scale) => `
  <g transform="translate(${x} ${y}) rotate(-24) scale(${scale})">
    <polygon points="-26,0 -38,-4 -48,0 -38,4" fill="#ffd54a"/>
    <polygon points="-24,0 -34,-6 -62,0 -34,6" fill="#ff7a1f" opacity=".6"/>
    <rect x="-26" y="-7" width="34" height="14" rx="3" fill="#e8eefc"/>
    <rect x="-18" y="-7" width="5" height="14" fill="#8fa3c8"/>
    <polygon points="8,-7 24,0 8,7" fill="#ff4a3a"/>
    <polygon points="-26,-7 -16,-7 -28,-15" fill="#ff4a3a"/>
    <polygon points="-26,7 -16,7 -28,15" fill="#ff4a3a"/>
  </g>`;

const ART = {
  laser: (id) => `
    <defs>${glow(`${id}a`, '#ff3b6b', '#ff3b6b')}</defs>
    <circle cx="96" cy="40" r="30" fill="url(#${id}a)" opacity=".8"/>
    <line x1="36" y1="40" x2="100" y2="40" stroke="#ff2d55" stroke-width="16" opacity=".28" stroke-linecap="round"/>
    <line x1="36" y1="40" x2="100" y2="40" stroke="#ff4d73" stroke-width="7" stroke-linecap="round"/>
    <line x1="36" y1="40" x2="100" y2="40" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
    ${star(100, 40, 16, '#ffd6df')}
    <polygon points="4,26 26,28 32,34 32,46 26,52 4,54" fill="#56617f"/>
    <polygon points="4,26 26,28 24,34 4,33" fill="#8390b3"/>
    <rect x="30" y="33" width="7" height="14" rx="2" fill="#3ff2ff"/>`,

  blaster: (id) => `
    <defs>${glow(`${id}a`, '#3ff2ff', '#3ff2ff')}</defs>
    ${[28, 54]
      .map(
        (y, i) => `
      <g transform="translate(${i ? -12 : 6} 0)">
        <ellipse cx="80" cy="${y}" rx="30" ry="12" fill="url(#${id}a)"/>
        <line x1="20" y1="${y}" x2="62" y2="${y}" stroke="#3ff2ff" stroke-width="2" opacity=".5" stroke-dasharray="14 6"/>
        <ellipse cx="82" cy="${y}" rx="18" ry="5" fill="#8ff8ff"/>
        <ellipse cx="88" cy="${y}" rx="9" ry="2.6" fill="#fff"/>
      </g>`,
      )
      .join('')}`,

  rockets: () => `${rocket(88, 22, 0.8)}${rocket(100, 48, 0.72)}${rocket(68, 52, 0.9)}`,

  hammer: (id) => `
    <defs>${linear(`${id}a`, '#ffb347', '#e2571e')}${glow(`${id}b`, '#ffd27a', '#ff8a1f')}</defs>
    <ellipse cx="58" cy="66" rx="50" ry="14" fill="url(#${id}b)"/>
    <g transform="rotate(32 62 34)">
      <rect x="56" y="-14" width="14" height="44" fill="#66708f"/>
      <rect x="36" y="22" width="54" height="34" rx="6" fill="url(#${id}a)"/>
      <rect x="36" y="22" width="11" height="34" rx="4" fill="#ffd46b"/>
      <rect x="79" y="22" width="11" height="34" rx="4" fill="#ffd46b"/>
      <rect x="47" y="36" width="32" height="6" fill="#fff2c0"/>
    </g>
    <g stroke="#fff0c2" stroke-width="3" stroke-linecap="round">
      <line x1="14" y1="62" x2="2" y2="54"/><line x1="18" y1="72" x2="4" y2="74"/>
      <line x1="72" y1="72" x2="90" y2="78"/><line x1="78" y1="62" x2="96" y2="56"/>
    </g>`,

  drill: (id) => `
    <defs>${linear(`${id}a`, '#f4f7ff', '#8894b4')}</defs>
    <path d="M82 4 Q110 40 82 76" fill="none" stroke="#4fd8ff" stroke-width="6" opacity=".75"/>
    <polygon points="90,30 104,20 98,34" fill="#8fe8ff"/><polygon points="94,50 110,56 96,58" fill="#8fe8ff"/>
    <polygon points="18,18 106,40 18,62" fill="url(#${id}a)"/>
    <g stroke="#ffd23f" stroke-width="5" fill="none" stroke-linecap="round">
      <path d="M32 21 L42 58"/><path d="M52 27 L60 52"/><path d="M71 31 L76 48"/>
    </g>
    <rect x="6" y="22" width="16" height="36" rx="4" fill="#56617f"/>
    <line x1="0" y1="32" x2="6" y2="32" stroke="#ffd23f" stroke-width="3"/><line x1="0" y1="48" x2="6" y2="48" stroke="#ffd23f" stroke-width="3"/>`,

  emp: (id) => `
    <defs>${glow(`${id}a`, '#6fe0ff', '#2f7bff')}</defs>
    <circle cx="60" cy="40" r="40" fill="url(#${id}a)"/>
    <g fill="none" stroke="#8fe8ff">
      <circle cx="60" cy="40" r="17" stroke-width="3"/>
      <circle cx="60" cy="40" r="27" stroke-width="2" opacity=".7" stroke-dasharray="20 8"/>
      <circle cx="60" cy="40" r="37" stroke-width="1.5" opacity=".45" stroke-dasharray="12 10"/>
    </g>
    <polygon points="66,12 46,44 58,44 52,68 76,34 63,34 72,12" fill="#fff6a8" stroke="#ffb800" stroke-width="1.5" stroke-linejoin="round"/>`,

  plasma: (id) => `
    <defs><radialGradient id="${id}a" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#fff"/><stop offset=".28" stop-color="#e7b8ff"/>
      <stop offset=".62" stop-color="#8a4bff"/><stop offset="1" stop-color="#8a4bff" stop-opacity="0"/>
    </radialGradient></defs>
    <circle cx="66" cy="40" r="38" fill="url(#${id}a)"/>
    <g fill="none" stroke="#ff7ae6" stroke-width="2">
      <ellipse cx="66" cy="40" rx="36" ry="12" transform="rotate(-24 66 40)"/>
      <ellipse cx="66" cy="40" rx="34" ry="10" transform="rotate(38 66 40)" stroke="#9fd8ff"/>
    </g>
    <g stroke="#c9a2ff" stroke-width="3" stroke-linecap="round"><line x1="4" y1="40" x2="22" y2="40"/><line x1="10" y1="26" x2="24" y2="30"/><line x1="10" y1="54" x2="24" y2="50"/></g>
    <circle cx="100" cy="18" r="2.4" fill="#fff"/><circle cx="36" cy="64" r="2" fill="#fff"/>`,

  shield: (id) => `
    <defs>${linear(`${id}a`, '#8ff3ff', '#2356d8')}${glow(`${id}b`, '#3fd8ff', '#2356d8')}</defs>
    <circle cx="60" cy="40" r="40" fill="url(#${id}b)"/>
    <path d="M60 6 L90 17 V40 C90 58 76 69 60 75 C44 69 30 58 30 40 V17 Z" fill="url(#${id}a)" stroke="#e4fbff" stroke-width="2.5"/>
    <g fill="none" stroke="#fff" stroke-width="1.6" opacity=".85">
      <polygon points="${hexPoints(60, 38, 11)}"/>
      <polygon points="${hexPoints(60, 19, 8)}" opacity=".5"/>
      <polygon points="${hexPoints(43, 29, 8)}" opacity=".5"/><polygon points="${hexPoints(77, 29, 8)}" opacity=".5"/>
      <polygon points="${hexPoints(46, 50, 8)}" opacity=".5"/><polygon points="${hexPoints(74, 50, 8)}" opacity=".5"/>
    </g>`,

  armor: (id) => `
    <defs>${linear(`${id}a`, '#eef3ff', '#6c7aa0')}${linear(`${id}b`, '#c9d4f0', '#47537a')}</defs>
    <polygon points="12,22 40,12 46,54 30,68 10,52" fill="url(#${id}b)"/>
    <polygon points="108,22 80,12 74,54 90,68 110,52" fill="url(#${id}b)"/>
    <polygon points="38,10 82,10 92,30 80,66 60,76 40,66 28,30" fill="url(#${id}a)" stroke="#23305c" stroke-width="2"/>
    <polygon points="46,20 74,20 80,32 60,44 40,32" fill="#4fd8ff" opacity=".8"/>
    <line x1="60" y1="44" x2="60" y2="74" stroke="#23305c" stroke-width="2"/>
    <g fill="#23305c"><circle cx="40" cy="18" r="2.5"/><circle cx="80" cy="18" r="2.5"/><circle cx="44" cy="60" r="2.5"/><circle cx="76" cy="60" r="2.5"/>
    <circle cx="20" cy="30" r="2.2"/><circle cx="100" cy="30" r="2.2"/></g>`,

  reflector: (id) => `
    <defs>${linear(`${id}a`, '#ffffff', '#5fc8ff', '0 0 1 1')}</defs>
    <g stroke="#e9fbff" stroke-width="2">
      <polygon points="${hexPoints(38, 24, 17)}" fill="url(#${id}a)" opacity=".85"/>
      <polygon points="${hexPoints(38, 58, 17)}" fill="url(#${id}a)" opacity=".7"/>
      <polygon points="${hexPoints(68, 41, 17)}" fill="url(#${id}a)"/>
    </g>
    <path d="M116 14 L84 38" stroke="#ff5a6e" stroke-width="5" stroke-linecap="round"/>
    <path d="M84 40 L112 64" stroke="#fff27a" stroke-width="5" stroke-linecap="round"/>
    <polygon points="117,68 100,64 110,53" fill="#fff27a"/>
    ${star(84, 39, 11, '#fff')}`,

  dodge: (id) => {
    const bot = 'M-9 -26 h18 v13 h-18 z M-14 -11 h28 l-4 24 h-20 z M-11 15 h8 v16 h-8 z M3 15 h8 v16 h-8 z M-22 -10 h6 v22 h-6 z M16 -10 h6 v22 h-6 z';
    return `
    <defs>${linear(`${id}a`, '#ff9cf0', '#8d4bff')}</defs>
    <path d="${bot}" transform="translate(34 40)" fill="#8d4bff" opacity=".22"/>
    <path d="${bot}" transform="translate(54 40) skewX(-6)" fill="#8d4bff" opacity=".45"/>
    <path d="${bot}" transform="translate(82 36) skewX(-12)" fill="url(#${id}a)"/>
    <rect x="79" y="13" width="14" height="4" fill="#3ff2ff" transform="skewX(-2)"/>
    <g stroke="#ffd1f8" stroke-width="3" stroke-linecap="round"><line x1="2" y1="22" x2="26" y2="22"/><line x1="8" y1="40" x2="36" y2="40"/><line x1="2" y1="58" x2="24" y2="58"/></g>
    <polygon points="68,62 78,66 62,78" fill="#3ff2ff"/><polygon points="84,62 92,64 80,78" fill="#3ff2ff"/>`;
  },

  repair: (id) => {
    const plus = (x, y, s, o = 1) =>
      `<path d="M${x - s} ${y - s / 3}h${(s * 2) / 3}v-${(s * 2) / 3}h${(s * 2) / 3}v${(s * 2) / 3}h${(s * 2) / 3}v${(s * 2) / 3}h-${(s * 2) / 3}v${(s * 2) / 3}h-${(s * 2) / 3}v-${(s * 2) / 3}h-${(s * 2) / 3}z" fill="#5dffab" opacity="${o}"/>`;
    return `
    <defs>${glow(`${id}a`, '#4dff9a', '#0c8a62')}${linear(`${id}b`, '#f2f6ff', '#7f8db0')}</defs>
    <circle cx="60" cy="40" r="40" fill="url(#${id}a)" opacity=".85"/>
    <g transform="rotate(45 60 40)">
      <rect x="54" y="30" width="12" height="44" rx="5" fill="url(#${id}b)"/>
      <path d="M60 6a17 17 0 0 1 8 32h-16a17 17 0 0 1 8-32z M54 6v13l6 5 6-5V6z" fill="url(#${id}b)" fill-rule="evenodd"/>
    </g>
    ${plus(22, 22, 10)}${plus(98, 56, 12)}${plus(96, 16, 7, 0.75)}${plus(24, 62, 6, 0.7)}`;
  },
};

export function cardArt(id) {
  uid += 1;
  const draw = ART[id];
  return svg(draw ? draw(`art${uid}-`) : star(60, 40, 24, '#8fa3ff'), '0 0 120 80', 'preserveAspectRatio="xMidYMid meet"');
}

const icon = (body) => svg(body, '0 0 24 24', 'class="icon"');

export const ICONS = {
  attack: icon('<path fill="currentColor" d="M20.5 3 14 4.2 6.6 11.6 5.2 10.2 3.8 11.6 7 14.8 3 18.8 5.2 21l4-4 3.2 3.2 1.4-1.4-1.4-1.4L19.8 10 21 3.5z"/>'),
  shield: icon('<path fill="currentColor" d="M12 2 4 5v6c0 5.2 3.4 9 8 11 4.6-2 8-5.8 8-11V5z"/>'),
  heal: icon('<path fill="currentColor" d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'),
  dodge: icon('<path fill="currentColor" d="M13 5h8l-4 7 4 7h-8l4-7zM4 6h6v2.4H4zm-2 4.8h9v2.4H2zm2 4.8h6V18H4z"/>'),
  reflect: icon('<path fill="currentColor" d="M7 4 2 9l5 5v-3.5h7a4 4 0 0 1 0 8H9V21h5a6.5 6.5 0 0 0 0-13H7z"/>'),
  energy: icon('<path fill="currentColor" d="M13.5 2 4 13.5h6L9 22l11-12.5h-6.5z"/>'),
  soundOn: icon('<path fill="currentColor" d="M3 9v6h4l5 5V4L7 9zm12.5-2.5v2.2a4 4 0 0 1 0 6.6v2.2a6 6 0 0 0 0-11z"/>'),
  soundOff: icon('<path fill="currentColor" d="M3 9v6h4l5 5V4L7 9zm12.3.7 1.4-1.4L19 10.6l2.3-2.3 1.4 1.4L20.4 12l2.3 2.3-1.4 1.4-2.3-2.3-2.3 2.3-1.4-1.4 2.3-2.3z"/>'),
  help: icon('<path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m-1.1 15.5v-2.3h2.3v2.3zm3.2-7.3-.9.9c-.7.7-.9 1.2-.9 2.4h-2.2v-.5c0-1.1.4-2 1.1-2.7l1.2-1.2c.4-.3.6-.8.6-1.3a1.9 1.9 0 0 0-3.8 0H7a4.1 4.1 0 0 1 8.2 0c0 .9-.4 1.8-1.1 2.4"/>'),
  menu: icon('<path fill="currentColor" d="M12 3 2 11.5h3V21h5v-6h4v6h5v-9.5h3z"/>'),
};

/** Мини-портрет робота в его цветах. */
export function robotAvatar({ palette, model }) {
  const { primary, secondary, dark, glow: light } = palette;
  const heads = {
    visor: `<rect x="14" y="14" width="36" height="28" rx="8" fill="${primary}"/><rect x="18" y="23" width="28" height="7" rx="3" fill="${light}"/><rect x="28" y="9" width="8" height="8" rx="2" fill="${secondary}"/><line x1="48" y1="16" x2="50" y2="5" stroke="${secondary}" stroke-width="2"/><circle cx="50" cy="5" r="3" fill="${light}"/>`,
    horned: `<polygon points="14,22 4,6 22,14" fill="${secondary}"/><polygon points="50,22 60,6 42,14" fill="${secondary}"/><rect x="12" y="14" width="40" height="28" rx="6" fill="${primary}"/><rect x="12" y="14" width="40" height="7" fill="${dark}"/><polygon points="18,25 29,28 28,32 18,30" fill="${light}"/><polygon points="46,25 35,28 36,32 46,30" fill="${light}"/><g fill="${dark}"><rect x="24" y="35" width="3" height="7"/><rect x="31" y="35" width="3" height="7"/><rect x="38" y="35" width="3" height="7"/></g>`,
    dome: `<path d="M13 36a19 24 0 0 1 38 0z" fill="${primary}"/><rect x="13" y="34" width="38" height="9" rx="3" fill="${dark}"/><circle cx="32" cy="27" r="8" fill="${secondary}"/><circle cx="32" cy="27" r="5" fill="${light}"/><polygon points="32,2 28,15 36,15" fill="${secondary}"/>`,
  };
  return svg(
    `${heads[model.head]}<rect x="27" y="42" width="10" height="7" fill="${dark}"/><path d="M8 62c2-10 12-13 24-13s22 3 24 13z" fill="${primary}"/><circle cx="32" cy="58" r="4" fill="${light}"/>`,
    '0 0 64 64',
  );
}
