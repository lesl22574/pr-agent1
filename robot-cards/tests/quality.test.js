import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { QUALITY, QualityWatch } from '../src/scene/quality.js';

const LAST = QUALITY.length - 1;

/** Показывает кадры, длительность которых зависит от ступени графики. */
function run(frameMs, frames = 3000) {
  const watch = new QualityWatch();
  for (let i = 0; i < frames; i++) watch.frame(frameMs(watch.level, i));
  return watch.level;
}

describe('подбор качества графики', () => {
  it('быстрое устройство остаётся на лучшей ступени', () => {
    assert.equal(run(() => 16.7), 0);
  });

  it('редкие долгие кадры ступень не меняют', () => {
    assert.equal(run((level, i) => (i % 20 === 0 ? 900 : 16.7)), 0);
  });

  it('ступень снижается, пока игра не станет плавной', () => {
    assert.equal(run((level) => [40, 30, 18, 12][level]), 2);
  });

  it('очень медленное устройство получает самую лёгкую графику', () => {
    assert.equal(run((level) => [1700, 900, 500, 200][level], 60), LAST);
  });

  it('очень медленное устройство не возвращается к тяжёлой графике из-за неровных кадров', () => {
    assert.equal(run((level, i) => (level === LAST ? 1200 : 300) + (i % 7) * 90, 200), LAST);
  });

  it('при ограничении в 30 кадров в секунду возвращается лучшая ступень', () => {
    assert.equal(run(() => 33.3), 0);
  });
});
