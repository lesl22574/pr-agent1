import { restoreState } from '../sim/state.js';

const SAVE_KEY = 'mars-farm/save';
const SETTINGS_KEY = 'mars-farm/settings';

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null; // хранилище закрыто (например, приватное окно) — играем без сохранения
  }
};

const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* см. выше */
  }
};

export const saveGame = (state) => write(SAVE_KEY, { state, savedAt: Date.now() });

/** @returns {{ state: object, awaySeconds: number } | null} */
export function loadGame() {
  const save = read(SAVE_KEY);
  const state = restoreState(save?.state);
  if (!state) return null;
  return { state, awaySeconds: Math.max(0, (Date.now() - save.savedAt) / 1000) };
}

export function clearGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* см. выше */
  }
}

const DEFAULT_SETTINGS = { sound: true, music: true, quality: 'auto' };

export const loadSettings = () => ({ ...DEFAULT_SETTINGS, ...read(SETTINGS_KEY) });
export const saveSettings = (settings) => write(SETTINGS_KEY, settings);
