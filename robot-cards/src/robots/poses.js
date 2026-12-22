/**
 * Позы роботов. Углы — в градусах, сдвиги — в метрах игрового мира.
 *
 * Корпус: lift — выше/ниже, sway — вбок, push — вперёд, pitch/roll — наклон;
 * yaw — доворот к сопернику: 0 — робот вполоборота к зрителю, 1 — смотрит точно на цель;
 * torso*, head* — наклон груди и головы;
 * weapon*, hand* — рука с оружием и свободная рука:
 *   Pitch — подъём вперёд, Spread — в сторону, Twist — вокруг оси, Elbow — сгиб локтя;
 * stride — одна нога впереди другой; glow — яркость огней.
 *
 * Поза описывает только отличия от stand: остальное берётся оттуда.
 */
export const POSES = {
  stand: {
    lift: 0, sway: 0, push: 0, yaw: 0, pitch: 0, roll: 0,
    torsoPitch: 0, torsoYaw: 5, torsoRoll: 0,
    headPitch: 0, headYaw: 12,
    weaponPitch: 18, weaponSpread: 11, weaponTwist: 0, weaponElbow: 44,
    handPitch: 2, handSpread: 15, handTwist: 0, handElbow: 38,
    stride: 0.1, glow: 1,
  },

  /** Прицелиться основным оружием. */
  aim: {
    yaw: 1, lift: -0.07, push: -0.05, stride: 0.2,
    torsoYaw: 10, torsoPitch: -2, headYaw: -6,
    weaponPitch: 64, weaponSpread: 0, weaponElbow: 25,
    handPitch: 14, handSpread: 20, handElbow: 62,
  },

  /** Замах перед ударом или броском. */
  windup: {
    yaw: 1, lift: -0.1, push: -0.14, stride: 0.2,
    torsoYaw: 38, torsoPitch: -4, headYaw: -30,
    handPitch: 24, handSpread: 24, handElbow: 112,
    weaponPitch: 46, weaponSpread: 4, weaponElbow: 54,
  },

  /** Удар: корпус вслед за кулаком. */
  strike: {
    yaw: 1, lift: -0.14, push: 0.2, stride: 0.28,
    torsoYaw: -36, torsoPitch: 9, headYaw: 30,
    handPitch: 86, handSpread: -10, handElbow: 2,
    weaponPitch: -20, weaponSpread: 20, weaponElbow: 62,
  },

  /** Обе руки вперёд. */
  cast: {
    yaw: 1, lift: -0.08, stride: 0.2,
    torsoYaw: 0, torsoPitch: 4, headYaw: 0,
    weaponPitch: 80, weaponSpread: 2, weaponElbow: 8,
    handPitch: 74, handSpread: 4, handElbow: 16,
  },

  /** Залп с плеч: робот чуть приседает. */
  launch: {
    yaw: 1, lift: -0.18, push: -0.04, stride: 0.22,
    torsoPitch: 10, headPitch: -6, headYaw: 0,
    weaponPitch: -16, weaponSpread: 30, weaponElbow: 58,
    handPitch: -16, handSpread: 30, handElbow: 58,
  },

  /** Накопить энергию: кулаки сжаты, грудь вперёд. */
  power: {
    lift: -0.14, stride: 0.16,
    torsoPitch: -8, headPitch: -9,
    weaponPitch: -10, weaponSpread: 36, weaponElbow: 74,
    handPitch: -10, handSpread: 36, handElbow: 74,
    glow: 1.7,
  },

  /** Закрыться руками. */
  guard: {
    yaw: 1, lift: -0.16, push: -0.06, stride: 0.22,
    torsoPitch: 8, headPitch: 6, headYaw: 0,
    weaponPitch: 58, weaponSpread: -18, weaponElbow: 82,
    handPitch: 66, handSpread: -20, handElbow: 78,
  },

  /** Пригнуться: снаряд пролетает над головой. */
  duck: {
    yaw: 0.6, lift: -0.62, push: -0.12, stride: 0.3,
    torsoPitch: 30, headPitch: -12, headYaw: 0,
    weaponPitch: 30, weaponSpread: 26, weaponElbow: 70,
    handPitch: 34, handSpread: 28, handElbow: 80,
  },

  /** Выставить свободную руку как опору для щита. */
  project: {
    yaw: 1, lift: -0.08, stride: 0.22,
    torsoYaw: -18, torsoPitch: 2, headYaw: 14,
    handPitch: 80, handSpread: -4, handElbow: 14,
    weaponPitch: 4, weaponSpread: 18, weaponElbow: 66,
  },

  /** Осмотреть себя: пауза на ремонт. */
  inspect: {
    lift: -0.05,
    torsoPitch: 5, torsoYaw: 0, headPitch: 20, headYaw: 6,
    weaponPitch: 34, weaponSpread: 4, weaponElbow: 84,
    handPitch: 34, handSpread: 4, handElbow: 84,
  },

  /** Рука вверх — победа! */
  victory: {
    lift: 0.02,
    torsoPitch: -8, torsoYaw: 0, headPitch: -14, headYaw: 6,
    weaponPitch: 158, weaponSpread: 12, weaponElbow: 18,
    handPitch: -8, handSpread: 34, handElbow: 88,
    glow: 1.6,
  },

  /** Робот ушёл на подзарядку. */
  sleep: {
    lift: -0.4, push: -0.05, stride: 0.05,
    torsoPitch: 30, torsoYaw: 0, headPitch: 30, headYaw: 0,
    weaponPitch: 24, weaponSpread: 8, weaponElbow: 10,
    handPitch: 24, handSpread: 8, handElbow: 10,
    glow: 0.05,
  },
};
