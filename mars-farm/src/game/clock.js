import { BALANCE } from '../config/balance.js';

export function advanceClock(game, dt) {
  const { clock } = game.state;
  clock.t += dt / BALANCE.solDuration;
  while (clock.t >= 1) {
    clock.t -= 1;
    clock.sol += 1;
    game.bus.emit('sol:new', { sol: clock.sol });
  }
}

/** Высота солнца: 1 — полдень, 0 — горизонт, меньше нуля — ночь. */
export function sunElevation(t) {
  const { sunrise, sunset } = BALANCE;
  if (t >= sunrise && t <= sunset) {
    return Math.sin((Math.PI * (t - sunrise)) / (sunset - sunrise));
  }
  const nightLength = 1 - (sunset - sunrise);
  const sinceSunset = (t - sunset + 1) % 1;
  return -Math.sin((Math.PI * sinceSunset) / nightLength);
}

export function isNight(t) {
  return sunElevation(t) < 0;
}

export function formatTime(t) {
  const minutes = Math.floor(t * 24 * 60);
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(Math.floor((minutes % 60) / 10) * 10).padStart(2, '0');
  return `${hh}:${mm}`;
}
