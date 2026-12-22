// Сборка для запуска двойным кликом по index.html.
// Скрипт собирает отдельные файлы: vendor/, app.js, styles.css и fonts/.
// Разработка исходников остаётся в src/; команда: npm run build:offline
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nodeModules = join(root, 'node_modules');
const vendorBuild = spawnSync(process.execPath, [join(root, 'scripts', 'build-vendor.mjs')], { cwd: root, stdio: 'inherit' });
if (vendorBuild.status !== 0) process.exit(vendorBuild.status ?? 1);

// Переводим исходные ESM-импорты three.js в обращения к отдельным vendor-скриптам.
await build({
  absWorkingDir: root,
  entryPoints: ['src/main.js'],
  outfile: 'app.js',
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: ['es2020'],
  legalComments: 'none',
  plugins: [{
    name: 'offline-three-globals',
    setup(buildApi) {
      buildApi.onLoad({ filter: /\.js$/ }, async ({ path }) => {
        if (!path.startsWith(join(root, 'src') + '/')) return undefined;
        let contents = readFileSync(path, 'utf8');
        contents = contents
          .replace(/import\s+\*\s+as\s+THREE\s+from\s+['"]three['"];?/g, 'const THREE = window.THREE;')
          .replace(/import\s*\{\s*OrbitControls\s*\}\s*from\s*['"]three\/addons\/controls\/OrbitControls\.js['"];?/g, 'const { OrbitControls } = window;')
          .replace(/import\s*\{\s*UnrealBloomPass\s*\}\s*from\s*['"]three\/addons\/postprocessing\/UnrealBloomPass\.js['"];?/g, 'const { UnrealBloomPass } = window;');
        return { contents, loader: 'js', resolveDir: dirname(path) };
      });
    },
  }],
});
console.log('app.js');

// Собираем CSS и нужные локальные файлы шрифтов, сохраняя их отдельными ресурсами.
const fontDir = join(root, 'fonts');
mkdirSync(fontDir, { recursive: true });
let css = readFileSync(join(root, 'src', 'ui', 'styles.css'), 'utf8')
  .replace(/^@import\s+['"]@fontsource-variable\/(?:unbounded|onest|nunito)['"];\s*\n/gm, '');
const fontCss = [];
for (const family of ['unbounded', 'onest', 'nunito']) {
  const packageDir = join(nodeModules, '@fontsource-variable', family);
  let faceCss = readFileSync(join(packageDir, 'index.css'), 'utf8');
  const usedFiles = [...new Set([...faceCss.matchAll(/url\(\.\/files\/([^\)]+)\)/g)].map((m) => m[1]))];
  for (const file of usedFiles) {
    copyFileSync(join(packageDir, 'files', file), join(fontDir, file));
  }
  faceCss = faceCss.replaceAll('./files/', './fonts/');
  fontCss.push(faceCss);
}
// Указываем имена, под которыми семейства используются в интерфейсе.
fontCss[0] = fontCss[0].replaceAll("'Unbounded Variable'", "'Unbounded'");
fontCss[1] = fontCss[1].replaceAll("'Onest Variable'", "'Onest'");
fontCss[2] = fontCss[2].replaceAll("'Nunito Variable'", "'Nunito'");
css = [...fontCss, css].join('\n');
writeFileSync(join(root, 'styles.css'), css);
console.log(`styles.css + ${[...new Set([...css.matchAll(/url\(['"]?\.\/fonts\/([^)'\"]+)/g)].map((m) => m[1]))].length} font files`);

// Подготавливаем понятную страницу, совместимую с запуском через file://.
let html = readFileSync(join(root, 'dev.html'), 'utf8');
html = html.replace(/<link\s+rel="stylesheet"\s+href="[^"]+"\s*\/>/,
  '<link rel="stylesheet" href="./styles.css" />');
html = html.replace(/\s*<script\s+type="module"\s+src="[^"]+"\s*>\s*<\/script>/,
  '\n    <script defer src="./vendor/three.js"></script>\n' +
  '    <script defer src="./vendor/Pass.js"></script>\n' +
  '    <script defer src="./vendor/CopyShader.js"></script>\n' +
  '    <script defer src="./vendor/LuminosityHighPassShader.js"></script>\n' +
  '    <script defer src="./vendor/UnrealBloomPass.js"></script>\n' +
  '    <script defer src="./vendor/OrbitControls.js"></script>\n' +
  '    <script defer src="./app.js"></script>');
if (html.includes('type="module"') || html.includes('/src/')) {
  throw new Error('В итоговом index.html обнаружены ссылки на исходники/модули.');
}
writeFileSync(join(root, 'index.html'), html);
console.log('index.html — готов к запуску двойным кликом.');
