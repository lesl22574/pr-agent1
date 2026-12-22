/**
 * Значки. Каждый собран из граней двух тонов: основной — currentColor,
 * второй — он же полупрозрачный. Цвет задаётся в CSS через color.
 */
const face = (points) => `<polygon points="${points}"/>`;
const shade = (points) => `<polygon points="${points}" opacity=".58"/>`;

const SHAPES = {
  attack:
    face('21.5,2.5 15.5,3.5 6.4,12.7 8.8,15.2') +
    shade('21.5,2.5 20.5,8.5 11.3,17.6 8.8,15.2') +
    face('3.6,12.6 5.6,10.6 13.4,18.4 11.4,20.4') +
    shade('5.4,16.4 7.6,18.6 4.2,22 2,19.8'),
  shield: face('12,2 3.5,5.2 3.5,12.4 12,22') + shade('12,2 20.5,5.2 20.5,12.4 12,22'),
  heal: face('9,3 15,3 15,9 9,15 3,15 3,9 9,9') + shade('15,9 21,9 21,15 15,15 15,21 9,21 9,15'),
  burn:
    shade('12.4,1.8 17,8.6 19.8,14 17.4,20 12,22.4 6.6,20 4.2,14 7.6,9.6 9.2,11.6') +
    face('12.4,10.6 15.8,15.8 14.4,20.4 12,22.4 9.4,20.6 8.6,16.4 10.6,14.4'),
  weak: '<polyline points="1.8,12.4 6,12.4 8.8,5 12.8,19.4 15.8,9.4 17.8,12.4 22.2,12.4" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linejoin="bevel"/>',
  reflect:
    shade('17.4,2.4 21.6,5.6 21.6,18.4 17.4,21.6 15.4,18.4 15.4,5.6') +
    '<polyline points="2.6,4.6 12.8,11.6 6.2,16.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="bevel"/>' +
    face('2.2,19.8 4.2,13.2 9.2,19.2'),
  evade:
    face('2.4,14.6 4.4,10.6 8,10 10.6,5.8 15.2,5.8 17.6,9.4 12,14.6') +
    shade('17.6,9.4 20.6,10.8 21.8,14.8 19.2,18.4 5,18.4 2.4,14.6 12,14.6'),
  boost:
    face('12,2.4 20.4,10.8 20.4,15.6 12,7.2 3.6,15.6 3.6,10.8') +
    shade('12,10.4 18.6,17 18.6,21.4 12,14.8 5.4,21.4 5.4,17'),
  draw: shade('3,6.4 11.4,3.4 16.4,17.4 8,20.4') + face('11,5 20.6,5 20.6,20.6 11,20.6'),
  energy: face('14.4,1.6 4.6,13.4 11,13.4 14.4,9.6') + shade('11,13.4 9.4,22.4 19.6,9.6 14.4,9.6'),
  soundOn:
    face('3,9 7.4,9 13,4.2 13,19.8 7.4,15 3,15') +
    '<path d="M16 8.6 L18 12 L16 15.4 M19 5.6 L22 12 L19 18.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="bevel"/>',
  soundOff:
    face('3,9 7.4,9 13,4.2 13,19.8 7.4,15 3,15') +
    '<path d="M16.2 9 L22 15 M22 9 L16.2 15" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  help:
    '<path d="M7.6 8.4 L9.4 5 L14.6 5 L16.6 8 L15.6 11 L12 13.2 L12 16" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linejoin="bevel"/>' +
    face('10.4,18 13.6,18 13.6,21.2 10.4,21.2'),
  close: '<path d="M5.4 5.4 L18.6 18.6 M18.6 5.4 L5.4 18.6" fill="none" stroke="currentColor" stroke-width="3"/>',
};

export function icon(name, className = '') {
  const element = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  element.setAttribute('viewBox', '0 0 24 24');
  element.setAttribute('fill', 'currentColor');
  element.setAttribute('aria-hidden', 'true');
  element.setAttribute('class', `icon ${className}`.trim());
  element.innerHTML = SHAPES[name];
  return element;
}
