import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle, PLAYER, ENEMY } from '../src/core/engine.js';
import { CARDS } from '../src/core/cards.js';
import { ROBOTS } from '../src/core/robots.js';
import { EFFECTS } from '../src/core/effects.js';
import { DIFFICULTIES } from '../src/core/config.js';

function setup(seed = 1) {
  const battle = new Battle({ playerRobot: 'titan', enemyRobot: 'vector', seed });
  battle.start();
  return battle;
}

/** Кладёт в руку игрока ровно эти карты и возвращает их. */
function give(battle, ...ids) {
  const cards = ids.map((id) => battle.createCard(id));
  battle.sides[PLAYER].hand = [...cards];
  return cards;
}

/** Число из первой механики карты — чтобы правки баланса не ломали тесты. */
const val = (id, key = 'amount') => CARDS[id].effects[0][key];

const results = (events) => events.filter((e) => e.type === 'play').flatMap((e) => e.results);

test('все карты ссылаются на известные механики, колоды — на известные карты', () => {
  for (const card of Object.values(CARDS)) {
    for (const effect of card.effects) assert.ok(EFFECTS[effect.kind], `${card.id}: ${effect.kind}`);
  }
  for (const robot of Object.values(ROBOTS)) {
    for (const id of Object.keys(robot.deck)) assert.ok(CARDS[id], `${robot.id}: ${id}`);
  }
});

test('начало боя: по 5 карт, намерение соперника по карману', () => {
  const battle = setup();
  assert.equal(battle.phase, PLAYER);
  assert.equal(battle.sides[PLAYER].hand.length, 5);
  assert.equal(battle.sides[ENEMY].hand.length, 5);
  const intent = battle.describeIntent();
  assert.ok(intent.cost <= battle.sides[ENEMY].maxEnergy);
  assert.ok(intent.cards.length > 0);
});

test('щит поглощает урон, бронебой его игнорирует', () => {
  const battle = setup();
  const enemy = battle.sides[ENEMY];
  enemy.shield = 5;
  const [laser, rail] = give(battle, 'laser', 'rail');

  battle.playCard(laser.uid);
  const afterLaser = enemy.maxHp - (val('laser') - 5);
  assert.equal(enemy.shield, 0);
  assert.equal(enemy.hp, afterLaser);

  enemy.shield = 10;
  battle.playCard(rail.uid);
  assert.equal(enemy.shield, 10);
  assert.equal(enemy.hp, afterLaser - val('rail'));
});

test('уклонение гасит только один удар из очереди', () => {
  const battle = setup();
  const enemy = battle.sides[ENEMY];
  enemy.evade = 1;
  const [gatling] = give(battle, 'gatling');
  const hits = results(battle.playCard(gatling.uid));
  assert.deepEqual(hits.map((h) => h.evaded), [true, false, false]);
  assert.equal(enemy.hp, enemy.maxHp - val('gatling') * (val('gatling', 'hits') - 1));
});

test('зеркальный экран возвращает урон за каждый удар', () => {
  const battle = setup();
  const player = battle.sides[PLAYER];
  const enemy = battle.sides[ENEMY];
  enemy.reflect = 4;
  player.shield = 5;
  const [gatling] = give(battle, 'gatling');
  battle.playCard(gatling.uid);
  assert.equal(player.shield, 0);
  assert.equal(player.hp, player.maxHp - (4 * val('gatling', 'hits') - 5));
});

test('таран бьёт тем сильнее, чем толще щит', () => {
  const battle = setup();
  const enemy = battle.sides[ENEMY];
  const [shield, ram] = give(battle, 'shield', 'ram');
  battle.playCard(shield.uid);
  battle.playCard(ram.uid);
  assert.equal(enemy.hp, enemy.maxHp - (val('shield') + val('ram', 'bonus')));
});

test('нельзя сыграть карту без энергии', () => {
  const battle = setup();
  const [plasma, laser] = give(battle, 'plasma', 'laser');
  battle.playCard(plasma.uid);
  assert.equal(battle.sides[PLAYER].energy, 0);
  assert.equal(battle.canPlay(PLAYER, laser.uid), false);
  assert.deepEqual(battle.playCard(laser.uid), []);
});

test('ЭМИ урезает план соперника и показывает новое намерение', () => {
  const battle = setup();
  const enemy = battle.sides[ENEMY];
  enemy.hand = ['rail', 'laser', 'shield'].map((id) => battle.createCard(id));
  enemy.plan = [enemy.hand[0].uid, enemy.hand[1].uid];
  const [emp] = give(battle, 'emp');
  const events = battle.playCard(emp.uid);
  assert.ok(events.some((e) => e.type === 'intent' && e.weakened));
  assert.ok(battle.describeIntent().cost <= 2);

  battle.endTurn();
  // Штраф уже израсходован — в новом раунде соперник снова с полной энергией.
  assert.equal(enemy.energyPenalty, 0);
});

test('щит держится до начала своего следующего хода', () => {
  const battle = setup();
  battle.sides[ENEMY].hand = [];
  battle.sides[ENEMY].plan = [];
  const [shield] = give(battle, 'shield');
  battle.playCard(shield.uid);
  assert.equal(battle.sides[PLAYER].shield, val('shield'));
  battle.endTurn();
  assert.equal(battle.sides[PLAYER].shield, 0);
});

test('победа обрывает оставшиеся удары очереди', () => {
  const battle = setup();
  battle.sides[ENEMY].hp = 3;
  const [rockets] = give(battle, 'rockets');
  const events = battle.playCard(rockets.uid);
  assert.equal(results(events).length, 1);
  assert.equal(battle.winner, PLAYER);
  assert.equal(events.at(-1).type, 'gameOver');
  assert.deepEqual(battle.endTurn(), []);
});

test('перегрузка может стоить боя', () => {
  const battle = setup();
  battle.sides[PLAYER].hp = 2;
  const [overload] = give(battle, 'overload');
  battle.playCard(overload.uid);
  assert.equal(battle.winner, ENEMY);
});

test('пустая колода перемешивается из сброса', () => {
  const battle = setup();
  const player = battle.sides[PLAYER];
  player.discard.push(...player.draw.splice(0));
  player.hand = [];
  const { cards, reshuffled } = battle.drawCards(PLAYER, 5);
  assert.equal(cards.length, 5);
  assert.equal(reshuffled, true);
});

test('одинаковое зерно — одинаковый бой', () => {
  const a = setup(42);
  const b = setup(42);
  assert.deepEqual(a.sides[PLAYER].hand, b.sides[PLAYER].hand);
  assert.deepEqual(a.describeIntent(), b.describeIntent());
});

test('в каждом новом раунде соперник планирует с полной энергией', () => {
  const battle = setup(7);
  for (let i = 0; i < 4 && battle.phase === PLAYER; i++) {
    battle.sides[PLAYER].hp = battle.sides[PLAYER].maxHp;
    battle.endTurn();
    assert.ok(battle.describeIntent().cost >= 2, `раунд ${battle.round}`);
  }
});

test('сложность меняет запас прочности соперника', () => {
  const easy = new Battle({ playerRobot: 'titan', enemyRobot: 'volt', seed: 1, difficulty: 'easy' });
  const hard = new Battle({ playerRobot: 'titan', enemyRobot: 'volt', seed: 1, difficulty: 'hard' });
  assert.equal(easy.sides[ENEMY].maxHp, Math.round(ROBOTS.volt.hp * DIFFICULTIES.easy.enemyHp));
  assert.ok(hard.sides[ENEMY].maxHp > easy.sides[ENEMY].maxHp);
});

test('два ЭМИ-импульса отнимают не больше одной энергии', () => {
  const battle = setup();
  const [a, b] = give(battle, 'emp', 'emp');
  battle.playCard(a.uid);
  battle.playCard(b.uid);
  assert.equal(battle.sides[ENEMY].energyPenalty, 1);
});
