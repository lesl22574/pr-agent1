/**
 * Роботы. Каждый собран из готовых частей (папка robots/parts), поэтому нового
 * можно получить, просто выбрав другое сочетание и цвета.
 *
 * colors: main — основной, light — светлые панели, trim — акценты,
 *         dark — суставы и ниши, metal — механизмы, glow — свечение.
 * parts:  weapon — рука, обращённая к зрителю, hand — вторая рука.
 */
export const ROBOTS = {
  spark: {
    name: 'Искра',
    about: 'Ваш робот',
    scale: 1,
    colors: {
      main: '#12a89f',
      light: '#fff0d6',
      trim: '#ff9436',
      dark: '#2f2a55',
      metal: '#9a96c4',
      glow: '#6ff3ff',
    },
    parts: {
      head: 'visor',
      torso: 'hero',
      weaponShoulder: 'round',
      handShoulder: 'launcher',
      weapon: 'cannon',
      hand: 'fist',
      legs: 'standard',
    },
  },

  cadet: {
    name: 'Кадет',
    about: 'Первый день на арене',
    scale: 1.12,
    colors: {
      main: '#ffbe2e',
      light: '#fff3dc',
      trim: '#ff6f3c',
      dark: '#332c57',
      metal: '#a6a3c9',
      glow: '#9dff6a',
    },
    parts: {
      head: 'dome',
      torso: 'barrel',
      weaponShoulder: 'cap',
      handShoulder: 'cap',
      weapon: 'blaster',
      hand: 'claw',
      legs: 'stubby',
    },
  },

  storm: {
    name: 'Гроза',
    about: 'Быстрее молнии',
    scale: 1,
    colors: {
      main: '#3d5bff',
      light: '#f3f1ff',
      trim: '#ffd23f',
      dark: '#231f4d',
      metal: '#9fa9e0',
      glow: '#ffe95c',
    },
    parts: {
      head: 'crest',
      torso: 'slim',
      weaponShoulder: 'coil',
      handShoulder: 'coil',
      weapon: 'prongs',
      hand: 'fin',
      legs: 'slim',
    },
  },

  titan: {
    name: 'Титан',
    about: 'Чемпион кузницы',
    scale: 1.12,
    colors: {
      main: '#d6303f',
      light: '#ffe9c9',
      trim: '#ffb52e',
      dark: '#2a2146',
      metal: '#8b83ad',
      glow: '#ffa03a',
    },
    parts: {
      head: 'horned',
      torso: 'furnace',
      weaponShoulder: 'slab',
      handShoulder: 'slab',
      weapon: 'barrels',
      hand: 'hammer',
      legs: 'heavy',
    },
  },
};
