import { createInitialState, normalizeState } from './state.js';

const KEY = 'mars-farm.save';

/** localStorage может быть закрыт настройками браузера — тогда играем без сохранения. */
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadState(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(KEY);
    return raw ? normalizeState(JSON.parse(raw)) : createInitialState();
  } catch {
    return createInitialState();
  }
}

export function saveState(state, storage = defaultStorage()) {
  try {
    storage?.setItem(KEY, JSON.stringify(state));
  } catch {
    /* место в хранилище кончилось — пропускаем это автосохранение */
  }
}

export function clearSave(storage = defaultStorage()) {
  try {
    storage?.removeItem(KEY);
  } catch {
    /* хранилище недоступно */
  }
}
