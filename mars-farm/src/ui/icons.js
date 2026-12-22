/** Иконки в духе игры: гранёные, из двух-трёх тонов. Размер задаётся в CSS. */
const svg = (body, box = 24) => `<svg class="icon" viewBox="0 0 ${box} ${box}" aria-hidden="true">${body}</svg>`;
const p = (d, fill = 'currentColor', extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, extra = '') =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="bevel" ${extra}/>`;

export const ICONS = {
  credits: svg(p('M12 2l8.7 5v10L12 22l-8.7-5V7z', '#f2a52a') + p('M12 2l8.7 5L12 12z', '#ffdf85') + p('M12 2v10L3.3 7z', '#ffcf5c') + p('M20.700 7v10L12 12z', '#ffc040') + p('M12 7.500l3.900 2.250v4.500L12 16.500l-3.900-2.250v-4.500z', '#b9681a') + p('M12 9.200l2.400 1.400v2.800L12 14.800l-2.400-1.400v-2.800z', '#ffe9ad')),
  energy: svg(p('M13.500 2L4.500 13.500h6L9.500 22l10-12.500h-6.300z', '#ffb52e') + p('M13.500 2l-3 11.500h-6z', '#ffdc70')),
  water: svg(p('M12 2l6.500 10.200-1.800 6.300L12 22l-4.700-3.500-1.800-6.300z', '#3f9fe0') + p('M12 2v11l-6.500-.8z', '#8fdcf5') + p('M12 13l4.700 5.500L12 22l-4.700-3.500z', '#2f86cc')),
  life: svg(p('M20.500 3.500C11 3 4 7.500 4 14.500l2 4 4 1.500c7.500 0 10.800-7 10.500-16.500z', '#4fae46') + p('M20.500 3.500L6 18.500l-2-4C4 7.500 11 3 20.500 3.500z', '#8ed357') + p('M4.200 21.800l-1.500-1.400 9.500-9.500 1.200 1.300z', '#2f7a3d')),
  sun: svg(p('M12 6.500l4.800 2.800v5.400L12 17.500l-4.800-2.800V9.300z', '#ffb52e') + p('M12 6.500l4.800 2.800L12 12z', '#ffe08a') + '<g stroke="#ffb52e" stroke-width="2" stroke-linecap="square"><path d="M12 1.800v1.400M12 20.800v1.400M2.700 6.600l1.200.7M20.100 16.700l1.200.7M2.700 17.400l1.200-.7M20.100 7.300l1.200-.7"/></g>'),
  moon: svg(p('M14.500 2.500L7 5 3.500 11.500 6 18.500l7 3 7-3.200-6.200-1.800-3-5 1-5.500z', '#8f9be8') + p('M14.500 2.500L7 5l-3.500 6.500 7.300 0 1-5.500z', '#c3ccff')),
  dust: svg(line('M3 8h11l2-2.500L14 3.500M3 12.500h16l2 2.500-2 2M3 17h9l2 2-1.500 2')),
  rain: svg(p('M7 4.500L3 8l1.500 5h14L21 9l-4-2.500L12 3z', '#a9bdd3') + '<g stroke="#4f9fe0" stroke-width="2" stroke-linecap="square"><path d="M7.500 16.500l-1 3M12.500 16.500l-1 3M17.500 16.500l-1 3"/></g>'),
  orders: svg(p('M12 1.500l4.500 6v8h-9v-8z', '#fff3e0') + p('M12 1.500l4.500 6h-9z', '#ff7f35') + p('M7.500 11L3.500 16v4l4-2.500zM16.500 11l4 5v4l-4-2.500z', '#e8602a') + p('M9.500 16.500h5L12 22.500z', '#ffc64f') + p('M12 8.800l1.700 1v2l-1.700 1-1.700-1v-2z', '#38b8ac')),
  store: svg(p('M12 2.500l9 4.500v10l-9 4.500L3 17V7z', '#d98a45') + p('M12 2.500l9 4.500-9 4.500L3 7z', '#ffcf8a') + p('M12 11.500l9-4.500v10l-9 4.500z', '#b86b30') + p('M9.300 3.850l9 4.500v3.200l2.700-1.350V7l-9-4.500z', '#fff0d2', 'opacity=".75"')),
  build: svg(p('M12 2.500l9 5v4l-9 5-9-5v-4z', '#38b8ac') + p('M12 2.500l9 5-9 5-9-5z', '#8fe6da') + p('M10.600 5h2.800v5h-2.800zM9.500 6.100h5v2.800h-5z', '#fff')),
  sound: svg(p('M3 9v6h4l5 4.500v-15L7 9z') + line('M15.500 9l1.500 3-1.500 3M18.500 6l2.500 6-2.500 6')),
  mute: svg(p('M3 9v6h4l5 4.500v-15L7 9z') + line('M16 9.500l5 5M21 9.500l-5 5')),
  menu: svg(line('M4 6.500h16M4 12h16M4 17.500h16')),
  camera: svg(p('M8 5l-1.500 2.500H2.500v12h19v-12h-4L16 5zM12 10l3.200 1.800v3.700L12 17.300l-3.200-1.800v-3.700z', 'currentColor', 'fill-rule="evenodd"')),
  home: svg(p('M12 3L2.500 11H5v9h5v-5.500h4V20h5v-9h2.500z')),
  close: svg(line('M6 6l12 12M18 6L6 18')),
  check: svg(line('M4.500 12.500l5 5 10-11')),
  lock: svg(p('M5 10.500h14V21H5z') + line('M8 10V6.500L10 4h4l2 2.500V10')),
  refresh: svg(line('M19 8.500L16 5.500 11 4.500 6 7l-2 5 2 5 5 2.500 5-1.500 2-2.500M19.500 3.500v5.500H14')),
  up: svg(line('M12 20V5M5.500 11L12 4.500l6.500 6.500')),
  flag: svg(p('M5 2.500h2.200v19H5z') + p('M7.200 3.500L20 7.500l-12.800 5z', '#ff8b3d')),
  hand: svg(p('M9 2.500h2.500v8h1v-6H15v6h1V6.500h2.300V16L15 21.500H9L4 14l1.700-1.500L9 15z')),
  gift: svg(p('M3 8h18v4.500H3z', '#ff8b3d') + p('M4.500 12.500h15V21h-15z', '#ffc64f') + p('M10.500 8h3v13h-3z', '#fff3e0') + p('M12 8L7 3.500 5.500 6zM12 8l5-4.500L18.500 6z', '#e8602a')),
};

export const icon = (name) => ICONS[name] ?? '';
