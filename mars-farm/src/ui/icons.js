/** Набор SVG-иконок: одинаково выглядят на любой системе. */
const svg = (body, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;

export const ICONS = {
  coin: svg('<circle cx="12" cy="12" r="9" fill="#ffd166" stroke="#c98f1f"/><circle cx="12" cy="12" r="5.2" stroke="#c98f1f" stroke-width="1.6"/><path d="M12 9.5v5" stroke="#c98f1f"/>'),
  drop: svg('<path d="M12 3s-6.5 7.2-6.5 11.5a6.5 6.5 0 0 0 13 0C18.5 10.2 12 3 12 3z" fill="#5ec8ff" stroke="#2a8fd0"/><path d="M9 15a3 3 0 0 0 2.5 2.8" stroke="#e8f8ff"/>'),
  bolt: svg('<path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" fill="#ffe066" stroke="#d9a400"/>'),
  star: svg('<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z" fill="#c9a8ff" stroke="#8d66d9"/>'),
  sun: svg('<circle cx="12" cy="12" r="4.5" fill="#ffd166" stroke="#ffd166"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" stroke="#ffd166"/>'),
  moon: svg('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="#b9c4ff" stroke="#b9c4ff"/>'),
  wind: svg('<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/>'),
  build: svg('<path d="M14.5 5.5a4 4 0 0 0-5 5L3 17v4h4l6.5-6.5a4 4 0 0 0 5-5L16 12l-4-4z"/>'),
  box: svg('<path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9M7.7 5.2l8.6 4.6"/>'),
  rocket: svg('<path d="M12 2c3 2.2 4.5 5.5 4.5 9L15 17H9l-1.5-6c0-3.5 1.500-6.8 4.500-9z"/><circle cx="12" cy="9.5" r="1.8"/><path d="M7.6 12.5 5 15v4l4-2M16.4 12.5 19 15v4l-4-2M10.5 20.5 12 22l1.500-1.500"/>'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 .9c0 1.8-2.500 2-2.500 3.600"/><path d="M12 17.200v.1"/>'),
  soundOn: svg('<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>'),
  soundOff: svg('<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z"/><path d="m16 9.500 5 5M21 9.500l-5 5"/>'),
  camera: svg('<path d="M3 12a9 9 0 1 0 3-6.700L3 8"/><path d="M3 3v5h5"/><circle cx="12" cy="12" r="2.500"/>'),
  close: svg('<path d="m6 6 12 12M18 6 6 18"/>'),
  lock: svg('<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/>'),
  seed: svg('<path d="M12 21v-8"/><path d="M12 13C12 8.500 8.500 6 4 6c0 4.500 3 7 8 7zM12 11c0-4 3-7 8-7 0 4.500-3 7-8 7z"/>'),
  basket: svg('<path d="M4 10h16l-1.700 9a2 2 0 0 1-2 1.600H7.700a2 2 0 0 1-2-1.600zM8 10l3-6M16 10l-3-6M9.500 14v3M14.500 14v3"/>'),
  stop: svg('<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>'),
  planet: svg('<circle cx="12" cy="12" r="8" fill="#d8603f" stroke="#ffab7d"/><path d="M6 8c3 1 5-1 8 0s3 3 5.500 2.500M5 15c2-.500 4 1.500 7 1s4-2 7-1" stroke="#8c3326" stroke-width="1.6"/><circle cx="9.500" cy="11.500" r="1.400" fill="#8c3326" stroke="none"/>'),
  check: svg('<path d="m5 12.500 4.500 4.500L19 7.500"/>'),
};

export function icon(name, className = '') {
  return `<span class="icon ${className}">${ICONS[name] ?? ''}</span>`;
}
