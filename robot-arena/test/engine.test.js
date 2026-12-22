import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, damageFighter } from '../src/game/engine.js';
import { planTurn } from '../src/game/ai.js';
import { CARDS, describeCard } from '../src/game/cards.js';
import { ROBOTS, ROBOT_IDS } from '../src/game/robots.js';
import { RULES } from '../src/game/rules.js';

let uid = 1000;
const card = (id) => ({ uid: (uid += 1), id });

function newBattle(overrides = {}) {
  const battle = new Battle({ playerId: 'volt', enemyId: 'titan', seed: 7, ...overrides });
  battle.start();
  return battle;
}

/** Бой с полной энергией — чтобы проверять дорогие карты в первый же ход. */
function fullEnergyBattle(overrides) {
  const battle = newBattle(overrides);
  battle.fighter('player').energy = RULES.energyPerTurn;
  return battle;
}

/** Даёт стороне конкретную руку для проверки. */
function setHand(battle, side, ids) {
  const hand = ids.map(card);
  battle.fighter(side).hand = hand;
  return hand;
}

test('колоды роботов ссылаются только на существующие карты', () => {
  for (const robot of Object.values(ROBOTS)) {
    for (const id of Object.keys(robot.deck)) assert.ok(CARDS[id], `${robot.name}: ${id}`);
  }
});

test('у каждой карты есть понятное описание', () => {
  for (const def of Object.values(CARDS)) assert.ok(describeCard(def).length > 0, def.name);
});

test('в начале боя у обеих сторон полная рука и энергия игрока', () => {
  const battle = newBattle();
  assert.equal(battle.fighter('player').hand.length, RULES.handSize);
  assert.equal(battle.fighter('enemy').hand.length, RULES.handSize);
  assert.equal(battle.fighter('player').energy, RULES.openingEnergy);
  battle.endTurn();
  assert.equal(battle.fighter('enemy').energy, RULES.energyPerTurn);
});

test('щит поглощает урон, бронебур проходит сквозь него', () => {
  const battle = fullEnergyBattle();
  const enemy = battle.fighter('enemy');
  const [laser] = setHand(battle, 'player', ['laser']);
  enemy.shield = 5;
  battle.play('player', laser.uid);
  assert.equal(enemy.shield, 0);
  assert.equal(enemy.hp, enemy.maxHp - 2);

  const [drill] = setHand(battle, 'player', ['drill']);
  enemy.shield = 30;
  battle.play('player', drill.uid);
  assert.equal(enemy.shield, 30);
  assert.equal(enemy.hp, enemy.maxHp - 2 - 10);
});

test('гидромолот снимает щит вдвое быстрее', () => {
  const target = { hp: 40, shield: 10 };
  const result = damageFighter(target, 12, { shieldBreak: 2 });
  assert.equal(result.absorbed, 10);
  assert.equal(target.shield, 0);
  assert.equal(result.hpLoss, 12 - 5);
});

test('уклонение отменяет всю следующую атакующую карту, включая потерю энергии', () => {
  const battle = fullEnergyBattle();
  const enemy = battle.fighter('enemy');
  enemy.dodge = true;
  const [emp, laser] = setHand(battle, 'player', ['emp', 'laser']);
  const events = battle.play('player', emp.uid);
  assert.ok(events.some((e) => e.type === 'dodged'));
  assert.ok(!events.some((e) => e.type === 'drain'));
  assert.equal(enemy.hp, enemy.maxHp);
  assert.equal(enemy.drain, 0);
  battle.play('player', laser.uid);
  assert.equal(enemy.hp, enemy.maxHp - 7);
});

test('зеркальный щит отражает атаку один раз', () => {
  const battle = fullEnergyBattle();
  const player = battle.fighter('player');
  const enemy = battle.fighter('enemy');
  enemy.reflect = 6;
  const [rockets, laser] = setHand(battle, 'player', ['rockets', 'laser']);
  const events = battle.play('player', rockets.uid);
  assert.equal(events.filter((e) => e.type === 'hit').length, 3);
  assert.equal(events.filter((e) => e.type === 'reflect').length, 1);
  assert.equal(player.hp, player.maxHp - 6);
  battle.play('player', laser.uid);
  assert.equal(player.hp, player.maxHp - 6);
});

test('нельзя разыграть карту без энергии и в чужой ход', () => {
  const battle = fullEnergyBattle();
  const [plasma, laser] = setHand(battle, 'player', ['plasma', 'laser']);
  const [foeCard] = setHand(battle, 'enemy', ['laser']);
  assert.equal(battle.canPlay('enemy', foeCard.uid), false);
  battle.play('player', plasma.uid);
  assert.equal(battle.fighter('player').energy, 0);
  assert.equal(battle.canPlay('player', laser.uid), false);
  assert.deepEqual(battle.play('player', laser.uid), []);
});

test('ЭМИ уменьшает энергию соперника в следующий ход', () => {
  const battle = fullEnergyBattle();
  const [emp] = setHand(battle, 'player', ['emp']);
  battle.play('player', emp.uid);
  assert.equal(battle.energyFor('enemy'), RULES.energyPerTurn - 1);
  battle.endTurn();
  assert.equal(battle.active, 'enemy');
  assert.equal(battle.fighter('enemy').energy, RULES.energyPerTurn - 1);
});

test('щит держится до начала следующего хода владельца', () => {
  const battle = newBattle();
  const [shield] = setHand(battle, 'player', ['shield']);
  battle.play('player', shield.uid);
  battle.endTurn();
  assert.equal(battle.fighter('player').shield, 7);
  battle.endTurn();
  assert.equal(battle.fighter('player').shield, 0);
  assert.equal(battle.turn, 2);
});

test('сброс перемешивается обратно в колоду', () => {
  const battle = newBattle();
  const player = battle.fighter('player');
  const total = player.deck.length + player.hand.length + player.discard.length;
  for (let i = 0; i < 20; i += 1) battle.endTurn();
  assert.equal(player.deck.length + player.hand.length + player.discard.length, total);
  assert.equal(player.hand.length, RULES.handSize);
});

test('план соперника укладывается в энергию и состоит из его карт', () => {
  for (let seed = 1; seed <= 200; seed += 1) {
    const battle = newBattle({ seed, enemyId: ROBOT_IDS[seed % ROBOT_IDS.length] });
    const enemy = battle.fighter('enemy');
    const plan = planTurn(battle, 'enemy');
    const cards = plan.map((id) => enemy.hand.find((c) => c.uid === id));
    assert.ok(cards.every(Boolean));
    assert.ok(cards.reduce((s, c) => s + CARDS[c.id].cost, 0) <= RULES.energyPerTurn);
  }
});

test('партия ИИ против ИИ всегда завершается победой', () => {
  for (let seed = 1; seed <= 100; seed += 1) {
    const battle = newBattle({ seed, playerId: ROBOT_IDS[seed % 3], enemyId: ROBOT_IDS[(seed + 1) % 3] });
    let turns = 0;
    while (!battle.over && turns < 200) {
      const side = battle.active;
      for (const id of planTurn(battle, side)) {
        if (battle.over) break;
        battle.play(side, id);
      }
      battle.endTurn();
      turns += 1;
    }
    assert.ok(battle.over, `seed ${seed}`);
  }
});
