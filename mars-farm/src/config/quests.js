/**
 * Цели идут по порядку и мягко знакомят с игрой. Есть два вида:
 *
 *   event + match + count   считаем события логики (список — в sim/Simulation.js);
 *                           amount — поле события, если считать нужно количество, а не разы
 *   current(state) + count  смотрим прямо на состояние игры
 *
 * focus — на что мягко указать в интерфейсе: 'beds' | 'orders' | 'build' | 'life'
 */
const built = (state, type) =>
  Object.values(state.buildings).filter((b) => b.type === type).length;

export const QUESTS = [
  {
    title: 'Посадите салат',
    hint: 'Выберите семена внизу и нажмите на пустые грядки. Можно провести сразу по нескольким.',
    event: 'plant',
    match: { cropId: 'salad' },
    count: 3,
    reward: 10,
    focus: 'beds',
  },
  {
    title: 'Соберите урожай',
    hint: 'Над спелой грядкой появляется золотая метка. Нажмите на неё.',
    event: 'harvest',
    count: 3,
    reward: 12,
    focus: 'beds',
  },
  {
    title: 'Отправьте заказ',
    hint: 'Откройте «Заказы» и отправьте ракету станции «Заря».',
    event: 'order:done',
    count: 1,
    reward: 20,
    focus: 'orders',
  },
  {
    title: 'Полейте грядки',
    hint: 'Светлая земля и капля над грядкой: растению пора пить.',
    event: 'water',
    match: { by: 'farmer' },
    count: 3,
    reward: 15,
    focus: 'beds',
  },
  {
    title: 'Дождитесь первых ростков',
    hint: 'Каждый сбор и каждый заказ добавляют озеленения.',
    current: (state) => state.stage,
    count: 1,
    reward: 40,
    focus: 'life',
  },
  {
    title: 'Добавьте солнечные панели',
    hint: 'Нажмите на свободную площадку с плюсом рядом с куполом.',
    current: (state) => built(state, 'solar') - 1,
    count: 1,
    reward: 40,
    focus: 'build',
  },
  {
    title: 'Выполните 3 заказа',
    hint: 'Заказы выгоднее продажи со склада.',
    event: 'order:done',
    count: 3,
    reward: 60,
    focus: 'orders',
  },
  {
    title: 'Постройте второй купол',
    hint: 'Большая площадка слева от первого купола уже ждёт.',
    current: (state) => built(state, 'dome') - 1,
    count: 1,
    reward: 80,
    focus: 'build',
  },
  {
    title: 'Поселите в куполе дрона',
    hint: 'Нажмите на купол и улучшите его: дрон возьмёт полив на себя.',
    current: (state) =>
      Object.values(state.buildings).some((b) => b.type === 'dome' && b.level >= 2) ? 1 : 0,
    count: 1,
    reward: 80,
    focus: 'build',
  },
  {
    title: 'Растопите озеро',
    hint: 'Лёд в кратере растает на этапе «Талая вода».',
    current: (state) => state.stage,
    count: 4,
    reward: 120,
    focus: 'life',
  },
  {
    title: 'Соберите 10 тыкв',
    hint: 'Тыквы открываются на этапе «Цветущая долина».',
    event: 'harvest',
    match: { cropId: 'pumpkin' },
    amount: 'amount',
    count: 10,
    reward: 200,
    focus: 'beds',
  },
  {
    title: 'Озелените планету',
    hint: 'Последний этап озеленения — «Зеленая планета».',
    current: (state) => state.stage,
    count: 7,
    reward: 500,
    focus: 'life',
  },
];
