import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, it } from 'node:test';

import { ARENAS } from '../src/data/arenas.js';
import { CAMPAIGN, PLAYER } from '../src/data/campaign.js';
import { CARDS } from '../src/data/cards.js';
import { ROBOTS } from '../src/data/robots.js';
import { CARD_EFFECTS } from '../src/fx/index.js';
import { arms } from '../src/robots/parts/arms.js';
import { heads } from '../src/robots/parts/heads.js';
import { legs } from '../src/robots/parts/legs.js';
import { shoulders } from '../src/robots/parts/shoulders.js';
import { torsos } from '../src/robots/parts/torsos.js';

/** Подсказывает, чего не хватает новой карте, роботу или бою. */
describe('содержимое игры', () => {
  it('у каждой карты есть рисунок', () => {
    for (const [id, { art }] of Object.entries(CARDS)) {
      const file = new URL(`../src/assets/cards/${art}.webp`, import.meta.url);
      assert.ok(existsSync(file), `карта «${id}»: нет файла src/assets/cards/${art}.webp`);
    }
  });

  it('у каждой карты есть трёхмерный эффект', () => {
    for (const [id, { fx }] of Object.entries(CARDS)) {
      assert.equal(typeof CARD_EFFECTS[fx], 'function', `карта «${id}»: нет эффекта «${fx}» в src/fx`);
    }
  });

  it('роботы собраны из существующих частей', () => {
    const shelves = { head: heads, torso: torsos, weaponShoulder: shoulders, handShoulder: shoulders, weapon: arms, hand: arms, legs };
    for (const [id, { parts }] of Object.entries(ROBOTS)) {
      for (const [slot, shelf] of Object.entries(shelves)) {
        assert.ok(shelf[parts[slot]], `робот «${id}»: нет части ${slot} — «${parts[slot]}»`);
      }
    }
  });

  it('в боях участвуют существующие роботы и арены', () => {
    assert.ok(ROBOTS[PLAYER.robot], `нет робота «${PLAYER.robot}»`);
    for (const { robot, arena } of CAMPAIGN) {
      assert.ok(ROBOTS[robot], `нет робота «${robot}»`);
      assert.ok(ARENAS[arena], `нет арены «${arena}»`);
    }
  });
});
