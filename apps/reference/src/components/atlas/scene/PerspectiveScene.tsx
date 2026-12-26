import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { AtlasPerspectiveId } from '@agency/atlas';
import { useAtlas } from '../store';
import { computePerspectiveLayout } from './layouts';
import OrbHalo from './OrbHalo';
import { ORB_HALO_SCALE, ORB_HOVER_SCALE, orbSegments, useOrbMaterial } from './orbs';
import { hexToRgb, SceneLabel, Segments } from './primitives';
import styles from '../Atlas.module.css';

function boundsOf(layout: ReturnType<typeof computePerspectiveLayout>) {
  const points: Array<[number, number, number]> = [
    ...layout.nodes.map((node) => node.position),
    ...layout.nodes.flatMap((node) => [
      node.labelPosition,
      [node.labelPosition[0] - 4, node.labelPosition[1], node.labelPosition[2]] as [
        number,
        number,
        number,
      ],
      [node.labelPosition[0] + 4, node.labelPosition[1], node.labelPosition[2]] as [
        number,
        number,
        number,
      ],
    ]),
    ...layout.nodes.flatMap((node) => node.files.map((file) => file.position)),
  ];
  for (const node of layout.nodes) {
    const reach = Math.max(node.radius * 1.2, 2);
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
  const width = Math.max(14, max[0]! - min[0]! + 8);
  const height = Math.max(14, Math.max(max[1]! - min[1]!, max[2]! - min[2]!) + 8);
  const radius = Math.max(12, Math.hypot(width, height) * 0.5);
  return { center, radius, width, height };
}

export default function PerspectiveScene({
  perspectiveId,
  lowTier,
}: {
  perspectiveId: AtlasPerspectiveId;
  reduced: boolean;
  lowTier: boolean;
}) {
  const manifest = useAtlas((s) => s.manifest)!;
  const selected = useAtlas((s) => s.selected);
  const hovered = useAtlas((s) => s.hovered);
  const focusGroup = useAtlas((s) => s.focusGroup);
  const select = useAtlas((s) => s.select);
  const setHovered = useAtlas((s) => s.setHovered);
  const setFocusGroup = useAtlas((s) => s.setFocusGroup);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as {
    target: THREE.Vector3;
    update: () => void;
  } | null;
  const invalidate = useThree((s) => s.invalidate);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const haloMeshRef = useRef<THREE.InstancedMesh>(null);
  const coreMaterial = useOrbMaterial('core');
  const haloMaterial = useOrbMaterial('halo');
  const segments = orbSegments(lowTier);
  const framed = useRef<string | null>(null);

  const narrow = size.width < 820;
  const layout = useMemo(
    () => computePerspectiveLayout(manifest, perspectiveId, narrow),
    [manifest, perspectiveId, narrow],
  );
  const files = useMemo(() => layout.nodes.flatMap((node) => node.files), [layout]);
  const groupOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const node of layout.nodes) for (const file of node.files) map.set(file.path, node.id);
    return map;
  }, [layout]);
  const selectedGroup = selected ? groupOf.get(selected) : undefined;
  const activeGroup = focusGroup ?? selectedGroup ?? layout.nodes[0]?.id ?? null;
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
      layout.mode === 'packs' ||
      layout.mode === 'ports';
    const persp = camera as THREE.PerspectiveCamera;
    const fov = ((persp.fov ?? 50) * Math.PI) / 180;
    const leftPad = narrow ? 22 : Math.min(size.width * 0.24, 312);
    const rightPad = narrow ? 18 : Math.min(size.width * 0.29, 384);
    const usableWidth = Math.max(260, size.width - leftPad - rightPad);
    const heightShare = wide ? 0.84 : narrow ? 0.5 : stacked ? 0.64 : 0.74;
    const widthShare = usableWidth / Math.max(size.width, 1);
    const canvasAspect = size.width / Math.max(size.height, 1);
    const fill = stacked ? (narrow ? 0.84 : 0.8) : narrow ? 0.82 : wide ? 0.94 : 0.9;
    const distH = frame.height / 2 / (Math.tan(fov / 2) * fill * heightShare);
    const distW =
      frame.width / 2 / (Math.tan(fov / 2) * Math.max(canvasAspect, 0.45) * fill * widthShare);
    const dist = Math.max(16, distH, distW);
    const panelShift = narrow ? 0 : ((rightPad - leftPad) / Math.max(size.width, 1)) * frame.width;
    if (stacked) {
      camera.position.set(
        frame.center[0] + dist * (narrow ? 0.16 : 0.34),
        frame.center[1] + dist * (narrow ? 0.28 : 0.3),
        frame.center[2] + dist * (narrow ? 0.88 : 0.84),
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
      frame.center[0] + panelShift,
      frame.center[1] - frame.height * (narrow ? 0.52 : stacked ? 0.11 : wide ? 0.08 : 0.04),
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
    const halo = haloMeshRef.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const haloMatrix = new THREE.Matrix4();
    const color = new THREE.Color();
    files.forEach((file, i) => {
      const lit = file.path === selected || file.path === hovered;
      const inGroup = !activeGroup || groupOf.get(file.path) === activeGroup;
      const scale = lit ? 1.38 * ORB_HOVER_SCALE : inGroup ? 1.38 : 1.08;
      matrix.makeScale(scale, scale, scale);
      matrix.setPosition(...file.position);
      mesh.setMatrixAt(i, matrix);
      if (halo) {
        const haloScale = lit ? scale * ORB_HALO_SCALE : 0;
        haloMatrix.makeScale(haloScale, haloScale, haloScale);
        haloMatrix.setPosition(...file.position);
        halo.setMatrixAt(i, haloMatrix);
      }
      color.set(file.color);
      color.multiplyScalar(lit ? 1 : inGroup ? 0.98 : 0.34);
      mesh.setColorAt(i, color);
      halo?.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    if (halo) {
      halo.instanceMatrix.needsUpdate = true;
      if (halo.instanceColor) halo.instanceColor.needsUpdate = true;
      halo.computeBoundingSphere();
    }
    invalidate();
  }, [files, selected, hovered, activeGroup, groupOf, invalidate, lowTier]);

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

  const labelPath = hovered ?? selected;
  const labelFile = labelPath ? files.find((file) => file.path === labelPath) : undefined;

  return (
    <group>
      {layout.nodes.map((node) =>
        layout.mode === 'columns' ? (
          <mesh key={node.id} position={node.position}>
            <cylinderGeometry args={[node.radius, node.radius * 1.05, node.height, 28]} />
            <meshBasicMaterial
              color={node.color}
              transparent
              opacity={activeGroup && activeGroup !== node.id ? 0.2 : 0.62}
              toneMapped={false}
            />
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
          layout.mode === 'packs' ||
          layout.mode === 'ports' ? (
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
            <meshBasicMaterial
              color={node.color}
              transparent
              opacity={activeGroup && activeGroup !== node.id ? 0.2 : 0.68}
              toneMapped={false}
            />
          </mesh>
        ) : (
          <mesh
            key={node.id}
            position={[node.position[0], node.position[1] - 0.15, node.position[2]]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[node.radius, node.radius + 0.22, 48]} />
            <meshBasicMaterial
              color={node.color}
              transparent
              opacity={activeGroup && activeGroup !== node.id ? 0.22 : 0.86}
              toneMapped={false}
            />
          </mesh>
        ),
      )}
      {files.length > 0 && (
        <instancedMesh
          ref={haloMeshRef}
          args={[undefined, undefined, files.length]}
          material={haloMaterial}
          raycast={() => null}
          frustumCulled={false}
        >
          <sphereGeometry args={[1, segments[0], segments[1]]} />
        </instancedMesh>
      )}
      {files.length > 0 && (
        <instancedMesh
          ref={meshRef}
          args={[undefined, undefined, files.length]}
          material={coreMaterial}
          onPointerMove={onMove}
          onPointerOut={() => {
            setHovered(null);
            document.body.style.cursor = '';
          }}
          onClick={(event) => {
            event.stopPropagation();
            const file = event.instanceId !== undefined ? files[event.instanceId] : undefined;
            if (file) {
              select(file.path);
              setFocusGroup(groupOf.get(file.path) ?? null);
            }
          }}
        >
          <sphereGeometry args={[1, segments[0], segments[1]]} />
        </instancedMesh>
      )}
      {labelFile && (
        <OrbHalo
          position={labelFile.position}
          color={labelFile.color}
          radius={1.38 * ORB_HOVER_SCALE}
        />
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
          <span
            className={styles.clusterLabel}
            data-active={activeGroup === node.id ? 'true' : undefined}
          >
            {node.label}{' '}
            <em>
              {node.total} {node.total === 1 ? 'file' : 'files'}
            </em>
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
