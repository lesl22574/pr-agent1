/** Небольшие SVG-иконки (24×24), цвет берётся из CSS (currentColor). */
const svg = (body, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const ICONS = {
  attack: svg('<path d="M14.5 17.5 4 7V4h3l10.5 10.5"/><path d="m13 19 6-6M16 16l4 4M9.5 17.5 20 7V4h-3L13.5 7.5"/><path d="m11 19-6-6M8 16l-4 4"/>'),
  defense: svg('<path d="M12 3 4 6v6c0 4.5 3.4 7.8 8 9 4.6-1.2 8-4.5 8-9V6z"/>'),
  shield: svg('<path d="M12 3 4 6v6c0 4.5 3.4 7.8 8 9 4.6-1.2 8-4.5 8-9V6z" fill="currentColor" fill-opacity=".35"/>'),
  heart: svg('<path d="M20.8 5.6a5.4 5.4 0 0 0-7.6 0L12 6.8l-1.2-1.2a5.4 5.4 0 1 0-7.6 7.6L12 22l8.8-8.8a5.4 5.4 0 0 0 0-7.6z" fill="currentColor" fill-opacity=".35"/>'),
  bolt: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor" fill-opacity=".35"/>'),
  repair: svg('<path d="M12 5v14M5 12h14" stroke-width="3.5"/>'),
  mirror: svg('<path d="M12 2 4 7v10l8 5 8-5V7z"/><path d="m8 13 4-4M11 16l5-5"/>'),
  evade: svg('<path d="M3 8h11a3 3 0 1 0-3-3M3 16h15a3 3 0 1 1-3 3M3 12h7"/>'),
  drain: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/><path d="M3 3l18 18"/>'),
  deck: svg('<rect x="7" y="3" width="12" height="16" rx="2"/><path d="M5 7v12a2 2 0 0 0 2 2h8"/>'),
  discard: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M12 8v8M8.5 12.5 12 16l3.5-3.5"/>'),
  soundOn: svg('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
  soundOff: svg('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m23 9-6 6M17 9l6 6"/>'),
  help: svg('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>'),
  menu: svg('<path d="m3 11 9-8 9 8M5 10v10h5v-6h4v6h5V10"/>'),
  speed: svg('<path d="m13 19 9-7-9-7zM2 19l9-7-9-7z"/>'),
  close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  wait: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
};
