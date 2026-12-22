import * as THREE from 'three';

/**
 * Общие материалы. Цвета задаются в вершинах моделей (см. ModelBuilder),
 * поэтому почти весь мир рисуется несколькими материалами.
 */
export const MATERIALS = {
  solid: new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0.02,
  }),
  glossy: new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.3,
    metalness: 0.2,
  }),
  /** Светится всегда (растения, индикаторы). */
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  /** Лампы и окна: яркость растёт к ночи. */
  lamps: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};

let glowTexture = null;

export function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.2, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(0.5, 'rgba(255,255,255,0.14)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

/** Мягкое свечение вокруг ламп, окон и светящихся растений. */
export function createGlow(color, size, opacity = 1) {
  const material = new THREE.SpriteMaterial({
    map: getGlowTexture(),
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(size);
  return sprite;
}
