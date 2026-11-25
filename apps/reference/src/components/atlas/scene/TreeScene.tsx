import { Html } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ancestorFolders, useAtlas } from '../store';
import { computeTreeLayout, type TreeNode3D } from './layouts';
import { hexToRgb } from './primitives';
import styles from '../Atlas.module.css';

const ACCENT = new THREE.Color('#7cf7d4');
/** Folder-to-folder branches read brighter than the file spokes beneath them. */
const BRANCH_LINE = hexToRgb('#4d5a84');
const FILE_LINE = hexToRgb('#252d47');

export default function TreeScene({ reduced }: { reduced: boolean }) {
  const manifest = useAtlas((s) => s.manifest)!;
  const index = useAtlas((s) => s.index)!;
  const expanded = useAtlas((s) => s.expanded);
  const selected = useAtlas((s) => s.selected);
  const hovered = useAtlas((s) => s.hovered);
  const select = useAtlas((s) => s.select);
  const toggleFolder = useAtlas((s) => s.toggleFolder);
  const setHovered = useAtlas((s) => s.setHovered);
  const flyTo = useAtlas((s) => s.flyTo);
  const invalidate = useThree((s) => s.invalidate);

  const nodes = useMemo(
    () => computeTreeLayout(index, expanded, manifest.projectName),
    [index, expanded, manifest.projectName],
  );
  const nodeIndex = useMemo(() => new Map(nodes.map((n, i) => [n.path, i])), [nodes]);

  /** Animated positions that spring toward the layout targets. */
  const current = useRef(new Map<string, THREE.Vector3>());
  const animating = useRef(true);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const lineRef = useRef<THREE.LineSegments>(null);
  const capacity = Math.max(nodes.length, 1);

  const lineGeometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(capacity * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(capacity * 6), 3));
    return g;
  }, [capacity]);
  useEffect(() => () => lineGeometry.dispose(), [lineGeometry]);

  const highlighted = useMemo(() => {
    if (!selected) return new Set<string>();
    return new Set([...ancestorFolders(selected), selected]);
  }, [selected]);

  // New nodes grow out of their parent's current position
  useLayoutEffect(() => {
    const map = current.current;
    for (const node of nodes) {
      if (map.has(node.path)) continue;
      const parentPos = node.parent ? map.get(node.parent) : undefined;
      map.set(node.path, parentPos ? parentPos.clone() : new THREE.Vector3(...node.position));
    }
    for (const key of [...map.keys()]) if (!nodeIndex.has(key)) map.delete(key);
    if (reduced) for (const node of nodes) map.get(node.path)!.set(...node.position);
    animating.current = true;
    invalidate();
  }, [nodes, nodeIndex, reduced, invalidate]);

  const writeBuffers = () => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const positions = lineGeometry.getAttribute('position') as THREE.BufferAttribute;
    const colors = lineGeometry.getAttribute('color') as THREE.BufferAttribute;
    let segment = 0;
    nodes.forEach((node, i) => {
      const pos = current.current.get(node.path)!;
      scale.setScalar(node.size);
      matrix.compose(pos, quaternion, scale);
      mesh.setMatrixAt(i, matrix);
      if (node.parent) {
        const parent = current.current.get(node.parent);
        if (parent) {
          positions.setXYZ(segment * 2, parent.x, parent.y, parent.z);
          positions.setXYZ(segment * 2 + 1, pos.x, pos.y, pos.z);
          const lit = highlighted.has(node.path);
          const base = node.kind === 'file' ? FILE_LINE : BRANCH_LINE;
          const c = lit ? [ACCENT.r * 1.4, ACCENT.g * 1.4, ACCENT.b * 1.4] : base;
          colors.setXYZ(segment * 2, c[0]!, c[1]!, c[2]!);
          colors.setXYZ(segment * 2 + 1, c[0]!, c[1]!, c[2]!);
          segment += 1;
        }
      }
    });
    lineGeometry.setDrawRange(0, segment * 2);
    positions.needsUpdate = true;
    colors.needsUpdate = true;
    mesh.count = nodes.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const color = new THREE.Color();
    nodes.forEach((node, i) => {
      color.set(node.color);
      // Stay below the bloom threshold so resting dots keep their hue instead of washing to white
      if (node.path === hovered) color.multiplyScalar(1.3);
      else if (highlighted.has(node.path)) color.multiplyScalar(1.1);
      else if (selected) color.multiplyScalar(0.25);
      else color.multiplyScalar(node.kind === 'folder' ? 0.7 : 0.6);
      mesh.setColorAt(i, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    writeBuffers();
    invalidate();
  });

  useFrame((_, delta) => {
    if (!animating.current) return;
    const k = reduced ? 1 : 1 - Math.pow(0.0008, Math.min(delta, 0.05));
    let moving = false;
    for (const node of nodes) {
      const pos = current.current.get(node.path);
      if (!pos) continue;
      const tx = node.position[0];
      const ty = node.position[1];
      const tz = node.position[2];
      pos.x += (tx - pos.x) * k;
      pos.y += (ty - pos.y) * k;
      pos.z += (tz - pos.z) * k;
      if (Math.abs(tx - pos.x) + Math.abs(ty - pos.y) + Math.abs(tz - pos.z) > 0.01) moving = true;
    }
    writeBuffers();
    animating.current = moving;
  });

  /** Centre and radius of the visible tree, used to frame the whole structure. */
  const bounds = useMemo(() => {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const node of nodes) {
      for (let k = 0; k < 3; k += 1) {
        min[k] = Math.min(min[k]!, node.position[k]!);
        max[k] = Math.max(max[k]!, node.position[k]!);
      }
    }
    const center: [number, number, number] = [
      ((min[0] ?? 0) + (max[0] ?? 0)) / 2,
      ((min[1] ?? 0) + (max[1] ?? 0)) / 2,
      ((min[2] ?? 0) + (max[2] ?? 0)) / 2,
    ];
    const radius = Math.hypot(
      (max[0] ?? 0) - (min[0] ?? 0),
      (max[1] ?? 0) - (min[1] ?? 0),
      (max[2] ?? 0) - (min[2] ?? 0),
    );
    return { center, distance: Math.max(42, radius * 0.62 + 14) };
  }, [nodes]);
  const boundsRef = useRef(bounds);
  boundsRef.current = bounds;

  // Only reframe when entering the view, not on every expand
  useEffect(() => {
    const { center, distance } = boundsRef.current;
    flyTo(center, distance);
  }, [flyTo]);

  const hadSelection = useRef(false);
  useEffect(() => {
    if (!selected) {
      if (hadSelection.current) {
        const { center, distance } = boundsRef.current;
        flyTo(center, distance);
      }
      hadSelection.current = false;
      return;
    }
    hadSelection.current = true;
    const node = nodes[nodeIndex.get(selected) ?? -1];
    if (node) flyTo(node.position, 42);
  }, [selected, nodes, nodeIndex, flyTo]);

  const nodeAt = (event: ThreeEvent<MouseEvent | PointerEvent>): TreeNode3D | undefined =>
    event.instanceId !== undefined ? nodes[event.instanceId] : undefined;

  // Label the root, substantial folders, and whatever is selected. Labelling every open folder
  // stacked names on top of each other near the root.
  const labels = nodes.filter(
    (node) =>
      node.kind === 'folder' &&
      (node.depth === 0 ||
        highlighted.has(node.path) ||
        (node.depth <= 2 && node.size >= 0.8 && node.expanded)),
  );
  const hoverNode = hovered ? nodes[nodeIndex.get(hovered) ?? -1] : undefined;

  return (
    <group>
      <instancedMesh
        key={capacity}
        ref={meshRef}
        args={[undefined, undefined, capacity]}
        onPointerMove={(event) => {
          event.stopPropagation();
          const node = nodeAt(event);
          if (node) setHovered(node.path);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = '';
        }}
        onClick={(event) => {
          event.stopPropagation();
          const node = nodeAt(event);
          if (!node) return;
          if (node.kind === 'folder') toggleFolder(node.path);
          select(node.path);
        }}
      >
        <icosahedronGeometry args={[1, 2]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <lineSegments ref={lineRef} geometry={lineGeometry} frustumCulled={false}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={0.7}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>

      {labels.slice(0, 48).map((node) => {
        const pos = node.position;
        return (
          <Html
            key={node.path}
            position={[pos[0], pos[1] + node.size + 0.9, pos[2]]}
            center
            zIndexRange={[20, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <span
              className={styles.clusterLabel}
              data-active={highlighted.has(node.path) ? 'true' : 'false'}
            >
              {node.name}
              {!node.expanded && node.path !== '.' && <em>+</em>}
            </span>
          </Html>
        );
      })}

      {hoverNode && hoverNode.kind === 'file' && (
        <Html
          position={hoverNode.position}
          zIndexRange={[40, 30]}
          style={{ pointerEvents: 'none' }}
        >
          <div className={styles.nodeLabel}>
            <strong>{hoverNode.name}</strong>
            <span>{hoverNode.parent}</span>
          </div>
        </Html>
      )}
    </group>
  );
}
