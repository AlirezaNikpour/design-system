import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import type { AtlasPerspectiveId } from '@agency/atlas';
import { isPerspectiveView, useAtlas } from '../store';
import CameraRig from './CameraRig';
import FlowScene from './FlowScene';
import Galaxy from './Galaxy';
import PerspectiveScene from './PerspectiveScene';
import { Starfield } from './primitives';
import TreeScene from './TreeScene';

interface SceneProps {
  reduced: boolean;
  lowTier: boolean;
}

/** The WebGL half of Atlas. Loaded lazily so three.js never blocks first paint. */
export default function Scene({ reduced, lowTier }: SceneProps) {
  const view = useAtlas((s) => s.view);
  const treeMap = useAtlas((s) => s.treeMap);
  const positions = useAtlas((s) => s.positions);
  const manifest = useAtlas((s) => s.manifest);
  const selected = useAtlas((s) => s.selected);

  return (
    <Canvas
      data-atlas-canvas
      dpr={[1, lowTier ? 1 : 1.75]}
      camera={{ position: [0, 40, 140], fov: 50, near: 0.1, far: 2500 }}
      frameloop={reduced ? 'demand' : 'always'}
      gl={{ antialias: !lowTier, powerPreference: 'high-performance', alpha: false }}
    >
      <color attach="background" args={['#05060a']} />
      <fog attach="fog" args={['#05060a', isPerspectiveView(view) ? 420 : 220, 980]} />
      <Starfield reduced={reduced} />
      {manifest && view === 'galaxy' && positions && (
        <Galaxy
          key={`${manifest.generatedAt}-${manifest.totalFiles}`}
          reduced={reduced}
          lowTier={lowTier}
        />
      )}
      {manifest && view === 'tree' && treeMap === '3d' && (
        <TreeScene
          key={`${manifest.generatedAt}-${manifest.totalFiles}`}
          reduced={reduced}
          lowTier={lowTier}
        />
      )}
      {manifest && view === 'flow' && (
        <FlowScene
          key={`${manifest.generatedAt}-${manifest.totalFiles}`}
          reduced={reduced}
          lowTier={lowTier}
        />
      )}
      {manifest && isPerspectiveView(view) && (
        <PerspectiveScene
          key={`${manifest.generatedAt}-${manifest.totalFiles}-${view}`}
          perspectiveId={view as AtlasPerspectiveId}
          reduced={reduced}
          lowTier={lowTier}
        />
      )}
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        autoRotate={!reduced && !selected && !isPerspectiveView(view)}
        autoRotateSpeed={0.35}
        minDistance={3}
        maxDistance={700}
      />
      <CameraRig reduced={reduced} />
      {!lowTier && (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            intensity={0.58}
            luminanceThreshold={0.62}
            luminanceSmoothing={0.22}
            radius={0.58}
          />
        </EffectComposer>
      )}
    </Canvas>
  );
}
