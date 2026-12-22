// Собирает классические (не модульные) версии three.js WebGL 1 и OrbitControls
// в папку vendor/, чтобы index.html запускался без сервера и интернета.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const threeDir = join(root, 'node_modules', 'three');
const outDir = join(root, 'vendor');
mkdirSync(outDir, { recursive: true });

const HEADER = `// Сгенерировано скриптом scripts/build-vendor.mjs из three@0.160.1.
// Не редактируйте вручную — пересоберите скриптом.
`;

// --- three.js: собираем модуль с renderer в классический глобальный скрипт ---
await build({
  absWorkingDir: root,
  entryPoints: [join(threeDir, 'build', 'three.module.js')],
  outfile: join(outDir, 'three.js'),
  bundle: true,
  platform: 'browser',
  format: 'iife',
  globalName: 'THREE',
  target: ['es2020'],
  legalComments: 'none',
  banner: { js: HEADER },
});
console.log('vendor/three.js');

// --- аддоны: import -> window, export -> window ---
function convertAddon(srcPath, outName) {
  let code = readFileSync(srcPath, 'utf8');
  // import { A, B } from 'three'  ->  const { A, B } = window.THREE;
  code = code.replace(/import\s*\{([\s\S]*?)\}\s*from\s*'three';/g,
    (_m, names) => `const {${names}} = window.THREE;`);
  // import { X } from './Pass.js' / '../shaders/...' -> const { X } = window;
  code = code.replace(/import\s*\{([\s\S]*?)\}\s*from\s*'[^']+';/g,
    (_m, names) => `const {${names}} = window;`);
  // export { A, B as C } -> window.A = A; window.C = B;
  code = code.replace(/export\s*\{([\s\S]*?)\};/g, (_m, names) =>
    names.split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
      const [orig, alias] = s.split(/\s+as\s+/);
      return `window.${(alias || orig).trim()} = ${orig.trim()};`;
    }).join('\n'));
  code = code.replace(/[ \t]+$/gm, '');
  if (/^import\s|^export\s/m.test(code)) throw new Error(`В ${outName} остался import/export`);
  writeFileSync(join(outDir, outName), HEADER + `;(() => {\n${code}\n})();\n`);
  console.log(`vendor/${outName}`);
}

const jsm = join(threeDir, 'examples', 'jsm');
convertAddon(join(jsm, 'controls', 'OrbitControls.js'), 'OrbitControls.js');

console.log('Готово: vendor/ собран.');
