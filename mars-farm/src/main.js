import { Game } from './game/Game.js';

// Точка входа: создаём игру на канвасе #scene.
const canvas = document.getElementById('scene');
const game = new Game(canvas);

// Удобно для отладки в консоли браузера.
window.__game = game;
