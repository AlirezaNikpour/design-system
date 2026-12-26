import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

const ORB_VERTEX = /* glsl */ `
#include <common>
#include <color_pars_vertex>
varying vec3 vOrbNormal;
varying vec3 vOrbView;
varying vec3 vOrbColor;
void main() {
  #include <color_vertex>
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  vOrbNormal = normalize(transformedNormal);
  vOrbView = normalize(-mvPosition.xyz);
  #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
    vOrbColor = vColor.rgb;
  #else
    vOrbColor = vec3(1.0);
  #endif
}
`;

/** Crystal bead: dark glass body, luminous core, crisp rim, and a tight specular. */
const ORB_FRAGMENT = /* glsl */ `
varying vec3 vOrbNormal;
varying vec3 vOrbView;
varying vec3 vOrbColor;
uniform float uGlow;
void main() {
  vec3 normal = normalize(vOrbNormal);
  vec3 viewDir = normalize(vOrbView);
  float facing = clamp(dot(normal, viewDir), 0.0, 1.0);
  // Wider rim so a bead still reads as glass when the overview shrinks it to a few pixels.
  float fresnel = pow(1.0 - facing, 2.35);
  vec3 lightDir = normalize(vec3(-0.4, 0.82, 0.42));
  float wrap = clamp(dot(normal, lightDir) * 0.55 + 0.45, 0.0, 1.0);
  vec3 halfDir = normalize(lightDir + viewDir);
  float spec = pow(clamp(dot(normal, halfDir), 0.0, 1.0), 42.0);
  float sheen = pow(clamp(dot(normal, halfDir), 0.0, 1.0), 10.0);
  vec3 shadow = vOrbColor * 0.14;
  vec3 lit = vOrbColor * (0.58 + wrap * 0.62);
  vec3 body = mix(shadow, lit, pow(facing, 0.42));
  body += vOrbColor * pow(facing, 1.8) * 0.34;
  body += mix(vOrbColor, vec3(1.0), 0.28) * fresnel * 0.62;
  body += vec3(1.0, 0.98, 0.94) * (spec * 0.86 + sheen * 0.1);
  // Dark limb keeps neighboring beads separate without a cloudy halo.
  body *= mix(0.72, 1.0, smoothstep(0.0, 0.22, facing));
  body = min(body * uGlow, vec3(1.22));
  gl_FragColor = vec4(body, 1.0);
}
`;

/** Soft corona. Kept tight so neighboring beads stay separate. */
const HALO_FRAGMENT = /* glsl */ `
varying vec3 vOrbNormal;
varying vec3 vOrbView;
varying vec3 vOrbColor;
uniform float uGlow;
void main() {
  vec3 normal = normalize(vOrbNormal);
  vec3 viewDir = normalize(vOrbView);
  float facing = clamp(dot(normal, viewDir), 0.0, 1.0);
  // Peak just outside the core, then fade before the outer silhouette so the corona stays soft.
  float band = smoothstep(0.0, 0.38, facing) * (1.0 - smoothstep(0.4, 0.86, facing));
  float alpha = band * 0.28 * uGlow;
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(vOrbColor * 1.15, alpha);
}
`;

/** Folder token: flatter light, stronger rim, so it reads as a container rather than a file. */
const FOLDER_FRAGMENT = /* glsl */ `
varying vec3 vOrbNormal;
varying vec3 vOrbView;
varying vec3 vOrbColor;
uniform float uGlow;
void main() {
  vec3 normal = normalize(vOrbNormal);
  vec3 viewDir = normalize(vOrbView);
  float facing = clamp(dot(normal, viewDir), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 1.9);
  vec3 lightDir = normalize(vec3(-0.28, 0.9, 0.32));
  float wrap = clamp(dot(normal, lightDir) * 0.4 + 0.6, 0.0, 1.0);
  vec3 halfDir = normalize(lightDir + viewDir);
  float spec = pow(clamp(dot(normal, halfDir), 0.0, 1.0), 48.0);
  vec3 body = vOrbColor * (0.28 + wrap * 0.5);
  body += vOrbColor * facing * 0.18;
  body += mix(vOrbColor, vec3(1.0), 0.4) * fresnel * 1.25;
  body += vec3(1.0, 0.98, 0.95) * spec * 0.7;
  gl_FragColor = vec4(body * uGlow, 1.0);
}
`;

export const ORB_HALO_SCALE = 1.38;
export const ORB_HOVER_SCALE = 1.18;

export type OrbKind = 'core' | 'halo' | 'folder';

/** Designed file-orb radius. Importance changes size only a little, so the field stays even. */
export function fileOrbScale(lines: number, dependents: number): number {
  const mass = Math.log2(lines + 2) * 0.032 + Math.sqrt(Math.max(dependents, 0)) * 0.055;
  return THREE.MathUtils.clamp(1.18 + mass, 1.18, 1.62);
}

export function createOrbMaterial(kind: OrbKind = 'core'): THREE.ShaderMaterial {
  const fragmentShader =
    kind === 'halo' ? HALO_FRAGMENT : kind === 'folder' ? FOLDER_FRAGMENT : ORB_FRAGMENT;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uGlow: { value: kind === 'halo' ? 1 : kind === 'folder' ? 1.02 : 1.04 },
    },
    vertexShader: ORB_VERTEX,
    fragmentShader,
    transparent: kind === 'halo',
    depthWrite: kind !== 'halo',
    blending: kind === 'halo' ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: false,
  });
  return material;
}

export function useOrbMaterial(kind: OrbKind = 'core'): THREE.ShaderMaterial {
  const material = useMemo(() => createOrbMaterial(kind), [kind]);
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

export function orbSegments(lowTier: boolean): [number, number] {
  return lowTier ? [20, 14] : [36, 24];
}
