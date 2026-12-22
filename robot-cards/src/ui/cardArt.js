/**
 * Рисунки карт: файлы из assets/cards. Имя файла — поле art из data/cards.js,
 * поэтому новой карте достаточно положить туда картинку 4:3.
 */
const files = import.meta.glob('../assets/cards/*.webp', { eager: true, query: '?url', import: 'default' });

const ART = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.split('/').pop().replace('.webp', ''), url]),
);

export const cardArt = (name) => ART[name] ?? '';

/** Загружает все рисунки заранее, чтобы карты не появлялись пустыми. */
export function preloadCardArt() {
  return Promise.all(
    Object.values(ART).map((url) => {
      const image = new Image();
      image.src = url;
      return image.decode().catch(() => {});
    }),
  );
}
