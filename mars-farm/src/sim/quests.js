import { QUESTS } from '../config/quests.js';

/** Следит за текущей целью: слушает события логики и выдаёт награду. */
export class QuestTracker {
  constructor(sim) {
    this.sim = sim;
    sim.bus.on('*', (payload, type) => {
      if (!type.startsWith('quest')) this.#handle(type, payload);
    });
  }

  get current() {
    return QUESTS[this.sim.state.quest.index] ?? null;
  }

  get progress() {
    const quest = this.current;
    if (!quest) return 0;
    const value = quest.current ? quest.current(this.sim.state) : this.sim.state.quest.progress;
    return Math.min(quest.count, Math.max(0, value));
  }

  #handle(type, payload) {
    const quest = this.current;
    if (!quest) return;

    const before = this.progress;
    if (quest.event === type) {
      const fits = Object.entries(quest.match ?? {}).every(([key, value]) => payload[key] === value);
      if (fits) this.sim.state.quest.progress += quest.amount ? payload[quest.amount] : 1;
    }

    if (this.progress >= quest.count) this.#complete(quest);
    else if (this.progress !== before) this.sim.bus.emit('quest:progress', { quest });
  }

  #complete(quest) {
    const { state, bus } = this.sim;
    state.quest = { index: state.quest.index + 1, progress: 0 };
    state.credits += quest.reward;
    bus.emit('quest:done', { quest });
    bus.emit('quest:new', { quest: this.current });
    // Следующая цель может быть уже выполнена: например, постройка появилась раньше подсказки
    const next = this.current;
    if (next?.current && this.progress >= next.count) this.#complete(next);
  }
}
