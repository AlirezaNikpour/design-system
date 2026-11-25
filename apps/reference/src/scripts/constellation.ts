import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  PerspectiveCamera,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { ConstellationData } from '../lib/constellation';

const POINT_VERTEX = /* glsl */ `
  attribute float size;
  attribute vec3 color;
  attribute float highlight;
  uniform float uPixelRatio;
  uniform float uTime;
  varying vec3 vColor;
  varying float vHighlight;
  void main() {
    vColor = color;
    vHighlight = highlight;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float twinkle = 0.85 + 0.15 * sin(uTime * 1.7 + position.x * 3.1 + position.z * 2.3);
    gl_PointSize = size * (1.0 + highlight * 1.2) * twinkle * uPixelRatio * (150.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const POINT_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vHighlight;
  uniform float uDim;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float core = smoothstep(0.18, 0.0, d);
    float halo = smoothstep(0.5, 0.0, d) * 0.55;
    float alpha = (core + halo) * mix(uDim, 1.0, vHighlight);
    gl_FragColor = vec4(vColor * (1.0 + core * 0.8), alpha);
  }
`;

export interface ConstellationHandle {
  dispose(): void;
}

export function mountConstellation(
  canvas: HTMLCanvasElement,
  data: ConstellationData,
  label: HTMLElement | null,
  onSelect?: (path: string) => void,
): ConstellationHandle {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  const pixelRatio = Math.min(window.devicePixelRatio, 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 200);
  camera.position.set(0, 5.5, 19);
  camera.lookAt(0, 0, 0);

  const galaxy = new Group();
  scene.add(galaxy);

  const count = data.labels.length;
  const colors = new Float32Array(count * 3);
  const tmp = new Color();
  data.colors.forEach((hex, i) => {
    tmp.set(hex);
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  });
  const highlight = new Float32Array(count);

  const nodeGeometry = new BufferGeometry();
  nodeGeometry.setAttribute('position', new Float32BufferAttribute(data.positions, 3));
  nodeGeometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  nodeGeometry.setAttribute('size', new Float32BufferAttribute(data.sizes, 1));
  nodeGeometry.setAttribute('highlight', new Float32BufferAttribute(highlight, 1));
  const nodeMaterial = new ShaderMaterial({
    vertexShader: POINT_VERTEX,
    fragmentShader: POINT_FRAGMENT,
    uniforms: { uPixelRatio: { value: pixelRatio }, uTime: { value: 0 }, uDim: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const nodes = new Points(nodeGeometry, nodeMaterial);
  galaxy.add(nodes);

  const edgePositions: number[] = [];
  for (let e = 0; e < data.edges.length; e += 2) {
    const a = (data.edges[e] ?? 0) * 3;
    const b = (data.edges[e + 1] ?? 0) * 3;
    edgePositions.push(
      data.positions[a] ?? 0,
      data.positions[a + 1] ?? 0,
      data.positions[a + 2] ?? 0,
      data.positions[b] ?? 0,
      data.positions[b + 1] ?? 0,
      data.positions[b + 2] ?? 0,
    );
  }
  const edgeGeometry = new BufferGeometry();
  edgeGeometry.setAttribute('position', new Float32BufferAttribute(edgePositions, 3));
  const edgeMaterial = new LineBasicMaterial({
    color: 0x7cf7d4,
    transparent: true,
    opacity: 0.12,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  galaxy.add(new LineSegments(edgeGeometry, edgeMaterial));

  const hotGeometry = new BufferGeometry();
  hotGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(6 * 64), 3));
  hotGeometry.setDrawRange(0, 0);
  const hotLines = new LineSegments(
    hotGeometry,
    new LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  galaxy.add(hotLines);

  // Pulses travel from importer to imported file along random edges
  const edgeCount = data.edges.length / 2;
  const pulseCount = Math.min(70, edgeCount);
  const pulseState = Array.from({ length: pulseCount }, () => ({
    edge: Math.floor(Math.random() * edgeCount),
    t: Math.random(),
    speed: 0.18 + Math.random() * 0.35,
  }));
  const pulsePositions = new Float32Array(pulseCount * 3);
  const pulseGeometry = new BufferGeometry();
  pulseGeometry.setAttribute('position', new Float32BufferAttribute(pulsePositions, 3));
  pulseGeometry.setAttribute(
    'color',
    new Float32BufferAttribute(new Float32Array(pulseCount * 3).fill(1), 3),
  );
  pulseGeometry.setAttribute(
    'size',
    new Float32BufferAttribute(new Float32Array(pulseCount).fill(0.8), 1),
  );
  pulseGeometry.setAttribute(
    'highlight',
    new Float32BufferAttribute(new Float32Array(pulseCount).fill(1), 1),
  );
  const pulses = new Points(pulseGeometry, nodeMaterial);
  galaxy.add(pulses);

  // Distant starfield for depth
  const starCount = 1400;
  const stars = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 30 + Math.random() * 60;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    stars.set(
      [
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) * 0.6,
        r * Math.sin(phi) * Math.sin(theta),
      ],
      i * 3,
    );
  }
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute('position', new Float32BufferAttribute(stars, 3));
  starGeometry.setAttribute(
    'color',
    new Float32BufferAttribute(new Float32Array(starCount * 3).fill(0.55), 3),
  );
  starGeometry.setAttribute(
    'size',
    new Float32BufferAttribute(new Float32Array(starCount).fill(1.4), 1),
  );
  starGeometry.setAttribute(
    'highlight',
    new Float32BufferAttribute(new Float32Array(starCount), 1),
  );
  const starfield = new Points(starGeometry, nodeMaterial);
  scene.add(starfield);

  const neighbors: number[][] = Array.from({ length: count }, () => []);
  for (let e = 0; e < data.edges.length; e += 2) {
    const a = data.edges[e] ?? 0;
    const b = data.edges[e + 1] ?? 0;
    neighbors[a]?.push(b);
    neighbors[b]?.push(a);
  }

  const raycaster = new Raycaster();
  raycaster.params.Points = { threshold: 0.32 };
  const pointer = new Vector2(10, 10);
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  let hovered = -1;

  function setHover(index: number) {
    if (index === hovered) return;
    hovered = index;
    const attr = nodeGeometry.getAttribute('highlight') as Float32BufferAttribute;
    attr.array.fill(0);
    const hot = hotGeometry.getAttribute('position') as Float32BufferAttribute;
    let segments = 0;
    if (index >= 0) {
      attr.array[index] = 1;
      for (const n of neighbors[index] ?? []) {
        attr.array[n] = 0.6;
        if (segments < 64) {
          hot.array.set(
            [
              data.positions[index * 3] ?? 0,
              data.positions[index * 3 + 1] ?? 0,
              data.positions[index * 3 + 2] ?? 0,
              data.positions[n * 3] ?? 0,
              data.positions[n * 3 + 1] ?? 0,
              data.positions[n * 3 + 2] ?? 0,
            ],
            segments * 6,
          );
          segments += 1;
        }
      }
    }
    hot.needsUpdate = true;
    attr.needsUpdate = true;
    hotGeometry.setDrawRange(0, segments * 2);
    nodeMaterial.uniforms.uDim!.value = index >= 0 ? 0.28 : 1;
    canvas.style.cursor = index >= 0 ? 'pointer' : '';
    if (label) {
      if (index >= 0) {
        label.textContent = `${data.labels[index]} · ${data.roles[index]}`;
        label.dataset.visible = 'true';
      } else {
        label.dataset.visible = 'false';
      }
    }
  }

  const onPointerMove = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    parallax.tx = pointer.x * 0.35;
    parallax.ty = pointer.y * 0.18;
    if (label)
      label.style.transform = `translate(${event.clientX - rect.left + 16}px, ${event.clientY - rect.top + 16}px)`;
  };
  const onPointerLeave = () => {
    pointer.set(10, 10);
    parallax.tx = 0;
    parallax.ty = 0;
    setHover(-1);
  };
  const onClick = () => {
    if (hovered >= 0 && onSelect) onSelect(data.labels[hovered] ?? '');
  };
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('click', onClick);

  let baseOffsetX = 0;
  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    // Keep the galaxy framed on narrow screens and beside the headline on wide ones
    camera.position.z = clientWidth < 720 ? 27 : 19;
    baseOffsetX = clientWidth >= 1100 ? 5 : 0;
    camera.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();

  let visible = true;
  const io = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
  });
  io.observe(canvas);

  let frame = 0;
  let last = performance.now();
  const tmpA = new Vector3();
  const tmpB = new Vector3();
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    nodeMaterial.uniforms.uTime!.value = now / 1000;

    parallax.x += (parallax.tx - parallax.x) * 0.05;
    parallax.y += (parallax.ty - parallax.y) * 0.05;
    galaxy.rotation.y += dt * 0.045;
    galaxy.rotation.x = parallax.y;
    galaxy.position.x = baseOffsetX + parallax.x * 2;
    starfield.rotation.y -= dt * 0.006;

    for (let i = 0; i < pulseCount; i += 1) {
      const p = pulseState[i]!;
      p.t += dt * p.speed;
      if (p.t >= 1) {
        p.t = 0;
        p.edge = Math.floor(Math.random() * edgeCount);
      }
      const a = (data.edges[p.edge * 2] ?? 0) * 3;
      const b = (data.edges[p.edge * 2 + 1] ?? 0) * 3;
      tmpA.set(data.positions[a] ?? 0, data.positions[a + 1] ?? 0, data.positions[a + 2] ?? 0);
      tmpB.set(data.positions[b] ?? 0, data.positions[b + 1] ?? 0, data.positions[b + 2] ?? 0);
      tmpA.lerp(tmpB, p.t);
      pulsePositions.set([tmpA.x, tmpA.y, tmpA.z], i * 3);
    }
    (pulseGeometry.getAttribute('position') as Float32BufferAttribute).needsUpdate = true;

    if (pointer.x <= 1) {
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObject(nodes, false)[0];
      setHover(hit?.index ?? -1);
    }
    renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(tick);
  canvas.dataset.ready = 'true';

  return {
    dispose() {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      [nodeGeometry, edgeGeometry, hotGeometry, pulseGeometry, starGeometry].forEach((g) =>
        g.dispose(),
      );
      nodeMaterial.dispose();
      edgeMaterial.dispose();
      renderer.dispose();
    },
  };
}
