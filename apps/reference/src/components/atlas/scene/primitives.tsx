import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ComponentProps, type RefObject } from 'react';
import * as THREE from 'three';

const PULSE_VERTEX = /* glsl */ `
  attribute vec3 aEnd;
  attribute float aOffset;
  attribute float aSpeed;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float t = fract(aOffset + uTime * aSpeed);
    vec3 p = mix(position, aEnd, t);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (60.0 / -mv.z);
    vColor = aColor;
    vAlpha = sin(t * 3.14159);
  }
`;

const PULSE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d) * vAlpha;
    gl_FragColor = vec4(vColor * 1.8, a);
  }
`;

interface PulsesProps {
  /** Packed start/end pairs: [sx, sy, sz, ex, ey, ez] per segment. */
  segments: Float32Array;
  /** One rgb triple per segment. */
  colors: Float32Array;
  perSegment?: number;
  size?: number;
  speed?: number;
}

/** Glowing points travelling along segments to show direction (imports, data flow). */
export function Pulses({
  segments,
  colors,
  perSegment = 1,
  size = 1.2,
  speed = 0.22,
}: PulsesProps) {
  const geometry = useMemo(() => {
    const segmentCount = Math.floor(segments.length / 6);
    const count = segmentCount * perSegment;
    const start = new Float32Array(count * 3);
    const end = new Float32Array(count * 3);
    const offset = new Float32Array(count);
    const speeds = new Float32Array(count);
    const color = new Float32Array(count * 3);
    for (let s = 0; s < segmentCount; s += 1) {
      for (let k = 0; k < perSegment; k += 1) {
        const i = s * perSegment + k;
        start.set(segments.subarray(s * 6, s * 6 + 3), i * 3);
        end.set(segments.subarray(s * 6 + 3, s * 6 + 6), i * 3);
        color.set(colors.subarray(s * 3, s * 3 + 3), i * 3);
        offset[i] = (k / perSegment + ((s * 0.618) % 1)) % 1;
        speeds[i] = speed * (0.7 + ((s * 0.37) % 0.6));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(start, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 3));
    g.setAttribute('aOffset', new THREE.BufferAttribute(offset, 1));
    g.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
    return g;
  }, [segments, colors, perSegment, speed]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSize: { value: size },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        },
        vertexShader: PULSE_VERTEX,
        fragmentShader: PULSE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [size],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame((_, delta) => {
    material.uniforms.uTime!.value += delta;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

interface SegmentsProps {
  positions: Float32Array;
  colors: Float32Array;
  opacity?: number;
}

/** Additive line segments with per-vertex color. */
export function Segments({ positions, colors, opacity = 0.25 }: SegmentsProps) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }, [positions, colors]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineSegments geometry={geometry} frustumCulled={false}>
      <lineBasicMaterial
        vertexColors
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </lineSegments>
  );
}

/** Distant star dust that gives the scene depth. */
export function Starfield({ reduced }: { reduced: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const count = 1600;
    const positions = new Float32Array(count * 3);
    let seed = 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < count; i += 1) {
      const r = 260 + rand() * 340;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, delta) => {
    if (!reduced && ref.current) ref.current.rotation.y += delta * 0.006;
  });
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        color="#8f9bc4"
        size={1.4}
        sizeAttenuation={false}
        transparent
        opacity={0.55}
        depthWrite={false}
      />
    </points>
  );
}

export function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

/**
 * drei's `Html` with a fixed parent. By default its parent changes once pointer events connect,
 * which mounts a second React root on the same node and crashes when the first one unmounts.
 */
export function SceneLabel(props: Omit<ComponentProps<typeof Html>, 'portal' | 'ref'>) {
  const canvas = useThree((s) => s.gl.domElement);
  const portal = useMemo(
    () => ({ current: canvas.parentElement }) as RefObject<HTMLElement>,
    [canvas],
  );
  return <Html {...props} portal={portal} />;
}
