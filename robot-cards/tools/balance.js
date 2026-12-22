/**
 * Проверка баланса: бот проходит кампанию много раз и считает победы.
 *
 *   npm run balance            — 600 прохождений
 *   npm run balance -- 3000    — точнее, но дольше
 *
 * Бот играет как осторожный новичок: сначала прикрывается от плана соперника,
 * остаток энергии тратит на атаку. Живой игрок обычно справляется лучше.
 */
import { Battle } from '../src/core/battle.js';
import { createRng, sample } from '../src/core/rng.js';
import { RULES } from '../src/config.js';
import { CAMPAIGN, PLAYER, REWARDS } from '../src/data/campaign.js';

const RUNS = Number(process.argv[2]) || 600;
/** Такую потерю прочности за ход бот считает терпимой. */
const CALM_LOSS = 4;

const attackValue = (battle, card) =>
  card.effects
    .filter((effect) => effect.type === 'damage')
    .reduce((sum, { amount, hits = 1 }) => sum + battle.playerPower(amount) * hits, 0);

/** Насколько карта защиты уменьшит потери. Проверяется на копии состояния. */
function chooseCard(battle) {
  const options = battle.player.hand.filter((card) => battle.canPlay(card.uid).ok);
  if (options.length === 0) return null;

  const attacks = options.filter((card) => card.type === 'attack');
  const defenses = options.filter((card) => card.type === 'defense');
  const byPower = (a, b) => attackValue(battle, b) / (b.cost + 0.5) - attackValue(battle, a) / (a.cost + 0.5);
  attacks.sort(byPower);

  const reach = battle.opponent.hp + battle.opponent.shield;
  const finisher = attacks.find((card) => attackValue(battle, card) >= reach);
  if (finisher) return finisher;

  const { playerLoss } = battle.forecast();
  if (playerLoss > CALM_LOSS && defenses.length > 0) {
    const size = (card) => card.effects.reduce((sum, effect) => sum + (effect.type === 'evade' ? 6 : effect.amount), 0);
    return defenses.sort((a, b) => size(b) / (b.cost + 0.5) - size(a) / (a.cost + 0.5))[0];
  }
  return attacks[0] ?? defenses[0];
}

function fight(deck, stage, seed) {
  const battle = new Battle({ player: { ...PLAYER, deck }, opponent: stage, seed });
  battle.start();
  while (!battle.winner && battle.round < 60) {
    for (let card = chooseCard(battle); card; card = chooseCard(battle)) battle.play(card.uid);
    battle.endTurn();
  }
  return battle;
}

const stats = CAMPAIGN.map(() => ({ fights: 0, wins: 0, rounds: 0, hpLeft: 0 }));
let completed = 0;

for (let run = 0; run < RUNS; run++) {
  const rng = createRng(run + 1);
  const deck = [...PLAYER.deck];

  for (const [index, stage] of CAMPAIGN.entries()) {
    const battle = fight(deck, stage, run * 31 + index);
    const stat = stats[index];
    stat.fights += 1;
    stat.rounds += battle.round;
    if (battle.winner !== 'player') break;

    stat.wins += 1;
    stat.hpLeft += battle.player.hp;
    deck.push(sample(REWARDS, RULES.rewardChoices, rng)[0]);
    if (index === CAMPAIGN.length - 1) completed += 1;
  }
}

console.table(
  Object.fromEntries(
    stats.map((stat, index) => [
      `Бой ${index + 1}: ${CAMPAIGN[index].robot}`,
      {
        'победы, %': Math.round((stat.wins / stat.fights) * 100),
        'ходов в среднем': (stat.rounds / stat.fights).toFixed(1),
        'прочность в конце': (stat.hpLeft / Math.max(1, stat.wins)).toFixed(1),
      },
    ]),
  ),
);
console.log(`Кампания пройдена целиком: ${Math.round((completed / RUNS) * 100)}% из ${RUNS}`);
