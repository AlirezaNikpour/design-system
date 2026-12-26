import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { roleColor } from '../../../lib/role-colors';
import { useAtlas } from '../store';
import { computeFlowLayout, flowStagesFor, LANE_COLORS } from './layouts';
import OrbHalo from './OrbHalo';
import { ORB_HALO_SCALE, ORB_HOVER_SCALE, orbSegments, useOrbMaterial } from './orbs';
import { hexToRgb, Pulses, Segments, SceneLabel } from './primitives';
import styles from '../Atlas.module.css';

export default function FlowScene({ reduced, lowTier }: { reduced: boolean; lowTier: boolean }) {
  const manifest = useAtlas((s) => s.manifest)!;
  const index = useAtlas((s) => s.index)!;
  const selected = useAtlas((s) => s.selected);
  const hovered = useAtlas((s) => s.hovered);
  const select = useAtlas((s) => s.select);
  const setHovered = useAtlas((s) => s.setHovered);
  const flyTo = useAtlas((s) => s.flyTo);
  const flowStep = useAtlas((s) => s.flowStep);
  const invalidate = useThree((s) => s.invalidate);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const haloMeshRef = useRef<THREE.InstancedMesh>(null);
  const coreMaterial = useOrbMaterial('core');
  const haloMaterial = useOrbMaterial('halo');
  const segments = orbSegments(lowTier);

  const activeFlowId = useAtlas((s) => s.activeRuntimeFlowId);
  const layout = useMemo(
    () => computeFlowLayout(manifest, flowStagesFor(manifest, activeFlowId)),
    [manifest, activeFlowId],
  );
  const nodes = useMemo(() => layout.stages.flatMap((stage) => stage.files), [layout]);
  const nodeStage = useMemo(
    () => layout.stages.flatMap((stage) => stage.files.map(() => stage.index)),
    [layout],
  );
  const laneOutlines = useMemo(
    () =>
      layout.stages.map((s) => new THREE.EdgesGeometry(new THREE.PlaneGeometry(s.depth, s.height))),
    [layout],
  );
  useEffect(() => () => laneOutlines.forEach((g) => g.dispose()), [laneOutlines]);
  const positionByPath = useMemo(() => new Map(nodes.map((n) => [n.path, n.position])), [nodes]);
  const width = useMemo(
    () =>
      layout.stages.length ? layout.stages[layout.stages.length - 1]!.x - layout.stages[0]!.x : 10,
    [layout],
  );

  const neighborhood = useMemo(() => {
    if (!selected) return null;
    const file = index.files.get(selected);
    return file ? new Set([file.path, ...file.imports, ...file.dependents]) : null;
  }, [selected, index]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    const halo = haloMeshRef.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const haloMatrix = new THREE.Matrix4();
    const color = new THREE.Color();
    nodes.forEach((node, i) => {
      const lit = node.path === selected || node.path === hovered;
      const radius = lit ? 1.18 * ORB_HOVER_SCALE : 1.18;
      matrix.makeScale(radius, radius, radius);
      matrix.setPosition(...node.position);
      mesh.setMatrixAt(i, matrix);
      if (halo) {
        const haloRadius = lit ? radius * ORB_HALO_SCALE : 0;
        haloMatrix.makeScale(haloRadius, haloRadius, haloRadius);
        haloMatrix.setPosition(...node.position);
        halo.setMatrixAt(i, haloMatrix);
      }
      color.set(node.color);
      if (lit) color.multiplyScalar(1);
      else if (flowStep !== null && nodeStage[i] !== flowStep) color.multiplyScalar(0.16);
      else if (neighborhood && !neighborhood.has(node.path)) color.multiplyScalar(0.22);
      else color.multiplyScalar(1.04);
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
  }, [nodes, nodeStage, selected, hovered, neighborhood, flowStep, invalidate, lowTier]);

  useEffect(() => {
    flyTo([0, 0, 0], Math.max(24, width * 1.02));
  }, [width, flyTo]);

  // Zoom to one layer when the guide steps through the flow
  const hadStep = useRef(false);
  useEffect(() => {
    if (flowStep === null) {
      if (hadStep.current) flyTo([0, 0, 0], Math.max(24, width * 1.02));
      hadStep.current = false;
      return;
    }
    hadStep.current = true;
    const stage = layout.stages[flowStep];
    if (stage) flyTo([stage.x, 0, 0], Math.max(stage.height, stage.depth) * 2.2 + 8);
  }, [flowStep, layout, width, flyTo]);

  const hadSelection = useRef(false);
  useEffect(() => {
    if (!selected) {
      if (hadSelection.current) flyTo([0, 0, 0], Math.max(24, width * 1.02));
      hadSelection.current = false;
      return;
    }
    hadSelection.current = true;
    const p = positionByPath.get(selected);
    if (p) flyTo(p, 28);
  }, [selected, positionByPath, flyTo, width]);

  /** Stage-to-stage pulse lanes plus the real cross-stage imports. */
  const flows = useMemo(() => {
    const laneSegments: number[] = [];
    const laneColors: number[] = [];
    for (let i = 0; i < layout.stages.length - 1; i += 1) {
      const a = layout.stages[i]!;
      const b = layout.stages[i + 1]!;
      const c = hexToRgb(LANE_COLORS[i % LANE_COLORS.length]!);
      for (let k = 0; k < 14; k += 1) {
        const y = ((k % 7) - 3) * (Math.min(a.height, b.height) / 8);
        const z = (Math.floor(k / 7) - 0.5) * 2.4;
        laneSegments.push(a.x + 0.6, y, z, b.x - 0.6, y * 0.9, z);
        laneColors.push(...c);
      }
    }
    const linkPositions: number[] = [];
    const linkColors: number[] = [];
    for (const [from, to] of layout.links) {
      const a = positionByPath.get(from);
      const b = positionByPath.get(to);
      if (!a || !b) continue;
      const lit = selected !== null && (from === selected || to === selected);
      if (selected && !lit) continue;
      linkPositions.push(...a, ...b);
      const c = lit ? [0.49, 0.97, 0.83] : [0.35, 0.4, 0.6];
      linkColors.push(...c, ...c);
    }
    return {
      laneSegments: new Float32Array(laneSegments),
      laneColors: new Float32Array(laneColors),
      linkPositions: new Float32Array(linkPositions),
      linkColors: new Float32Array(linkColors),
    };
  }, [layout, positionByPath, selected]);

  const nodeAt = (event: ThreeEvent<MouseEvent | PointerEvent>) =>
    event.instanceId !== undefined ? nodes[event.instanceId] : undefined;
  const hoverPath = hovered ?? selected;
  const hoverFile = hoverPath ? index.files.get(hoverPath) : undefined;
  const hoverPos = hoverPath ? positionByPath.get(hoverPath) : undefined;

  return (
    <group>
      {layout.stages.map((stage, i) => {
        const color = LANE_COLORS[i % LANE_COLORS.length]!;
        const dimmed = flowStep !== null && flowStep !== i;
        return (
          <group key={stage.id} position={[stage.x, 0, 0]}>
            <mesh rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[stage.depth, stage.height]} />
              <meshBasicMaterial
                color={color}
                transparent
                opacity={dimmed ? 0.015 : 0.1}
                side={THREE.DoubleSide}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            <lineSegments rotation={[0, Math.PI / 2, 0]} geometry={laneOutlines[i]}>
              <lineBasicMaterial
                color={color}
                transparent
                opacity={dimmed ? 0.12 : 0.7}
                toneMapped={false}
              />
            </lineSegments>
            <SceneLabel
              position={[0, stage.height / 2 + 1.2, 0]}
              center
              zIndexRange={[20, 0]}
              style={{ pointerEvents: 'none' }}
            >
              {/* Short numbers only: the full names live in the Flow guide so they never collide */}
              <span
                className={styles.stageNum}
                style={{ borderColor: color, color, opacity: dimmed ? 0.35 : 1 }}
                aria-hidden="true"
              >
                {String(i + 1).padStart(2, '0')}
              </span>
            </SceneLabel>
          </group>
        );
      })}

      {nodes.length > 0 && (
        <instancedMesh
          key={`halo-${nodes.length}`}
          ref={haloMeshRef}
          args={[undefined, undefined, nodes.length]}
          material={haloMaterial}
          raycast={() => null}
          frustumCulled={false}
        >
          <sphereGeometry args={[1, segments[0], segments[1]]} />
        </instancedMesh>
      )}
      {nodes.length > 0 && (
        <instancedMesh
          key={nodes.length}
          ref={meshRef}
          args={[undefined, undefined, nodes.length]}
          material={coreMaterial}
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
            if (node) select(node.path);
          }}
        >
          <sphereGeometry args={[1, segments[0], segments[1]]} />
        </instancedMesh>
      )}
      {hoverFile && hoverPos && (
        <OrbHalo
          position={hoverPos}
          color={roleColor(hoverFile.role)}
          radius={1.18 * ORB_HOVER_SCALE}
        />
      )}

      {flows.linkPositions.length > 0 && (
        <Segments
          positions={flows.linkPositions}
          colors={flows.linkColors}
          opacity={selected ? 0.9 : 0.12}
        />
      )}
      {!reduced && flows.laneSegments.length > 0 && (
        <Pulses
          segments={flows.laneSegments}
          colors={flows.laneColors}
          perSegment={2}
          size={1.5}
          speed={0.28}
        />
      )}

      {hoverFile && hoverPos && (
        <SceneLabel position={hoverPos} zIndexRange={[40, 30]} style={{ pointerEvents: 'none' }}>
          <div className={styles.nodeLabel}>
            <strong>{hoverFile.name}</strong>
            <span>{hoverFile.dir}</span>
          </div>
        </SceneLabel>
      )}
    </group>
  );
}
