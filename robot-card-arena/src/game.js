// ============================================================
// GAME: правила поединка, колоды, ИИ врага, порядок ходов.
// Сцена (scene3d) только показывает; UI (main) только рисует.
// Колбэки наружу: onChange, onLog, onBanner, onFloatingText,
// onPlayedCard, onGameOver.
// ============================================================
import { CARDS, ROBOT_DEFS, DECK_RECIPE, shuffle } from './data.js';

let uidCounter = 1;

function makeCombatant(def) {
  return {
    def,
    name: def.name,
    maxHp: def.hp, hp: def.hp,
    shield: 0, evasion: 0, nextBonus: 0,
    energy: def.maxEnergy, maxEnergy: def.maxEnergy,
    deck: shuffle([...DECK_RECIPE]),
    discard: [],
    hand: [], // экземпляры карт {uid, cardId}
  };
}

export class RobotCardGame {
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.cb = callbacks;
    this.player = null;
    this.enemy = null;
    this.phase = 'intro'; // intro | player | animating | ended
    this.round = 1;
    this.busy = false;
  }

  // ---------- Подготовка боя ----------
  reset(playerDefId, enemyDefId) {
    const pDef = ROBOT_DEFS.find((d) => d.id === playerDefId) || ROBOT_DEFS[0];
    const eDef = ROBOT_DEFS.find((d) => d.id === enemyDefId)
      || ROBOT_DEFS.find((d) => d.id !== pDef.id) || ROBOT_DEFS[1];

    this.player = makeCombatant(pDef);
    this.enemy = makeCombatant(eDef);
    this.round = 1;
    this.busy = false;

    this.scene.setRobot('player', pDef);
    this.scene.setRobot('enemy', eDef);
    this.scene.resetRobotTransform('player');
    this.scene.resetRobotTransform('enemy');

    this.drawCards(this.player, 4);
    this.drawCards(this.enemy, 4);

    this.phase = 'player';
    this.log(`Бой начался! Вы — «${pDef.name}», противник — «${eDef.name}».`, 'system');
    this.log('Клик по карте сразу разыгрывает её. Когда будете готовы, нажмите «Завершить ход».', 'hint');
    this.banner('Ваш ход', 'Клик по карте — сразу разыграть её');
    this.notify();
  }

  // ---------- Колода ----------
  drawCards(who, n) {
    for (let i = 0; i < n; i++) {
      if (who.deck.length === 0) {
        if (who.discard.length === 0) break;
        who.deck = shuffle(who.discard);
        who.discard = [];
      }
      const cardId = who.deck.pop();
      who.hand.push({ uid: uidCounter++, cardId });
    }
  }

  // ---------- Немедленный розыгрыш карты игроком ----------
  // Клик по карте сразу запускает анимацию и применяет эффект:
  // урон, щит, уклонение, добор и т.д. видны в момент выбора.
  async playCardFromHand(uid) {
    if (this.phase !== 'player' || this.busy) return false;
    const inst = this.player.hand.find((c) => c.uid === uid);
    if (!inst) return false;
    const card = CARDS[inst.cardId];
    if (card.cost > this.player.energy) {
      this.log(`Не хватает энергии: «${card.name}» стоит ${card.cost}, а доступно ${this.player.energy}.`, 'warn');
      this.scene.sound.click();
      return false;
    }

    this.busy = true;
    this.scene.sound.unlock();
    this.notify();
    try {
      await this.playCard(this.player, this.enemy, 'player', inst);
      if (this.enemy.hp <= 0) {
        await this.finish('player');
        return true;
      }
    } finally {
      if (this.phase !== 'ended') this.busy = false;
    }
    this.notify();
    return true;
  }

  // ---------- Главный порядок ходов ----------
  async endPlayerTurn() {
    if (this.phase !== 'player' || this.busy) return;
    this.busy = true;
    this.phase = 'animating';
    this.scene.sound.unlock();

    // Карты игрока уже разыграны по клику; кнопка просто передаёт ход врагу.
    // Несыгранные карты остаются в руке.
    this.banner('Ход врага', 'Вы завершили свой ход');
    this.log('Вы завершаете ход. Ходит враг.', 'system');
    this.notify();

    // ---- Ход врага ----
    this.banner('Ход врага', 'Приготовьтесь к защите');
    this.enemy.shield = 0;
    this.scene.setShield('enemy', false);
    this.enemy.evasion = 0;
    this.enemy.energy = this.enemy.maxEnergy;
    this.drawCards(this.enemy, 1);
    this.notify();
    await this.scene.wait(0.6);

    const enemyPlayed = this.chooseEnemyCards();
    for (const inst of enemyPlayed) {
      if (this.player.hp <= 0 || this.enemy.hp <= 0) break;
      await this.playCard(this.enemy, this.player, 'enemy', inst);
      if (this.player.hp <= 0) { await this.finish('enemy'); return; }
    }
    // ---- Новый раунд игрока ----
    this.round++;
    this.player.shield = 0;
    this.scene.setShield('player', false);
    this.player.evasion = 0;
    this.player.energy = this.player.maxEnergy;
    if (this.player.hand.length < 5) this.drawCards(this.player, 5 - this.player.hand.length);
    this.phase = 'player';
    this.busy = false;
    this.banner('Ваш ход', `Раунд ${this.round}: энергия восстановлена`);
    this.log(`— Раунд ${this.round}. Энергия: ${this.player.energy}, карт в руке: ${this.player.hand.length}.`, 'system');
    this.notify();
  }

  // ---------- Розыгрыш одной карты ----------
  async playCard(owner, target, ownerSide, inst) {
    const card = CARDS[inst.cardId];
    const targetSide = ownerSide === 'player' ? 'enemy' : 'player';

    owner.hand = owner.hand.filter((c) => c.uid !== inst.uid);
    owner.discard.push(inst.cardId);
    owner.energy -= card.cost;

    this.cb.onPlayedCard?.(ownerSide, card);
    this.log(`${ownerSide === 'player' ? 'Вы' : 'Враг'} играет: «${card.name}».`, ownerSide === 'player' ? 'player' : 'enemy');
    this.notify();

    const isAttack = card.type === 'attack';
    const hits = isAttack ? (card.hits || 1) : 1;
    // Бонус к следующей атаке применяется к первому удару, который попал:
    // промах по уклонению в многоударной карте не сжигает усиление.
    let bonusEligible = true;

    for (let hit = 0; hit < hits; hit++) {
      if (target.hp <= 0) break;
      let landed = false;
      let hitOutcome = null;
      const willEvade = isAttack && target.evasion > 0;
      await this.scene.playAction({
        attackerSide: ownerSide,
        card,
        hitIndex: hit,
        totalHits: hits,
        targetWillEvade: willEvade,
        onImpact: () => {
          landed = true;
          if (isAttack) {
            hitOutcome = this.resolveHit(owner, target, card, targetSide, bonusEligible);
            return hitOutcome;
          }
          this.applyNonAttack(owner, card, ownerSide);
          return null;
        },
      });
      if (isAttack && hitOutcome && !hitOutcome.evaded) bonusEligible = false;
      if (!landed && !isAttack) this.applyNonAttack(owner, card, ownerSide);
      this.notify();
      await this.scene.wait(0.18);
    }

    // Вторичный эффект атакующих карт: щит себе, ремонт, энергия и т.п.
    const hasSecondary = card.shield || card.heal || card.evasion || card.draw || card.nextBonus || card.energy;
    if (isAttack && hasSecondary && target.hp > 0) {
      this.applyNonAttack(owner, card, ownerSide);
      this.notify();
    }
  }

  // Один удар: уклонение -> бонус к урону -> щит -> здоровье.
  // applyBonus=true только для первого попавшего удара карты.
  resolveHit(attacker, target, card, targetSide, applyBonus) {
    // Уклонение проверяем первым: промах не тратит бонус следующей атаки
    if (target.evasion > 0) {
      target.evasion--;
      this.log(`«${card.name}»: цель уходит от удара!`, 'hint');
      this.cb.onFloatingText?.(targetSide, 'МИМО', 'miss');
      return { evaded: true, blocked: 0, hpLoss: 0, shieldLeft: target.shield };
    }

    let dmg = card.damage || 0;
    let bonusApplied = 0;
    if (applyBonus) {
      if (attacker.def.bonus?.kind === 'damage') dmg += attacker.def.bonus.value;
      if (attacker.nextBonus > 0) {
        bonusApplied = attacker.nextBonus;
        dmg += attacker.nextBonus;
        attacker.nextBonus = 0;
      }
    }

    let hpLoss = dmg;
    let blocked = 0;
    if (target.shield > 0) {
      blocked = Math.min(target.shield, dmg);
      target.shield -= blocked;
      hpLoss = dmg - blocked;
      if (target.shield === 0) this.scene.setShield(targetSide, false);
      else this.scene.shieldBlockFx(targetSide, 0x38e1ff);
    }
    target.hp = Math.max(0, target.hp - hpLoss);

    const color = card.color || 0xffa03c;
    const bonusText = bonusApplied ? `, усилитель атаки +${bonusApplied}` : '';
    if (hpLoss > 0) {
      this.cb.onFloatingText?.(targetSide, `-${hpLoss}`, hpLoss >= 25 ? 'big' : 'damage');
      this.log(`«${card.name}»: ${hpLoss} ед. урона${blocked ? ` (щит поглотил ${blocked})` : ''}${bonusText}.`, 'hit');
    } else {
      this.cb.onFloatingText?.(targetSide, `ЩИТ -${blocked}`, 'block');
      this.log(`«${card.name}»: щит поглотил весь урон (${blocked}${bonusText}).`, 'hint');
    }
    void color;
    return { evaded: false, blocked, hpLoss, shieldLeft: target.shield };
  }

  applyNonAttack(owner, card, ownerSide) {
    const parts = [];
    if (card.shield) {
      let amount = card.shield;
      if (owner.def.bonus?.kind === 'shield') amount += owner.def.bonus.value;
      owner.shield = Math.min(80, owner.shield + amount);
      this.scene.setShield(ownerSide, true);
      parts.push(`щит +${amount}`);
    }
    if (card.heal) {
      const before = owner.hp;
      owner.hp = Math.min(owner.maxHp, owner.hp + card.heal);
      parts.push(`ремонт +${owner.hp - before} HP`);
      this.cb.onFloatingText?.(ownerSide, `+${owner.hp - before} HP`, 'heal');
    }
    if (card.evasion) {
      owner.evasion += card.evasion;
      parts.push('уклонение готово');
      this.cb.onFloatingText?.(ownerSide, 'УКЛОНЕНИЕ', 'block');
    }
    if (card.draw) {
      const before = owner.hand.length;
      this.drawCards(owner, card.draw);
      parts.push(`+${owner.hand.length - before} карты`);
    }
    if (card.nextBonus) {
      owner.nextBonus += card.nextBonus;
      parts.push(`следующая атака +${card.nextBonus}`);
      this.cb.onFloatingText?.(ownerSide, `+${card.nextBonus} К АТАКЕ`, 'buff');
    }
    if (card.energy) {
      const before = owner.energy;
      owner.energy = Math.min(owner.maxEnergy + 3, owner.energy + card.energy);
      parts.push(`+${owner.energy - before} энергии`);
      this.cb.onFloatingText?.(ownerSide, `+${owner.energy - before} ЭНЕРГИИ`, 'buff');
    }
    if (parts.length) this.log(`«${card.name}»: ${parts.join(', ')}.`, ownerSide === 'player' ? 'player' : 'enemy');
  }

  // ---------- ИИ врага ----------
  chooseEnemyCards() {
    const e = this.enemy;
    const chosen = [];
    let budget = e.energy;
    const hpFrac = e.hp / e.maxHp;

    const score = (inst) => {
      const c = CARDS[inst.cardId];
      let s = Math.random() * 3;
      if (c.type === 'attack') {
        s += (c.damage * (c.hits || 1)) / c.cost;
        // добивание?
        if (e.hp > 0 && this.player.hp <= c.damage * (c.hits || 1) + (e.nextBonus || 0)) s += 30;
      } else if (c.heal) {
        s += hpFrac < 0.45 ? 26 : hpFrac < 0.75 ? 6 : -4;
      } else if (c.shield) {
        s += hpFrac < 0.5 ? 13 : 7;
      } else if (c.evasion) {
        s += 8;
      } else if (c.draw) {
        s += 5;
      } else if (c.energy) {
        s += 9;
      } else if (c.nextBonus) {
        s += 7;
      }
      return s;
    };

    const candidates = [...e.hand].sort((a, b) => score(b) - score(a));
    for (const inst of candidates) {
      const c = CARDS[inst.cardId];
      if (c.cost <= budget && score(inst) > 2) {
        chosen.push(inst);
        budget -= c.cost;
      }
    }
    // Если ничего не выбралось (например, только дорогие карты) — берём самую доступную
    if (!chosen.length) {
      const affordable = candidates.find((i) => CARDS[i.cardId].cost <= e.energy);
      if (affordable) chosen.push(affordable);
    }
    return chosen;
  }

  // ---------- Финал ----------
  async finish(winnerSide) {
    this.phase = 'ended';
    this.busy = false;
    const loserSide = winnerSide === 'player' ? 'enemy' : 'player';
    this.banner(winnerSide === 'player' ? 'Победа!' : 'Поражение', 'Бой завершён');
    this.log(winnerSide === 'player' ? 'Противник выведен из строя. Победа!' : 'Ваш робот выведен из строя.', 'system');
    this.notify();
    await this.scene.playDefeat(loserSide);
    if (winnerSide === 'player') this.scene.sound.victory();
    this.cb.onGameOver?.(winnerSide, {
      round: this.round,
      playerHp: this.player.hp,
      enemyHp: this.enemy.hp,
    });
    this.notify();
  }

  // ---------- Служебное ----------
  log(msg, kind = 'info') { this.cb.onLog?.(msg, kind); }
  banner(title, sub) { this.cb.onBanner?.(title, sub); }
  notify() { this.cb.onChange?.(this); }

  snapshot() {
    return {
      phase: this.phase,
      round: this.round,
      busy: this.busy,
      player: this.combatantView(this.player, 'player'),
      enemy: this.combatantView(this.enemy, 'enemy'),
    };
  }
  combatantView(c, side) {
    if (!c) return null;
    return {
      side, name: c.name, def: c.def,
      hp: c.hp, maxHp: c.maxHp,
      shield: c.shield, evasion: c.evasion, nextBonus: c.nextBonus,
      energy: c.energy, maxEnergy: c.maxEnergy,
      handCount: c.hand.length, deckCount: c.deck.length + c.hand.length,
      bonusLabel: c.def.bonus?.label || '',
    };
  }
}
