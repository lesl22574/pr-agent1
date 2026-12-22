import * as THREE from 'three';

const flat = (color, options = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.55, metalness: 0.3, ...options });

export { flat };

export function createRobotMaterials(palette) {
  return {
    primary: flat(palette.primary),
    secondary: flat(palette.secondary),
    dark: flat(palette.dark, { roughness: 0.45, metalness: 0.55 }),
    metal: flat('#98a1b8', { roughness: 0.35, metalness: 0.7 }),
    glow: flat('#05050a', { emissive: new THREE.Color(palette.glow), emissiveIntensity: 2.1 }),
  };
}

/** Яркий «неоновый» материал: значения цвета больше 1 подхватывает bloom. */
export function glowMaterial(color, intensity = 2, options = {}) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), ...options });
}

/** Полупрозрачное свечение, складывающееся с фоном. */
export function additiveMaterial(color, intensity = 1.5, opacity = 0.6) {
  return glowMaterial(color, intensity, {
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
