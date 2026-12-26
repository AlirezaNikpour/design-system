import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useAtlas } from '../store';

interface OrbitControlsImpl {
  target: THREE.Vector3;
  update: () => void;
  addEventListener: (type: 'start', listener: () => void) => void;
  removeEventListener: (type: 'start', listener: () => void) => void;
}

/** Smoothly flies the orbit target and camera to the store's focus request. */
export default function CameraRig({ reduced }: { reduced: boolean }) {
  const focus = useAtlas((s) => s.focus);
  const view = useAtlas((s) => s.view);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const flight = useRef<{ target: THREE.Vector3; position: THREE.Vector3 } | null>(null);

  useEffect(() => {
    const mapView = view === 'galaxy' || view === 'tree' || view === 'flow';
    if (!focus || !controls || !mapView) {
      flight.current = null;
      return;
    }
    const target = new THREE.Vector3(...focus.position);
    const direction = camera.position.clone().sub(controls.target);
    if (direction.lengthSq() < 1e-6) direction.set(0.3, 0.35, 1);
    direction.normalize();
    // Keep a slightly elevated angle so clusters read as 3D
    direction.y = Math.max(direction.y, 0.18);
    direction.normalize();
    const position = target.clone().add(direction.multiplyScalar(focus.distance));
    if (reduced) {
      controls.target.copy(target);
      camera.position.copy(position);
      controls.update();
      flight.current = null;
      invalidate();
      return;
    }
    flight.current = { target, position };
    const cancel = () => {
      flight.current = null;
    };
    controls.addEventListener('start', cancel);
    invalidate();
    return () => controls.removeEventListener('start', cancel);
  }, [focus, view, controls, camera, reduced, invalidate]);

  useFrame((_, delta) => {
    const current = flight.current;
    if (!current || !controls) return;
    const k = 1 - Math.pow(0.002, Math.min(delta, 0.05));
    controls.target.lerp(current.target, k);
    camera.position.lerp(current.position, k);
    controls.update();
    if (
      camera.position.distanceTo(current.position) < 0.04 &&
      controls.target.distanceTo(current.target) < 0.04
    ) {
      flight.current = null;
    }
  });

  return null;
}
