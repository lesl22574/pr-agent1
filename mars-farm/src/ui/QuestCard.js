import { h, setText } from './dom.js';
import { icon } from './icons.js';

/** Карточка текущей цели. На телефоне подсказка раскрывается нажатием. */
export class QuestCard {
  constructor(game) {
    this.game = game;
    this.title = h('span.quest-title');
    this.hint = h('span.quest-hint');
    this.fill = h('i');
    this.count = h('span.quest-count');
    this.reward = h('span.quest-reward');
    this.el = h(
      'button.facet.quest',
      { onclick: () => this.el.classList.toggle('is-open') },
      h('span.quest-head', {}, h('span.quest-icon', { html: icon('flag') }), this.title),
      this.hint,
      h('span.quest-foot', {}, h('span.meter', {}, this.fill), this.count, this.reward),
    );
    this.shown = undefined;
  }

  update() {
    const { quests } = this.game.sim;
    const quest = quests.current;
    this.el.hidden = !quest;
    if (!quest) return;
    if (this.shown !== quest) {
      const first = this.shown === undefined;
      this.shown = quest;
      setText(this.title, quest.title);
      setText(this.hint, quest.hint);
      this.reward.innerHTML = `${icon('credits')}<b>+${quest.reward}</b>`;
      this.el.classList.toggle('is-open', true);
      if (!first) this.#appear();
    }
    setText(this.count, `${quests.progress} / ${quest.count}`);
    this.fill.style.width = `${(quests.progress / quest.count) * 100}%`;
  }

  #appear() {
    this.el.classList.remove('is-new');
    void this.el.offsetWidth;
    this.el.classList.add('is-new');
  }
}
