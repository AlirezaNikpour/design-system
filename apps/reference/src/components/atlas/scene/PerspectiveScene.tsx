import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { AtlasPerspectiveId } from '@agency/atlas';
import { useAtlas } from '../store';
import { computePerspectiveLayout } from './layouts';
import { hexToRgb, SceneLabel, Segments } from './primitives';
import styles from '../Atlas.module.css';

function boundsOf(layout: ReturnType<typeof computePerspectiveLayout>) {
  const points: Array<[number, number, number]> = [
    ...layout.nodes.map((node) => node.position),
    ...layout.nodes.map((node) => node.labelPosition),
    ...layout.nodes.flatMap((node) => node.files.map((file) => file.position)),
  ];
  for (const node of layout.nodes) {
    const reach = Math.max(node.radius * 1.35, 2);
    points.push(
      [node.position[0] - reach, node.position[1] - node.height, node.position[2] - reach],
      [node.position[0] + reach, node.position[1] + node.height + 1.2, node.position[2] + reach],
    );
  }
  if (points.length === 0) {
    return {
      center: [0, 0, 0] as [number, number, number],
      radius: 20,
      width: 24,
      height: 24,
    };
  }
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const point of points) {
    for (let i = 0; i < 3; i += 1) {
      min[i] = Math.min(min[i]!, point[i]!);
      max[i] = Math.max(max[i]!, point[i]!);
    }
  }
  const center: [number, number, number] = [
    (min[0]! + max[0]!) / 2,
    (min[1]! + max[1]!) / 2,
    (min[2]! + max[2]!) / 2,
  ];
  const width = Math.max(16, max[0]! - min[0]! + 18);
  const height = Math.max(16, Math.max(max[1]! - min[1]!, max[2]! - min[2]!) + 14);
  const radius = Math.max(12, Math.hypot(width, height) * 0.5);
  return { center, radius, width, height };
}

export default function PerspectiveScene({
  perspectiveId,
}: {
  perspectiveId: AtlasPerspectiveId;
  reduced: boolean;
}) {
  const manifest = useAtlas((s) => s.manifest)!;
  const selected = useAtlas((s) => s.selected);
  const hovered = useAtlas((s) => s.hovered);
  const select = useAtlas((s) => s.select);
  const setHovered = useAtlas((s) => s.setHovered);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as {
    target: THREE.Vector3;
    update: () => void;
  } | null;
  const invalidate = useThree((s) => s.invalidate);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const framed = useRef<string | null>(null);

  const narrow = size.width < 820;
  const layout = useMemo(
    () => computePerspectiveLayout(manifest, perspectiveId, narrow),
    [manifest, perspectiveId, narrow],
  );
  const files = useMemo(() => layout.nodes.flatMap((node) => node.files), [layout]);
  const frame = useMemo(() => boundsOf(layout), [layout]);

  useFrame(() => {
    const key = `${perspectiveId}:${layout.mode}:${layout.nodes.length}:${frame.radius.toFixed(1)}:${size.width}x${size.height}`;
    if (framed.current === key) return;
    if (!controls) return;
    const stacked =
      layout.mode === 'layers' ||
      layout.mode === 'strata' ||
      layout.mode === 'board' ||
      layout.mode === 'plan' ||
      layout.mode === 'stageset' ||
      narrow;
    const wide =
      layout.mode === 'columns' ||
      layout.mode === 'pipeline' ||
      layout.mode === 'banks' ||
      layout.mode === 'stages' ||
      layout.mode === 'wall' ||
      layout.mode === 'path' ||
      layout.mode === 'clock' ||
      layout.mode === 'fork' ||
      layout.mode === 'bench' ||
      layout.mode === 'leak' ||
      layout.mode === 'trust' ||
      layout.mode === 'race' ||
      layout.mode === 'tempo' ||
      layout.mode === 'forge' ||
      layout.mode === 'packs';
    const persp = camera as THREE.PerspectiveCamera;
    const fov = ((persp.fov ?? 50) * Math.PI) / 180;
    const leftPad = narrow ? 12 : Math.min(size.width * 0.24, 320);
    const rightPad = narrow ? 12 : Math.min(size.width * 0.3, 400);
    const usableWidth = Math.max(260, size.width - leftPad - rightPad);
    const heightShare = wide ? 0.78 : narrow ? 0.46 : 0.74;
    const widthShare = usableWidth / Math.max(size.width, 1);
    const canvasAspect = size.width / Math.max(size.height, 1);
    const fill = stacked ? (narrow ? 0.84 : 0.92) : narrow ? 0.84 : 0.92;
    const distH = frame.height / 2 / (Math.tan(fov / 2) * fill * heightShare);
    const distW =
      frame.width / 2 / (Math.tan(fov / 2) * Math.max(canvasAspect, 0.45) * fill * widthShare);
    const dist = Math.max(18, distH, distW);
    if (stacked) {
      camera.position.set(
        frame.center[0] + dist * (narrow ? 0.18 : 0.42),
        frame.center[1] + dist * (narrow ? 0.16 : 0.12),
        frame.center[2] + dist * (narrow ? 0.92 : 0.9),
      );
    } else if (wide) {
      camera.position.set(
        frame.center[0] + dist * 0.06,
        frame.center[1] + dist * 0.38,
        frame.center[2] + dist * 0.9,
      );
    } else {
      camera.position.set(
        frame.center[0] + dist * 0.16,
        frame.center[1] + dist * 0.38,
        frame.center[2] + dist * 0.88,
      );
    }
    // Keep the map between the view tabs and the guide card.
    controls.target.set(
      frame.center[0],
      frame.center[1] - frame.height * (narrow ? 0.78 : stacked ? 0.1 : 0.04),
      frame.center[2],
    );
    controls.update();
    framed.current = key;
    invalidate();
  });

  useLayoutEffect(() => {
    framed.current = null;
  }, [perspectiveId, layout]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    files.forEach((file, i) => {
      const lit = file.path === selected || file.path === hovered;
      matrix.makeScale(lit ? 1.35 : 1.08, lit ? 1.35 : 1.08, lit ? 1.35 : 1.08);
      matrix.setPosition(...file.position);
      mesh.setMatrixAt(i, matrix);
      color.set(file.color);
      color.multiplyScalar(lit ? 2.2 : 1.2);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    invalidate();
  }, [files, selected, hovered, invalidate]);

  const lines = useMemo(() => {
    const positions: number[] = [];
    const colors: number[] = [];
    for (const link of layout.links) {
      positions.push(...link.from, ...link.to);
      const c = hexToRgb('#7cf7d4');
      colors.push(...c, ...c);
    }
    return { positions: new Float32Array(positions), colors: new Float32Array(colors) };
  }, [layout]);

  const onMove = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    const file = event.instanceId !== undefined ? files[event.instanceId] : undefined;
    if (file) setHovered(file.path);
    document.body.style.cursor = 'pointer';
  };

  const labelFile = files.find((file) => file.path === (hovered ?? selected));

  return (
    <group>
      {layout.nodes.map((node) =>
        layout.mode === 'columns' ? (
          <mesh key={node.id} position={node.position}>
            <cylinderGeometry args={[node.radius, node.radius * 1.05, node.height, 28]} />
            <meshBasicMaterial color={node.color} transparent opacity={0.55} toneMapped={false} />
          </mesh>
        ) : layout.mode === 'layers' ||
          layout.mode === 'strata' ||
          layout.mode === 'board' ||
          layout.mode === 'plan' ||
          layout.mode === 'stageset' ||
          layout.mode === 'stages' ||
          layout.mode === 'wall' ||
          layout.mode === 'path' ||
          layout.mode === 'clock' ||
          layout.mode === 'fork' ||
          layout.mode === 'bench' ||
          layout.mode === 'pipeline' ||
          layout.mode === 'trust' ||
          layout.mode === 'race' ||
          layout.mode === 'tempo' ||
          layout.mode === 'forge' ||
          layout.mode === 'leak' ||
          layout.mode === 'banks' ||
          layout.mode === 'packs' ? (
          <mesh key={node.id} position={node.position}>
            <boxGeometry
              args={[
                node.radius *
                  (layout.mode === 'layers' ||
                  layout.mode === 'strata' ||
                  layout.mode === 'board' ||
                  layout.mode === 'plan' ||
                  layout.mode === 'stageset'
                    ? 2.4
                    : 1.85),
                layout.mode === 'layers' ||
                layout.mode === 'strata' ||
                layout.mode === 'board' ||
                layout.mode === 'plan' ||
                layout.mode === 'stageset'
                  ? 0.28
                  : 0.26,
                node.radius *
                  (layout.mode === 'layers' ||
                  layout.mode === 'strata' ||
                  layout.mode === 'board' ||
                  layout.mode === 'plan' ||
                  layout.mode === 'stageset'
                    ? 1.7
                    : 1.25),
              ]}
            />
            <meshBasicMaterial color={node.color} transparent opacity={0.58} toneMapped={false} />
          </mesh>
        ) : (
          <mesh
            key={node.id}
            position={[node.position[0], node.position[1] - 0.15, node.position[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[node.radius, node.radius + 0.22, 48]} />
            <meshBasicMaterial color={node.color} transparent opacity={0.78} toneMapped={false} />
          </mesh>
        ),
      )}
      {files.length > 0 && (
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
          <sphereGeometry args={[1.18, 16, 12]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
      )}
      {lines.positions.length > 0 && (
        <Segments positions={lines.positions} colors={lines.colors} opacity={0.32} />
      )}
      {layout.nodes.map((node) => (
        <SceneLabel
          key={`label-${node.id}`}
          position={node.labelPosition}
          center
          zIndexRange={[20, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span className={styles.clusterLabel}>
            {node.label} <em>{node.total}</em>
          </span>
        </SceneLabel>
      ))}
      {labelFile && !narrow && (
        <SceneLabel
          position={labelFile.position}
          center
          zIndexRange={[40, 30]}
          style={{ pointerEvents: 'none' }}
        >
          <div className={styles.nodeLabel}>
            <strong>{labelFile.path.split('/').pop()}</strong>
            <span>{labelFile.path}</span>
          </div>
        </SceneLabel>
      )}
    </group>
  );
}
