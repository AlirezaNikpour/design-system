import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { roleColor } from '../../../lib/role-colors';
import { positionOf, useAtlas } from '../store';
import { hexToRgb, Pulses, Segments, SceneLabel } from './primitives';
import styles from '../Atlas.module.css';

const ACCENT: [number, number, number] = hexToRgb('#7cf7d4');
const MAX_AMBIENT_PULSES = 1400;

export default function Galaxy({ reduced, lowTier }: { reduced: boolean; lowTier: boolean }) {
  const manifest = useAtlas((s) => s.manifest)!;
  const index = useAtlas((s) => s.index)!;
  const positions = useAtlas((s) => s.positions)!;
  const selected = useAtlas((s) => s.selected);
  const hovered = useAtlas((s) => s.hovered);
  const select = useAtlas((s) => s.select);
  const setHovered = useAtlas((s) => s.setHovered);
  const flyTo = useAtlas((s) => s.flyTo);
  const invalidate = useThree((s) => s.invalidate);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const files = manifest.files;

  const scales = useMemo(
    () =>
      files.map((f) => 0.32 + Math.log2(f.lines + 1) * 0.07 + Math.sqrt(f.dependents.length) * 0.2),
    [files],
  );

  const radius = useMemo(() => {
    let max = 1;
    for (let i = 0; i < positions.length; i += 3) {
      max = Math.max(max, Math.hypot(positions[i]!, positions[i + 1]!, positions[i + 2]!));
    }
    return max;
  }, [positions]);

  /** Files to keep lit: the selection plus everything it imports and everything importing it. */
  const focusSet = useMemo(() => {
    if (!selected) return null;
    const file = index.files.get(selected);
    if (file) return new Set([file.path, ...file.imports, ...file.dependents]);
    if (index.folders.has(selected)) {
      const prefix = selected === '.' ? '' : `${selected}/`;
      return new Set(files.filter((f) => f.path.startsWith(prefix)).map((f) => f.path));
    }
    return null;
  }, [selected, index, files]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3();
    files.forEach((_, i) => {
      pos.set(positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!);
      scale.setScalar(scales[i]!);
      matrix.compose(pos, quaternion, scale);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    invalidate();
  }, [files, positions, scales, invalidate]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const color = new THREE.Color();
    files.forEach((file, i) => {
      color.set(roleColor(file.role));
      if (focusSet && !focusSet.has(file.path)) color.multiplyScalar(0.1);
      else if (file.path === selected || file.path === hovered) color.multiplyScalar(1.6);
      else color.multiplyScalar(focusSet ? 1.5 : 1.15);
      mesh.setColorAt(i, color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [files, focusSet, selected, hovered, invalidate]);

  // Frame the whole galaxy whenever a new layout arrives
  useEffect(() => {
    flyTo([0, 0, 0], radius * 2.3);
  }, [radius, flyTo]);

  // Fly to the selection, and back out to the whole galaxy when it is cleared
  const hadSelection = useRef(false);
  useEffect(() => {
    if (!selected) {
      if (hadSelection.current) flyTo([0, 0, 0], radius * 2.3);
      hadSelection.current = false;
      return;
    }
    hadSelection.current = true;
    const point = positionOf(selected, index, positions);
    if (point) {
      flyTo(point, 34);
      return;
    }
    if (focusSet && focusSet.size > 0) {
      const center = new THREE.Vector3();
      let n = 0;
      for (const path of focusSet) {
        const p = positionOf(path, index, positions);
        if (p) {
          center.add(new THREE.Vector3(...p));
          n += 1;
        }
      }
      if (n > 0)
        flyTo(center.divideScalar(n).toArray() as [number, number, number], 18 + Math.sqrt(n) * 4);
    }
  }, [selected, index, positions, focusSet, flyTo, radius]);

  const edges = useMemo(() => {
    const importEdges = manifest.edges.filter((e) => e.kind !== 'route');
    const linePositions = new Float32Array(importEdges.length * 6);
    const lineColors = new Float32Array(importEdges.length * 6);
    const focusLines: number[] = [];
    importEdges.forEach((edge, i) => {
      const a = index.order.get(edge.from);
      const b = index.order.get(edge.to);
      if (a === undefined || b === undefined) return;
      linePositions.set(positions.subarray(a * 3, a * 3 + 3), i * 6);
      linePositions.set(positions.subarray(b * 3, b * 3 + 3), i * 6 + 3);
      const ca = hexToRgb(roleColor(files[a]!.role));
      const cb = hexToRgb(roleColor(files[b]!.role));
      lineColors.set(ca, i * 6);
      lineColors.set(cb, i * 6 + 3);
      if (selected && (edge.from === selected || edge.to === selected)) focusLines.push(i);
    });
    const focusPositions = new Float32Array(focusLines.length * 6);
    const focusColors = new Float32Array(focusLines.length * 6);
    const focusPulseColors = new Float32Array(focusLines.length * 3);
    focusLines.forEach((edgeIndex, j) => {
      focusPositions.set(linePositions.subarray(edgeIndex * 6, edgeIndex * 6 + 6), j * 6);
      focusColors.set([...ACCENT, ...ACCENT], j * 6);
      focusPulseColors.set(ACCENT, j * 3);
    });
    const ambientCount = Math.min(importEdges.length, MAX_AMBIENT_PULSES);
    const ambientSegments = linePositions.subarray(0, ambientCount * 6);
    const ambientColors = new Float32Array(ambientCount * 3);
    for (let i = 0; i < ambientCount; i += 1)
      ambientColors.set(lineColors.subarray(i * 6 + 3, i * 6 + 6), i * 3);
    return {
      linePositions,
      lineColors,
      focusPositions,
      focusColors,
      focusPulseColors,
      ambientSegments,
      ambientColors,
    };
  }, [manifest.edges, index, positions, files, selected]);

  const clusterLabels = useMemo(() => {
    const groups = new Map<string, { sum: THREE.Vector3; count: number }>();
    files.forEach((file, i) => {
      const group = groups.get(file.cluster) ?? { sum: new THREE.Vector3(), count: 0 };
      group.sum.add(
        new THREE.Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]),
      );
      group.count += 1;
      groups.set(file.cluster, group);
    });
    return [...groups.entries()]
      .filter(([, g]) => g.count >= 3)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 12)
      .map(([cluster, g]) => ({
        cluster,
        count: g.count,
        position: g.sum
          .divideScalar(g.count)
          .add(new THREE.Vector3(0, 2.6, 0))
          .toArray() as [number, number, number],
      }));
  }, [files, positions]);

  const onMove = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    const file = event.instanceId !== undefined ? files[event.instanceId] : undefined;
    if (file) setHovered(file.path);
    document.body.style.cursor = 'pointer';
  };

  const labelPath = hovered ?? selected;
  const labelFile = labelPath ? index.files.get(labelPath) : undefined;
  const labelPosition = labelFile ? positionOf(labelFile.path, index, positions) : null;

  return (
    <group>
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, files.length]}
        onPointerMove={onMove}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = '';
        }}
        onClick={(event) => {
          event.stopPropagation();
          const file = event.instanceId !== undefined ? files[event.instanceId] : undefined;
          if (file) select(file.path);
        }}
      >
        <sphereGeometry args={[1, 18, 14]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      <Segments
        positions={edges.linePositions}
        colors={edges.lineColors}
        opacity={focusSet ? 0.05 : 0.16}
      />
      {edges.focusPositions.length > 0 && (
        <Segments positions={edges.focusPositions} colors={edges.focusColors} opacity={0.85} />
      )}

      {!reduced && !lowTier && !focusSet && (
        <Pulses
          segments={edges.ambientSegments}
          colors={edges.ambientColors}
          size={0.9}
          speed={0.18}
        />
      )}
      {!reduced && edges.focusPositions.length > 0 && (
        <Pulses
          segments={edges.focusPositions}
          colors={edges.focusPulseColors}
          perSegment={3}
          size={1.6}
          speed={0.35}
        />
      )}

      {!focusSet &&
        clusterLabels.map((label) => (
          <SceneLabel
            key={label.cluster}
            position={label.position}
            center
            zIndexRange={[20, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <span className={styles.clusterLabel}>
              {label.cluster} <em>{label.count}</em>
            </span>
          </SceneLabel>
        ))}

      {labelFile && labelPosition && (
        <SceneLabel
          position={labelPosition}
          zIndexRange={[40, 30]}
          style={{ pointerEvents: 'none' }}
        >
          <div className={styles.nodeLabel}>
            <span
              className={styles.dot}
              style={{ backgroundColor: roleColor(labelFile.role) }}
              aria-hidden="true"
            />
            <strong>{labelFile.name}</strong>
            <span>{labelFile.route ?? labelFile.dir}</span>
          </div>
        </SceneLabel>
      )}
    </group>
  );
}
