/**
 * Симуляция боёв «ИИ против ИИ» — чтобы проверять баланс после правок карт.
 * Запуск: npm run balance
 */
import { Battle, PLAYER } from '../src/core/engine.js';
import { ROBOTS } from '../src/core/robots.js';
import { planTurn } from '../src/core/ai.js';

const GAMES = Number(process.argv[2]) || 400;
const DIFFICULTY = process.argv[3] || 'normal';
const ids = Object.keys(ROBOTS);

function simulate(a, b, seed) {
  const battle = new Battle({ playerRobot: a, enemyRobot: b, seed, difficulty: DIFFICULTY });
  battle.start();
  while (battle.phase !== 'over' && battle.round < 60) {
    let plan = planTurn(battle, PLAYER);
    while (plan.length && battle.phase === PLAYER) {
      battle.playCard(plan[0]);
      plan = planTurn(battle, PLAYER);
    }
    if (battle.phase === PLAYER) battle.endTurn();
  }
  return battle;
}

console.log(`Боёв на пару: ${GAMES}, сложность: ${DIFFICULTY}. Строка — робот игрока (ходит первым).`);
console.log('Человек видит намерение соперника и играет сильнее этого ИИ.\n');
for (const a of ids) {
  const row = [];
  for (const b of ids) {
    let wins = 0;
    let rounds = 0;
    for (let i = 0; i < GAMES; i++) {
      const battle = simulate(a, b, i * 7919 + 13);
      if (battle.winner === PLAYER) wins++;
      rounds += battle.round;
    }
    row.push(`${b}: ${String(Math.round((wins / GAMES) * 100)).padStart(3)}% (${(rounds / GAMES).toFixed(1)} р.)`);
  }
  console.log(`${a.padEnd(7)} → ${row.join(' | ')}`);
}
