/**
 * Культуры. Чтобы добавить новую, допишите объект в этот список —
 * она появится в панели семян, заказах с Земли и на грядках.
 *
 * look.shape выбирает 3D-модель (см. src/world/models/crops.js):
 *   'root' | 'carrot' | 'bush' | 'berry' | 'stalk' | 'gourd' | 'mushroom'
 */
export const CROPS = [
  {
    id: 'potato',
    name: 'Картофель',
    level: 1,
    seedCost: 5,
    sellPrice: 12,
    growTime: 24,
    waterings: 1,
    xp: 4,
    about: 'Классика марсианской фермы',
    look: { shape: 'root', leaf: '#5cab47', fruit: '#d8a666', accent: '#f7f1ff' },
  },
  {
    id: 'carrot',
    name: 'Морковь',
    level: 1,
    seedCost: 10,
    sellPrice: 24,
    growTime: 40,
    waterings: 1,
    xp: 6,
    about: 'Хрустящая и яркая',
    look: { shape: 'carrot', leaf: '#6fc649', fruit: '#ff8a2b' },
  },
  {
    id: 'tomato',
    name: 'Томат',
    level: 2,
    seedCost: 18,
    sellPrice: 46,
    growTime: 60,
    waterings: 2,
    xp: 10,
    about: 'Сочные красные плоды',
    look: { shape: 'bush', leaf: '#3f9c46', fruit: '#ee4132' },
  },
  {
    id: 'strawberry',
    name: 'Клубника',
    level: 3,
    seedCost: 30,
    sellPrice: 78,
    growTime: 80,
    waterings: 2,
    xp: 15,
    about: 'Сладость для всей колонии',
    look: { shape: 'berry', leaf: '#46a84d', fruit: '#ff3356', accent: '#ffffff' },
  },
  {
    id: 'corn',
    name: 'Кукуруза',
    level: 4,
    seedCost: 40,
    sellPrice: 112,
    growTime: 100,
    waterings: 2,
    xp: 20,
    about: 'Высокие золотые початки',
    look: { shape: 'stalk', leaf: '#7fc243', fruit: '#ffd23a' },
  },
  {
    id: 'pumpkin',
    name: 'Тыква',
    level: 5,
    seedCost: 60,
    sellPrice: 175,
    growTime: 130,
    waterings: 3,
    xp: 28,
    about: 'Большая, рыжая, праздничная',
    look: { shape: 'gourd', leaf: '#4c9c3f', fruit: '#ff8f1f', accent: '#7c5b2a' },
  },
  {
    id: 'glowshroom',
    name: 'Светогриб',
    level: 6,
    seedCost: 80,
    sellPrice: 250,
    growTime: 140,
    waterings: 1,
    xp: 40,
    /** Ночью растёт быстрее. */
    nightBoost: 1.7,
    about: 'Светится в темноте, ночью растёт быстрее',
    look: { shape: 'mushroom', leaf: '#cfc4ff', fruit: '#4ff3ff', accent: '#c57bff' },
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((crop) => [crop.id, crop]));
