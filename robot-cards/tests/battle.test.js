import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RULES } from '../src/config.js';
import { Battle } from '../src/core/battle.js';
import { describeCard } from '../src/core/describe.js';
import { EFFECTS, attackPower } from '../src/core/effects.js';
import { CAMPAIGN, PLAYER, REWARDS } from '../src/data/campaign.js';
import { CARDS } from '../src/data/cards.js';

/** Бой с заданными колодами: рука игрока известна заранее, запас прочности большой. */
function setup({ player = ['laser'], opponent = ['shield'], playerHp = 100, opponentHp = 100 } = {}) {
  const battle = new Battle({
    player: { hp: playerHp, deck: player, energy: 9 },
    opponent: { hp: opponentHp, deck: opponent, energy: 9 },
    seed: 7,
  });
  battle.start();
  return battle;
}

const playById = (battle, id) => {
  const card = battle.player.hand.find((item) => item.id === id);
  return battle.play(card.uid);
};

describe('атака и щит', () => {
  it('щит принимает попадание первым, остаток приходится на прочность', () => {
    const battle = setup({ player: ['laser'] });
    battle.opponent.shield = 4;
    const [event] = playById(battle, 'laser');

    assert.equal(event.type, 'card');
    assert.deepEqual(
      event.results.map(({ type, power, blocked, dealt }) => ({ type, power, blocked, dealt })),
      [{ type: 'hit', power: 6, blocked: 4, dealt: 2 }],
    );
    assert.equal(battle.opponent.hp, 98);
    assert.equal(battle.opponent.shield, 0);
  });

  it('электродуга проходит сквозь щит', () => {
    const battle = setup({ player: ['lightning'] });
    battle.opponent.shield = 50;
    playById(battle, 'lightning');
    assert.equal(battle.opponent.hp, 95);
    assert.equal(battle.opponent.shield, 50);
  });

  it('щит держится до начала следующего хода своего робота', () => {
    const battle = setup({ player: ['shield'], opponent: ['repair'] });
    playById(battle, 'shield');
    assert.equal(battle.player.shield, 6);
    const events = battle.endTurn();
    const opponentTurn = events.find((event) => event.type === 'turn' && event.side === 'opponent');
    assert.equal(opponentTurn.state.player.shield, 6);
    assert.equal(battle.player.shield, 0);
  });
});

describe('состояния', () => {
  it('форсаж усиливает каждое попадание одной карты и расходуется', () => {
    const battle = setup({ player: ['overdrive', 'rockets', 'laser'] });
    playById(battle, 'overdrive');
    assert.equal(battle.playerPower(4), 7);
    const [event] = playById(battle, 'rockets');
    assert.deepEqual(event.results.map((result) => result.power), [7, 7, 7]);
    assert.equal(battle.player.status.boost, 0);
    playById(battle, 'laser');
    assert.equal(battle.opponent.hp, 100 - 21 - 6);
  });

  it('помехи ослабляют один ход соперника', () => {
    const battle = setup({ player: ['punch'], opponent: ['laser'] });
    playById(battle, 'punch');
    assert.equal(battle.opponent.status.weak, 1);
    battle.endTurn();
    assert.equal(battle.player.hp, 100 - Math.floor(6 * RULES.weakMultiplier));
    assert.equal(battle.opponent.status.weak, 0);
  });

  it('дымовая завеса пропускает мимо ровно одно попадание', () => {
    const battle = setup({ player: ['smoke'], opponent: ['rockets'] });
    playById(battle, 'smoke');
    const card = battle.endTurn().find((event) => event.type === 'card');
    assert.deepEqual(card.results.map((result) => result.type), ['miss', 'hit', 'hit']);
    assert.equal(battle.player.hp, 92);
  });

  it('зеркальный щит возвращает часть силы за каждое попадание', () => {
    const battle = setup({ player: ['mirror'], opponent: ['rockets'] });
    playById(battle, 'mirror');
    battle.endTurn();
    assert.equal(battle.opponent.hp, 100 - 3 * 3);
    assert.equal(battle.player.hp, 100 - (12 - 4));
  });

  it('нагрев отнимает прочность в начале хода и постепенно спадает', () => {
    const battle = setup({ player: ['plasma'], opponent: ['shield'] });
    playById(battle, 'plasma');
    const afterHit = battle.opponent.hp;
    battle.endTurn();
    battle.endTurn();
    battle.endTurn();
    battle.endTurn();
    assert.equal(battle.opponent.hp, afterHit - 3 - 2 - 1);
    assert.equal(battle.opponent.status.burn, 0);
  });
});

describe('ход боя', () => {
  it('карта стоит энергии, без энергии её не сыграть', () => {
    const battle = new Battle({
      player: { hp: 50, energy: 1, deck: ['laser', 'laser'] },
      opponent: { hp: 50, deck: ['shield'] },
      seed: 1,
    });
    battle.start();
    const [first, second] = battle.player.hand;
    assert.equal(battle.play(first.uid).length, 1);
    assert.equal(battle.player.energy, 0);
    assert.equal(battle.canPlay(second.uid).reason, 'energy');
    assert.deepEqual(battle.play(second.uid), []);
  });

  it('когда колода закончилась, сброс снова идёт в дело', () => {
    const battle = setup({ player: ['laser', 'shield'] });
    for (let i = 0; i < 5; i++) battle.endTurn();
    assert.equal(battle.player.hand.length, 2);
  });

  it('прогноз совпадает с тем, что происходит на самом деле', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const enemy = CAMPAIGN[seed % CAMPAIGN.length];
      const battle = new Battle({ player: PLAYER, opponent: enemy, seed });
      battle.start();
      for (let turn = 0; turn < 6 && !battle.winner; turn++) {
        for (const { uid } of [...battle.player.hand].slice(0, turn % 3)) battle.play(uid);
        if (battle.winner) break;

        const before = battle.player.hp;
        const { playerLoss } = battle.forecast();
        const events = battle.endTurn();
        // Нагрев игрока срабатывает уже в начале его следующего хода и в прогноз не входит,
        // поэтому сравнивается момент, когда соперник закончил свой ход (или весь бой).
        const end =
          events.find((event) => event.type === 'turnEnd' && event.side === 'opponent') ??
          events.at(-1);
        assert.equal(before - end.state.player.hp, playerLoss, `зерно ${seed}, ход ${turn}`);
      }
    }
  });

  it('сила сыгранной карты соперника совпадает с обещанной в плане', () => {
    const battle = setup({ opponent: ['overdrive', 'laser'] });
    battle.opponent.status.weak = 1;
    const promised = battle.forecast().steps.map(({ card, power }) => [card.id, power(10)]);
    assert.deepEqual(promised.map(([id]) => id), ['overdrive', 'laser']);

    const played = battle
      .endTurn()
      .filter((event) => event.type === 'card')
      .map(({ card, status }) => [card.id, attackPower(10, status)]);
    assert.deepEqual(played, promised);
    assert.notEqual(played[0][1], played[1][1], 'форсаж усиливает вторую карту');
  });

  it('одинаковое зерно — одинаковый бой', () => {
    const run = () => {
      const battle = new Battle({ player: PLAYER, opponent: CAMPAIGN[1], seed: 99 });
      battle.start();
      for (let i = 0; i < 4; i++) battle.endTurn();
      return battle.snapshot();
    };
    assert.deepEqual(run(), run());
  });

  it('бой завершается, и после него карты больше не играются', () => {
    const battle = setup({ player: ['laser', 'laser'], opponentHp: 5 });
    const events = playById(battle, 'laser');
    assert.equal(events.at(-1).type, 'finish');
    assert.equal(battle.winner, 'player');
    assert.deepEqual(playById(battle, 'laser'), []);
    assert.deepEqual(battle.endTurn(), []);
  });
});

describe('данные', () => {
  it('у каждой карты известные эффекты и непустое описание', () => {
    for (const [id, card] of Object.entries(CARDS)) {
      assert.ok(['attack', 'defense'].includes(card.type), id);
      for (const effect of card.effects) assert.ok(EFFECTS[effect.type], `${id}: ${effect.type}`);
      assert.ok(describeCard(card).every((line) => line.length > 0), id);
    }
  });

  it('колоды и награды состоят из существующих карт', () => {
    const decks = [PLAYER.deck, REWARDS, ...CAMPAIGN.map((fight) => fight.deck)];
    for (const id of decks.flat()) assert.ok(CARDS[id], id);
  });
});
