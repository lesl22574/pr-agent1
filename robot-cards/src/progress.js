/**
 * Сохранение кампании в браузере: номер боя и колода.
 * Если хранилище недоступно, игра просто начинается сначала.
 */
const KEY = 'steel-deck-progress';

export function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved?.fight > 0 && Array.isArray(saved.deck) ? saved : null;
  } catch {
    return null;
  }
}

export function saveProgress(progress) {
  try {
    if (progress) localStorage.setItem(KEY, JSON.stringify(progress));
    else localStorage.removeItem(KEY);
  } catch {
    // Без сохранения играть тоже можно.
  }
}
