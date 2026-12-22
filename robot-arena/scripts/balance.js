/**
 * Симулятор баланса: ИИ против ИИ по всем парам роботов.
 * Запуск: npm run balance
 */
import { Battle } from '../src/game/engine.js';
import { planTurn } from '../src/game/ai.js';
import { ROBOTS, ROBOT_IDS } from '../src/game/robots.js';

const GAMES = Number(process.argv[2] ?? 2000);

function playOut(playerId, enemyId, seed) {
  const battle = new Battle({ playerId, enemyId, seed });
  battle.start();
  while (!battle.over && battle.turn < 100) {
    const side = battle.active;
    for (const uid of planTurn(battle, side)) {
      if (battle.over) break;
      battle.play(side, uid);
    }
    battle.endTurn();
  }
  return battle;
}

console.log(`Партий на пару: ${GAMES}. «Первый» — кто ходит первым.\n`);
for (const a of ROBOT_IDS) {
  for (const b of ROBOT_IDS) {
    let wins = 0;
    let turns = 0;
    for (let seed = 1; seed <= GAMES; seed += 1) {
      const battle = playOut(a, b, seed);
      if (battle.winner === 'player') wins += 1;
      turns += battle.turn;
    }
    const rate = ((wins / GAMES) * 100).toFixed(1).padStart(5);
    console.log(
      `${ROBOTS[a].name.padEnd(7)} (первый) vs ${ROBOTS[b].name.padEnd(7)}: побед ${rate}%, ходов в среднем ${(turns / GAMES).toFixed(1)}`,
    );
  }
}
