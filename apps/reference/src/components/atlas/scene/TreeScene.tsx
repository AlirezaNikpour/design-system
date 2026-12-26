import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ancestorFolders, useAtlas } from '../store';
import { computeTreeLayout, type TreeNode3D } from './layouts';
import OrbHalo from './OrbHalo';
import { ORB_HALO_SCALE, ORB_HOVER_SCALE, orbSegments, useOrbMaterial } from './orbs';
import { hexToRgb, SceneLabel } from './primitives';
import styles from '../Atlas.module.css';

const ACCENT = new THREE.Color('#7cf7d4');
const BRANCH_LINE = hexToRgb('#5a6a9a');
const FILE_LINE = hexToRgb('#343d5e');

function writeLines(
  nodes: TreeNode3D[],
  nodeIndex: Map<string, number>,
  current: Map<string, THREE.Vector3>,
  highlighted: Set<string>,
  positions: THREE.BufferAttribute,
  colors: THREE.BufferAttribute,
): number {
  let segment = 0;
  for (const node of nodes) {
    if (!node.parent) continue;
    const parent = current.get(node.parent);
    const pos = current.get(node.path);
    if (!parent || !pos) continue;
    const i = nodeIndex.get(node.path);
    if (i === undefined) continue;
    positions.setXYZ(segment * 2, parent.x, parent.y, parent.z);
    positions.setXYZ(segment * 2 + 1, pos.x, pos.y, pos.z);
    const lit = highlighted.has(node.path);
    const base = node.kind === 'file' ? FILE_LINE : BRANCH_LINE;
    const c = lit ? [ACCENT.r * 1.35, ACCENT.g * 1.35, ACCENT.b * 1.35] : base;
    colors.setXYZ(segment * 2, c[0]!, c[1]!, c[2]!);
    colors.setXYZ(segment * 2 + 1, c[0]!, c[1]!, c[2]!);
    segment += 1;
  }
  return segment;
}

export default function TreeScene({ reduced, lowTier }: { reduced: boolean; lowTier: boolean }) {
  const manifest = useAtlas((s) => s.manifest)!;
  const index = useAtlas((s) => s.index)!;
  const expanded = useAtlas((s) => s.expanded);
  const treeDensity = useAtlas((s) => s.treeDensity);
  const selected = useAtlas((s) => s.selected);
  const hovered = useAtlas((s) => s.hovered);
  const select = useAtlas((s) => s.select);
  const toggleFolder = useAtlas((s) => s.toggleFolder);
  const setHovered = useAtlas((s) => s.setHovered);
  const flyTo = useAtlas((s) => s.flyTo);
  const invalidate = useThree((s) => s.invalidate);

  const nodes = useMemo(
    () => computeTreeLayout(index, expanded, manifest.projectName, treeDensity),
    [index, expanded, manifest.projectName, treeDensity],
  );
  const folderNodes = useMemo(() => nodes.filter((n) => n.kind === 'folder'), [nodes]);
  const fileNodes = useMemo(() => nodes.filter((n) => n.kind === 'file'), [nodes]);
  const nodeIndex = useMemo(() => new Map(nodes.map((n, i) => [n.path, i])), [nodes]);

  const current = useRef(new Map<string, THREE.Vector3>());
  const animating = useRef(true);
  const folderMeshRef = useRef<THREE.InstancedMesh>(null);
  const fileMeshRef = useRef<THREE.InstancedMesh>(null);
  const fileHaloRef = useRef<THREE.InstancedMesh>(null);
  const coreMaterial = useOrbMaterial('core');
  const folderMaterial = useOrbMaterial('folder');
  const haloMaterial = useOrbMaterial('halo');
  const segments = orbSegments(lowTier);
  const lineRef = useRef<THREE.LineSegments>(null);
  const folderCap = Math.max(folderNodes.length, 1);
  const fileCap = Math.max(fileNodes.length, 1);
  const lineCap = Math.max(nodes.length, 1);

  const lineGeometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lineCap * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lineCap * 6), 3));
    return g;
  }, [lineCap]);
  useEffect(() => () => lineGeometry.dispose(), [lineGeometry]);

  const highlighted = useMemo(() => {
    if (!selected) return new Set<string>();
    return new Set([...ancestorFolders(selected), selected]);
  }, [selected]);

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

  const paintMesh = (
    mesh: THREE.InstancedMesh,
    items: TreeNode3D[],
    shape: 'folder' | 'file',
    halo = false,
  ) => {
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    items.forEach((node, i) => {
      const pos = current.current.get(node.path)!;
      const lit = node.path === hovered || node.path === selected;
      if (shape === 'folder') {
        const lift = lit ? ORB_HOVER_SCALE : 1;
        scale.set(node.size * 1.72 * lift, node.size * 0.78 * lift, node.size * 1.72 * lift);
      } else {
        const radius = node.size * (lit ? ORB_HOVER_SCALE : 1);
        scale.setScalar(halo ? (lit ? radius * ORB_HALO_SCALE : 0) : radius);
      }
      matrix.compose(pos, quaternion, scale);
      mesh.setMatrixAt(i, matrix);
      color.set(node.color);
      if (node.path === hovered) color.multiplyScalar(1);
      else if (highlighted.has(node.path)) color.multiplyScalar(1.04);
      else if (selected) color.multiplyScalar(0.28);
      else color.multiplyScalar(shape === 'folder' ? 0.94 : 0.98);
      mesh.setColorAt(i, color);
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  const writeBuffers = () => {
    const folderMesh = folderMeshRef.current;
    const fileMesh = fileMeshRef.current;
    if (folderMesh) paintMesh(folderMesh, folderNodes, 'folder');
    if (fileMesh) paintMesh(fileMesh, fileNodes, 'file');
    if (fileHaloRef.current) paintMesh(fileHaloRef.current, fileNodes, 'file', true);
    const positions = lineGeometry.getAttribute('position') as THREE.BufferAttribute;
    const colors = lineGeometry.getAttribute('color') as THREE.BufferAttribute;
    const segment = writeLines(nodes, nodeIndex, current.current, highlighted, positions, colors);
    lineGeometry.setDrawRange(0, segment * 2);
    positions.needsUpdate = true;
    colors.needsUpdate = true;
    if (folderMesh) folderMesh.computeBoundingSphere();
    if (fileMesh) fileMesh.computeBoundingSphere();
    if (fileHaloRef.current) fileHaloRef.current.computeBoundingSphere();
  };

  useLayoutEffect(() => {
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

  useEffect(() => {
    const { center, distance } = boundsRef.current;
    flyTo(center, distance);
  }, [flyTo, expanded, treeDensity]);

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
    if (node) flyTo(node.position, 36);
  }, [selected, nodes, nodeIndex, flyTo]);

  const pick =
    (items: TreeNode3D[]) =>
    (event: ThreeEvent<MouseEvent | PointerEvent>): TreeNode3D | undefined =>
      event.instanceId !== undefined ? items[event.instanceId] : undefined;

  const onNode = (node: TreeNode3D | undefined) => {
    if (!node) return;
    if (node.kind === 'folder') toggleFolder(node.path);
    select(node.path);
  };

  const labelDepth = treeDensity === 'compact' ? 4 : 2;
  const labels = folderNodes.filter(
    (node) =>
      node.depth === 0 ||
      highlighted.has(node.path) ||
      (node.expanded && node.depth <= labelDepth) ||
      node.path === hovered,
  );

  const hoverNode = hovered ? nodes[nodeIndex.get(hovered) ?? -1] : undefined;

  return (
    <group>
      <instancedMesh
        key={`f-${folderCap}`}
        ref={folderMeshRef}
        args={[undefined, undefined, folderCap]}
        material={folderMaterial}
        onPointerMove={(event) => {
          event.stopPropagation();
          const node = pick(folderNodes)(event);
          if (node) setHovered(node.path);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = '';
        }}
        onClick={(event) => {
          event.stopPropagation();
          onNode(pick(folderNodes)(event));
        }}
      >
        <sphereGeometry args={[1, segments[0], segments[1]]} />
      </instancedMesh>
      {fileNodes.length > 0 && (
        <instancedMesh
          key={`file-halo-${fileCap}`}
          ref={fileHaloRef}
          args={[undefined, undefined, fileCap]}
          material={haloMaterial}
          raycast={() => null}
          frustumCulled={false}
        >
          <sphereGeometry args={[1, segments[0], segments[1]]} />
        </instancedMesh>
      )}
      {fileNodes.length > 0 && (
        <instancedMesh
          key={`file-${fileCap}`}
          ref={fileMeshRef}
          args={[undefined, undefined, fileCap]}
          material={coreMaterial}
          onPointerMove={(event) => {
            event.stopPropagation();
            const node = pick(fileNodes)(event);
            if (node) setHovered(node.path);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHovered(null);
            document.body.style.cursor = '';
          }}
          onClick={(event) => {
            event.stopPropagation();
            onNode(pick(fileNodes)(event));
          }}
        >
          <sphereGeometry args={[1, segments[0], segments[1]]} />
        </instancedMesh>
      )}
      {hoverNode?.kind === 'file' && (
        <OrbHalo
          position={hoverNode.position}
          color={hoverNode.color}
          radius={hoverNode.size * ORB_HOVER_SCALE}
        />
      )}
      <lineSegments ref={lineRef} geometry={lineGeometry} frustumCulled={false}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={0.82}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>

      {labels.slice(0, 64).map((node) => {
        const pos = node.position;
        return (
          <SceneLabel
            key={node.path}
            position={[pos[0], pos[1] + node.size + 0.7, pos[2]]}
            center
            zIndexRange={[20, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <span
              className={styles.clusterLabel}
              data-active={highlighted.has(node.path) ? 'true' : 'false'}
              data-folder="true"
            >
              {node.name}
              {!node.expanded && node.path !== '.' && <em>+</em>}
            </span>
          </SceneLabel>
        );
      })}

      {hoverNode && (
        <SceneLabel
          position={hoverNode.position}
          zIndexRange={[40, 30]}
          style={{ pointerEvents: 'none' }}
        >
          <div className={styles.nodeLabel}>
            <strong>{hoverNode.name}</strong>
            <span>{hoverNode.kind === 'file' ? hoverNode.parent : hoverNode.path}</span>
          </div>
        </SceneLabel>
      )}
    </group>
  );
}
