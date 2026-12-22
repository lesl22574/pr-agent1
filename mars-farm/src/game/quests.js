import { QUESTS } from '../config/quests.js';
import { grant } from './rewards.js';

/** Какие события засчитываются в какие типы целей. */
const COUNTED_EVENTS = {
  'crop:planted': 'plant',
  'crop:watered': 'water',
  'crop:harvested': 'harvest',
  'market:sold': 'sell',
  'order:sent': 'order',
  'plot:cleared': 'clear',
};

export function getQuestStatus(state) {
  const quest = QUESTS[state.quest.index];
  if (!quest) return null;
  const { goal } = quest;
  let value = state.quest.progress;
  let target = goal.count ?? 1;
  if (goal.type === 'level') [value, target] = [state.level, goal.level];
  if (goal.type === 'upgrade') [value, target] = [state.upgrades[goal.id] ?? 0, goal.level];
  if (goal.type === 'earn') value = state.stats.earned;
  return { quest, value: Math.min(value, target), target, done: value >= target };
}

export function checkQuest(game) {
  const status = getQuestStatus(game.state);
  if (!status?.done) return;
  game.state.quest = { index: game.state.quest.index + 1, progress: 0 };
  game.bus.emit('quest:completed', { quest: status.quest });
  grant(game, status.quest.reward);
}

export function attachQuests(game) {
  for (const [event, type] of Object.entries(COUNTED_EVENTS)) {
    game.bus.on(event, (payload) => {
      const quest = QUESTS[game.state.quest.index];
      if (!quest || quest.goal.type !== type) return;
      if (quest.goal.cropId && quest.goal.cropId !== payload.cropId) return;
      game.state.quest.progress += 1;
      checkQuest(game);
    });
  }
}
