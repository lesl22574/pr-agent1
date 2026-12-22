/**
 * Места боёв. Форма мира общая, меняются только цвета и настроение,
 * поэтому новая арена — это просто новая палитра.
 *
 * sky     — цвета неба от горизонта к зениту;
 * sun     — цвет светила, размер и положение: угол вбок и высота (в градусах);
 * storm   — далёкие зарницы (0 — нет);
 * plant, crystal — растения и светящиеся кристаллы, цветные акценты;
 * embers  — цвет частиц, парящих в воздухе.
 */
export const ARENAS = {
  sunset: {
    name: 'Закатная пустошь',
    sky: ['#ffe0a8', '#ffa878', '#c4658a', '#43387c'],
    sun: { color: '#fff0c4', glow: '#ffb36b', size: 11, azimuth: 17, elevation: 4.6 },
    stars: 0.25,
    storm: 0,
    fog: { color: '#f0a184', near: 30, far: 175 },
    ambient: { sky: '#c4a8e6', ground: '#9a5a55', intensity: 1.35 },
    key: { color: '#ffe6cc', intensity: 2.6 },
    rim: { color: '#ff9a68', intensity: 2.2 },
    ground: '#d99a78',
    rock: '#8d5a80',
    cliff: '#8a4c80',
    cloud: '#ffcdb4',
    plant: '#3d9484',
    crystal: '#5fd9cf',
    embers: '#ffe3b0',
  },
  twilight: {
    name: 'Грозовое плато',
    sky: ['#cfe3f7', '#86a4e4', '#4552a6', '#161c4e'],
    sun: { color: '#f2f7ff', glow: '#a9c8ff', size: 7.5, azimuth: 16, elevation: 6.4 },
    stars: 1,
    storm: 1,
    fog: { color: '#8ba3dc', near: 28, far: 170 },
    ambient: { sky: '#a3b6f0', ground: '#46508c', intensity: 1.35 },
    key: { color: '#e9efff', intensity: 2.3 },
    rim: { color: '#8fbcff', intensity: 2.6 },
    ground: '#7c93b8',
    rock: '#59579c',
    cliff: '#4c4796',
    cloud: '#a4b3e6',
    plant: '#2f8f9c',
    crystal: '#ffd86b',
    embers: '#d6e6ff',
  },
  ember: {
    name: 'Кузница титанов',
    sky: ['#ffb95a', '#ef5f45', '#7d2456', '#1f1238'],
    sun: { color: '#ffdf8f', glow: '#ff7440', size: 17, azimuth: 17, elevation: 3.4 },
    stars: 0.6,
    storm: 0,
    fog: { color: '#b84a55', near: 26, far: 165 },
    ambient: { sky: '#b489cc', ground: '#6a3350', intensity: 1.35 },
    key: { color: '#ffdcbc', intensity: 2.4 },
    rim: { color: '#ff6a40', intensity: 2.6 },
    ground: '#7d4f6b',
    rock: '#553059',
    cliff: '#4d2753',
    cloud: '#e07a63',
    plant: '#3f6f7a',
    crystal: '#ff8a3c',
    embers: '#ffa352',
  },
};
