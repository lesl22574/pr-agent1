/**
 * Постройки. Ключ — это id; по нему же ищется 3D-модель в models/buildings.js.
 *
 * plot    — тип площадки: 'dome' (большая), 'module' (малая), 'coop' (курятник), 'pen' (коровник),
 *           'lab' (лаборатория), 'kitchen' (кухня), 'sheep' (овчарня). Особые постройки строятся только на своих площадках,
 *           чтобы их не застроили по ошибке.
 * stage   — этап озеленения, на котором открывается
 * levels  — уровни по порядку; price — цена постройки или улучшения до этого уровня,
 *           effects — итоговое действие здания на этом уровне
 *
 * Доступные effects:
 *   solar       выработка энергии при ярком солнце, в секунду
 *   power       постоянный расход энергии, в секунду
 *   nightPower  дополнительный расход в темноте, в секунду
 *   water       добыча воды, в секунду
 *   energyCap, waterCap   прибавка к вместимости
 *   orderSlots, rewardBonus   дополнительные заказы и надбавка к награде
 *   beds, growth, autoWater   грядки, ускорение роста и автополив (для куполов)
 *   wind        выработка энергии ночью, в секунду
 *   output      товаров в минуту (курятник, коровник, овчарня), см. config/animals.js
 *   pollinate   ускорение роста опыляемых культур
 *   compost     ускорение роста всех грядок
 *   sellBonus   надбавка к продажам
 *   dishBonus   надбавка к цене блюд (кухня)
 *   yieldBonus  надбавка к урожаю с каждой грядки
 */
export const BUILDINGS = {
  dome: {
    name: 'Купол-теплица',
    note: 'Девять грядок в тепле и под стеклом.',
    plot: 'dome',
    stage: 1,
    levels: [
      { price: 220, text: '9 грядок', effects: { beds: 9, growth: 1, power: 0.14, nightPower: 0.2 } },
      {
        price: 180,
        text: 'Дрон сам поливает грядки',
        effects: { beds: 9, growth: 1, autoWater: true, power: 0.2, nightPower: 0.2 },
      },
      {
        price: 420,
        text: 'Лампы роста: урожай зреет на 35% быстрее',
        effects: { beds: 9, growth: 1.35, autoWater: true, power: 0.26, nightPower: 0.28 },
      },
    ],
  },
  solar: {
    name: 'Солнечные панели',
    note: 'Поворачиваются за солнцем и заряжают батареи днём.',
    plot: 'module',
    stage: 0,
    levels: [
      { price: 55, text: '+1,8 энергии в секунду днём', effects: { solar: 1.8 } },
      { price: 90, text: '+3,2 энергии в секунду днём', effects: { solar: 3.2 } },
      { price: 160, text: '+5 энергии в секунду днём', effects: { solar: 5 } },
    ],
  },
  drill: {
    name: 'Ледобур',
    note: 'Достаёт подземный лёд и превращает его в воду.',
    plot: 'module',
    stage: 0,
    levels: [
      { price: 80, text: '+0,32 воды в секунду', effects: { water: 0.32, power: 0.35 } },
      { price: 120, text: '+0,6 воды в секунду', effects: { water: 0.6, power: 0.55 } },
      { price: 210, text: '+1 вода в секунду', effects: { water: 1, power: 0.8 } },
    ],
  },
  battery: {
    name: 'Аккумуляторы',
    note: 'Хранят солнечный день для тёплой ночи.',
    plot: 'module',
    stage: 1,
    levels: [
      { price: 70, text: '+60 к запасу энергии', effects: { energyCap: 60 } },
      { price: 110, text: '+140 к запасу энергии', effects: { energyCap: 140 } },
      { price: 180, text: '+260 к запасу энергии', effects: { energyCap: 260 } },
    ],
  },
  tank: {
    name: 'Водный бак',
    note: 'Держит запас воды для больших посадок.',
    plot: 'module',
    stage: 1,
    levels: [
      { price: 60, text: '+40 к запасу воды', effects: { waterCap: 40 } },
      { price: 95, text: '+90 к запасу воды', effects: { waterCap: 90 } },
      { price: 160, text: '+170 к запасу воды', effects: { waterCap: 170 } },
    ],
  },
  antenna: {
    name: 'Антенна связи',
    note: 'Рассказывает о ферме всем поселениям.',
    plot: 'module',
    stage: 2,
    levels: [
      { price: 140, text: 'Ещё 1 заказ и +10% к наградам', effects: { orderSlots: 1, rewardBonus: 0.1, power: 0.1 } },
      { price: 200, text: 'Ещё 1 заказ и +20% к наградам', effects: { orderSlots: 1, rewardBonus: 0.2, power: 0.14 } },
      { price: 320, text: 'Ещё 1 заказ и +35% к наградам', effects: { orderSlots: 1, rewardBonus: 0.35, power: 0.2 } },
    ],
  },
  condenser: {
    name: 'Конденсатор воды',
    note: 'Собирает воду из марсианского воздуха.',
    plot: 'module',
    stage: 3,
    levels: [
      { price: 90, text: 'Добывает воду', effects: { water: 0.5, power: 0.1 } },
      { price: 200, text: 'Вдвое больше воды', effects: { water: 1.0, power: 0.14 } },
      { price: 420, text: 'Много воды для всей фермы', effects: { water: 1.6, power: 0.18 } },
    ],
  },
  compost: {
    name: 'Компостер',
    note: 'Превращает остатки урожая в удобрение для всех грядок.',
    plot: 'module',
    stage: 3,
    levels: [
      { price: 120, text: 'Рост грядок +10%', effects: { compost: 0.1, power: 0.05 } },
      { price: 260, text: 'Рост грядок +18%', effects: { compost: 0.18, power: 0.06 } },
      { price: 500, text: 'Рост грядок +25%', effects: { compost: 0.25, power: 0.08 } },
    ],
  },
  wind: {
    name: 'Ветрогенератор',
    note: 'Ловит ветер и даёт энергию ночью.',
    plot: 'module',
    stage: 3,
    levels: [
      { price: 110, text: 'Энергия ночью', effects: { wind: 0.8, power: 0.04 } },
      { price: 230, text: 'Энергия ночью +100%', effects: { wind: 1.6, power: 0.05 } },
      { price: 420, text: 'Энергия ночью +225%', effects: { wind: 2.6, power: 0.06 } },
    ],
  },
  coop: {
    name: 'Курятник',
    note: 'Куры несут яйца. Яйца можно продать, отдать в заказ или сварить в блюдо.',
    plot: 'coop',
    stage: 3,
    levels: [
      { price: 150, text: '1 яйцо в минуту', effects: { output: 1, power: 0.04 } },
      { price: 300, text: '3 яйца в минуту', effects: { output: 3, power: 0.05 } },
      { price: 550, text: '5 яиц в минуту', effects: { output: 5, power: 0.06 } },
    ],
  },
  beehive: {
    name: 'Ульи',
    note: 'Пчёлы опыляют огурцы, клубнику, подсолнухи и другие культуры.',
    plot: 'module',
    stage: 4,
    levels: [
      { price: 180, text: 'Опылители: рост +15%', effects: { pollinate: 0.15, power: 0.02 } },
      { price: 360, text: 'Опылители: рост +25%', effects: { pollinate: 0.25, power: 0.03 } },
      { price: 640, text: 'Опылители: рост +35%', effects: { pollinate: 0.35, power: 0.04 } },
    ],
  },
  lab: {
    name: 'Лаборатория',
    note: 'Учёные подсказывают, как выгоднее продавать урожай. Здесь изучают рецепты блюд.',
    plot: 'lab',
    stage: 4,
    levels: [
      { price: 300, text: 'Продажи +5%', effects: { sellBonus: 0.05, power: 0.2 } },
      { price: 600, text: 'Продажи +10%', effects: { sellBonus: 0.1, power: 0.24 } },
      { price: 1000, text: 'Продажи +15%', effects: { sellBonus: 0.15, power: 0.28 } },
    ],
  },
  cowPen: {
    name: 'Коровник',
    note: 'Коровы дают молоко: его можно продать, отдать в заказ или сварить в блюдо.',
    plot: 'pen',
    stage: 5,
    levels: [
      { price: 220, text: 'Молоко: 6 в минуту', effects: { output: 6, power: 0.04 } },
      { price: 440, text: 'Молоко: 12 в минуту', effects: { output: 12, power: 0.05 } },
      { price: 800, text: 'Молоко: 20 в минуту', effects: { output: 20, power: 0.06 } },
    ],
  },
  sheepPen: {
    name: 'Овчарня',
    note: 'Овцы дают шерсть.',
    plot: 'sheep',
    stage: 5,
    levels: [
      { price: 200, text: 'Шерсть: 5 в минуту', effects: { output: 5, power: 0.04 } },
      { price: 400, text: 'Шерсть: 10 в минуту', effects: { output: 10, power: 0.05 } },
      { price: 750, text: 'Шерсть: 18 в минуту', effects: { output: 18, power: 0.06 } },
    ],
  },
  greenhouse: {
    name: 'Вертикальная теплица',
    note: 'Ярусы зелени на небольшой площадке: с каждой грядки собирается чуть больше.',
    plot: 'module',
    stage: 5,
    levels: [
      { price: 260, text: 'Урожай +5%', effects: { yieldBonus: 0.05, power: 0.1 } },
      { price: 520, text: 'Урожай +10%', effects: { yieldBonus: 0.1, power: 0.12 } },
      { price: 900, text: 'Урожай +15%', effects: { yieldBonus: 0.15, power: 0.14 } },
    ],
  },
  kitchen: {
    name: 'Кухня',
    note: 'Готовит блюда из урожая: ингредиенты со склада, блюдо продаётся дороже.',
    plot: 'kitchen',
    stage: 4,
    levels: [
      { price: 380, text: 'Блюда дороже на 10%', effects: { dishBonus: 0.1, power: 0.2 } },
      { price: 760, text: 'Блюда дороже на 20%', effects: { dishBonus: 0.2, power: 0.24 } },
      { price: 1200, text: 'Блюда дороже на 30%', effects: { dishBonus: 0.3, power: 0.28 } },
    ],
  },
};

export const BUILDING_IDS = Object.keys(BUILDINGS);
