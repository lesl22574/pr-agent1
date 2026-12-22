/**
 * Цепочка целей. Выполняются по порядку.
 * Типы целей:
 *   plant | water | harvest | sell | order | clear — счётчик событий (count, опционально cropId)
 *   level   — достичь уровня (level)
 *   upgrade — построить улучшение (id, level)
 *   earn    — заработать всего (count)
 */
export const QUESTS = [
  {
    id: 'first-seeds',
    title: 'Первые семена',
    text: 'Посадите 3 растения: выберите семена внизу и кликните по грядке',
    goal: { type: 'plant', count: 3 },
    reward: { credits: 15 },
  },
  {
    id: 'water',
    title: 'Живая вода',
    text: 'Полейте 3 грядки — кликните по посаженным растениям',
    goal: { type: 'water', count: 3 },
    reward: { credits: 15, water: 10 },
  },
  {
    id: 'harvest',
    title: 'Первый урожай',
    text: 'Соберите урожай с 3 грядок',
    goal: { type: 'harvest', count: 3 },
    reward: { credits: 25, xp: 10 },
  },
  {
    id: 'sell',
    title: 'Привет, Земля!',
    text: 'Откройте «Склад» и продайте урожай',
    goal: { type: 'sell', count: 1 },
    reward: { credits: 30 },
  },
  {
    id: 'clear',
    title: 'Новая грядка',
    text: 'Расчистите ещё один участок внутри купола',
    goal: { type: 'clear', count: 1 },
    reward: { credits: 30, xp: 10 },
  },
  {
    id: 'solar',
    title: 'Сила Солнца',
    text: 'Откройте «Стройку» и улучшите солнечные панели',
    goal: { type: 'upgrade', id: 'solar', level: 2 },
    reward: { credits: 50 },
  },
  {
    id: 'order',
    title: 'Заказ с Земли',
    text: 'Соберите груз по заказу и отправьте ракету',
    goal: { type: 'order', count: 1 },
    reward: { credits: 60, xp: 20 },
  },
  {
    id: 'level3',
    title: 'Опытный агроном',
    text: 'Достигните 3 уровня',
    goal: { type: 'level', level: 3 },
    reward: { credits: 80 },
  },
  {
    id: 'drone',
    title: 'Верный помощник',
    text: 'Постройте дрона-поливальщика',
    goal: { type: 'upgrade', id: 'waterDrone', level: 1 },
    reward: { credits: 100 },
  },
  {
    id: 'tomato',
    title: 'Томатный сад',
    text: 'Соберите 10 томатов',
    goal: { type: 'harvest', cropId: 'tomato', count: 10 },
    reward: { credits: 150, xp: 40 },
  },
  {
    id: 'glow',
    title: 'Свет в ночи',
    text: 'Вырастите светогриб',
    goal: { type: 'harvest', cropId: 'glowshroom', count: 1 },
    reward: { credits: 300, xp: 50 },
  },
  {
    id: 'rich',
    title: 'Колония процветает',
    text: 'Заработайте на урожае 5000 кредитов',
    goal: { type: 'earn', count: 5000 },
    reward: { credits: 500, xp: 100 },
  },
];
