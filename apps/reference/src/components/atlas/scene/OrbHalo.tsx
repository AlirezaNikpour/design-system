import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

/** Camera-facing selection ring around the active file orb. */
export default function OrbHalo({
  position,
  color,
  radius,
}: {
  position: [number, number, number];
  color: string;
  radius: number;
}) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    group.current?.quaternion.copy(camera.quaternion);
  });

  return (
    <group ref={group} position={position}>
      <mesh renderOrder={2}>
        <circleGeometry args={[radius * 1.55, 48]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh renderOrder={3}>
        <ringGeometry args={[radius * 1.22, radius * 1.28, 72]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.88}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh renderOrder={4}>
        <ringGeometry args={[radius * 1.36, radius * 1.39, 72]} />
        <meshBasicMaterial
          color="#f7f4ee"
          transparent
          opacity={0.32}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
