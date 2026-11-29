#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Сборка релиза для Яндекс Игр.
Создаёт dist/ с файлами игры (index.html в корне) и ZIP-архив для загрузки.

Запуск:  python3 tools/make_dist.py
"""
import os
import shutil
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')

# файлы, которые попадают в релиз
FILES = [
    'index.html',
    'css/style.css',
    'js/levels.js',
    'js/locale-ru.js',
    'js/config.js',
    'js/sdk.js',
    'js/audio.js',
    'js/game.js',
]


def main():
    if os.path.isdir(DIST):
        shutil.rmtree(DIST)
    os.makedirs(DIST)

    total = 0
    for rel in FILES:
        src = os.path.join(ROOT, rel)
        dst = os.path.join(DIST, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
        size = os.path.getsize(src)
        total += size
        print('  + %-22s %7.1f КБ' % (rel, size / 1024))

    # одностраничная версия (все стили и скрипты внутри одного файла)
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    css = open(os.path.join(ROOT, 'css/style.css'), encoding='utf-8').read()
    html = html.replace('<link rel="stylesheet" href="css/style.css">',
                        '<style>\n' + css + '\n</style>')
    for rel in FILES:
        if rel.endswith('.js'):
            js = open(os.path.join(ROOT, rel), encoding='utf-8').read()
            html = html.replace('<script src="%s"></script>' % rel,
                                '<script>\n' + js + '\n</script>')
    open(os.path.join(DIST, 'game.html'), 'w', encoding='utf-8').write(html)
    print('  + %-22s %7.1f КБ  (всё в одном файле)' % ('game.html', os.path.getsize(os.path.join(DIST, 'game.html')) / 1024))

    zip_path = os.path.join(DIST, 'slovo-za-slovom-yandex.zip')
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
        for rel in FILES:
            z.write(os.path.join(ROOT, rel), rel)
    print('\nВсего: %.1f КБ (без сжатия)' % (total / 1024))
    print('Архив: dist/slovo-za-slovom-yandex.zip — %.1f КБ' % (os.path.getsize(zip_path) / 1024))
    print('Загружайте архив в консоль разработчика Яндекс Игр (index.html в корне архива).')


if __name__ == '__main__':
    main()
