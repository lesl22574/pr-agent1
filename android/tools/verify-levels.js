// Offline parity/integrity check, no dependencies required.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const context = {window: {}};
vm.runInNewContext(fs.readFileSync(path.join(root, 'math-crossword/levels.js'), 'utf8'), context);
const levels = JSON.parse(fs.readFileSync(path.join(root, 'android/app/src/main/assets/levels.json')));
assert.strictEqual(JSON.stringify(levels), JSON.stringify(context.window.MATH_CROSSWORD_LEVELS));
assert.strictEqual(levels.length, 250);
for (const [i, level] of levels.entries()) {
  const cells = {...level.numbers};
  level.entries.forEach(([r,c,d], j) => {
    const ids = Array.from({length:5}, (_, n) => `${r+(d==='d'?n:0)},${c+(d==='a'?n:0)}`);
    cells[ids[1]] = level.ops[j]; cells[ids[3]] = '=';
    const [a,b,result] = [ids[0],ids[2],ids[4]].map(id => cells[id]);
    const valid = {'+': a+b===result, '-': a-b===result, '*': a*b===result, '/': b!==0 && a===b*result};
    assert(valid[level.ops[j]], `Invalid equation in level ${i+1}`);
    ids.forEach(id => assert(id.split(',').every(n => +n>=0 && +n<level.size)));
  });
  assert.strictEqual(new Set(level.blanks).size, level.blanks.length);
  level.blanks.forEach(id => assert(cells[id] !== undefined && cells[id] !== '='));
}
console.log('OK: all 250 Android levels match the web game; equations, bounds and blanks are valid.');
