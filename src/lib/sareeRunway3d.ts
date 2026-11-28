import * as THREE from 'three';

export interface RunwayModelItem {
  id: string;
  slug: string;
  productCode: string;
  title: string;
  imageUrl: string;
  accentHex?: string;
}

export interface SareeRunwayController {
  stepLeft: () => void;
  stepRight: () => void;
  selectIndex: (index: number) => void;
  updateItems: (items: RunwayModelItem[]) => void;
  dispose: () => void;
}

interface ProcessedCutout {
  texture: THREE.CanvasTexture;
  width: number;
  height: number;
  alphaData: Uint8Array;
}

interface ModelRig {
  index: number;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  portraitMaterial: THREE.MeshBasicMaterial;
  shadowMaterial: THREE.MeshBasicMaterial;
  cutout: ProcessedCutout | null;
  placeholderTexture: THREE.CanvasTexture;
}

interface SareeRunwayOptions {
  container: HTMLElement;
  items: RunwayModelItem[];
  initialIndex?: number;
  onActiveIndexChange?: (index: number) => void;
  onCenteredActivate?: (index: number) => void;
  onWebGlUnavailable?: () => void;
}

function isSoftwareRenderer(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const rendererName = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render/i.test(rendererName)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

function createPlaceholderTexture(title: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 384, 512);
    ctx.fillStyle = 'rgba(245, 239, 228, 0.35)';
    ctx.beginPath();
    ctx.ellipse(192, 260, 88, 175, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#651D2D';
    ctx.font = '600 16px Georgia, serif';
    ctx.textAlign = 'center';
    const shortLabel = title.length > 22 ? `${title.slice(0, 20)}…` : title;
    ctx.fillText('SIRIMAGGA', 192, 246);
    ctx.fillStyle = '#6A5A4E';
    ctx.font = '400 12px Georgia, serif';
    ctx.fillText(shortLabel, 192, 270);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftFloorShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 118);
    grad.addColorStop(0, 'rgba(42, 29, 20, 0.38)');
    grad.addColorStop(0.5, 'rgba(42, 29, 20, 0.14)');
    grad.addColorStop(1, 'rgba(42, 29, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Border-seeded flood fill + enclosed cool-gray pocket cleanup + edge defringing
 * so the model's image background becomes 100% transparent while preserving hair,
 * skin tone, ivory cotton, gold zari, and deep indigo/maroon weaves.
 */
export function buildTransparentCutoutCanvas(img: HTMLImageElement): {
  canvas: HTMLCanvasElement;
  alphaData: Uint8Array;
} {
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 768) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 1024) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { canvas, alphaData: new Uint8Array(w * h).fill(255) };
  }

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const total = w * h;

  const sampleCoords = [
    [3, 3],
    [w - 4, 3],
    [3, Math.floor(h * 0.25)],
    [w - 4, Math.floor(h * 0.25)],
    [Math.floor(w * 0.5), 3],
  ];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const [sx, sy] of sampleCoords) {
    const idx = (Math.max(0, Math.min(h - 1, sy)) * w + Math.max(0, Math.min(w - 1, sx))) * 4;
    sumR += data[idx];
    sumG += data[idx + 1];
    sumB += data[idx + 2];
  }
  const bgR = sumR / sampleCoords.length;
  const bgG = sumG / sampleCoords.length;
  const bgB = sumB / sampleCoords.length;
  const bgRB = bgR - bgB;

  const isBackgroundPixel = (pixelIndex: number, maxDist: number): boolean => {
    const p = pixelIndex * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const dr = r - bgR;
    const dg = g - bgG;
    const db = b - bgB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    const chromaDiff = Math.abs(r - b - bgRB);
    return dist <= maxDist && chromaDiff <= 24;
  };

  // Seed flood fill from perimeter edges AND enclosed cool-blue-gray pockets (e.g. arm gaps)
  const visited = new Uint8Array(total);
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (idx: number) => {
    if (!visited[idx] && isBackgroundPixel(idx, 46)) {
      visited[idx] = 1;
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x);
    trySeed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    trySeed(y * w);
    trySeed(y * w + (w - 1));
  }

  // Catch enclosed cool-gray pockets (strictly cool-toned: b - r >= 5 and near sampled bg)
  for (let i = 0; i < total; i++) {
    if (visited[i]) continue;
    const p = i * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    if (b - r >= 5 && Math.hypot(r - bgR, g - bgG, b - bgB) <= 24) {
      visited[i] = 1;
      bgMask[i] = 1;
      queue[tail++] = i;
    }
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % w;
    const cy = (curr - cx) / w;

    if (cx > 0) {
      const left = curr - 1;
      if (!visited[left]) {
        visited[left] = 1;
        if (isBackgroundPixel(left, 46)) {
          bgMask[left] = 1;
          queue[tail++] = left;
        }
      }
    }
    if (cx < w - 1) {
      const right = curr + 1;
      if (!visited[right]) {
        visited[right] = 1;
        if (isBackgroundPixel(right, 46)) {
          bgMask[right] = 1;
          queue[tail++] = right;
        }
      }
    }
    if (cy > 0) {
      const up = curr - w;
      if (!visited[up]) {
        visited[up] = 1;
        if (isBackgroundPixel(up, 46)) {
          bgMask[up] = 1;
          queue[tail++] = up;
        }
      }
    }
    if (cy < h - 1) {
      const down = curr + w;
      if (!visited[down]) {
        visited[down] = 1;
        if (isBackgroundPixel(down, 46)) {
          bgMask[down] = 1;
          queue[tail++] = down;
        }
      }
    }
  }

  // Edge feathering & cool-gray rim defringing
  const alphaData = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    if (bgMask[i]) {
      data[p + 3] = 0;
      alphaData[i] = 0;
      continue;
    }

    const x = i % w;
    const y = (i - x) / w;
    let touchesBg = false;
    if (x > 0 && bgMask[i - 1]) touchesBg = true;
    else if (x < w - 1 && bgMask[i + 1]) touchesBg = true;
    else if (y > 0 && bgMask[i - w]) touchesBg = true;
    else if (y < h - 1 && bgMask[i + w]) touchesBg = true;

    if (touchesBg) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
      const aNorm = Math.min(1, Math.max(0.28, (dist - 20) / 50));
      if (aNorm < 0.98) {
        data[p] = Math.min(255, Math.max(0, Math.round((r - (1 - aNorm) * bgR) / aNorm)));
        data[p + 1] = Math.min(255, Math.max(0, Math.round((g - (1 - aNorm) * bgG) / aNorm)));
        data[p + 2] = Math.min(255, Math.max(0, Math.round((b - (1 - aNorm) * bgB) / aNorm)));
      }
      const alphaByte = Math.round(aNorm * 255);
      data[p + 3] = alphaByte;
      alphaData[i] = alphaByte;
    } else {
      data[p + 3] = 255;
      alphaData[i] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return { canvas, alphaData };
}

function wrapSigned(delta: number, count: number): number {
  if (count <= 0) return 0;
  let wrapped = ((delta % count) + count) % count;
  if (wrapped > count / 2) wrapped -= count;
  return wrapped;
}

export function mountSareeRunway3D(options: SareeRunwayOptions): SareeRunwayController {
  const { container, onActiveIndexChange, onCenteredActivate, onWebGlUnavailable } = options;
  let items = [...options.items];
  const count = Math.max(items.length, 1);

  const softGl = isSoftwareRenderer();

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !softGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    onWebGlUnavailable?.();
    return {
      stepLeft: () => {},
      stepRight: () => {},
      selectIndex: () => {},
      updateItems: () => {},
      dispose: () => {},
    };
  }

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 380);

  renderer.setSize(width, height);
  renderer.setPixelRatio(softGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  // Transparent WebGL clear color so the real boutique studio backdrop behind the canvas shines through cleanly
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'pan-y';
  renderer.domElement.style.cursor = 'grab';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 45);
  camera.position.set(0, 0.16, 7.15);
  camera.lookAt(0, -0.04, 0.35);

  const portraitGeo = new THREE.PlaneGeometry(1.78, 2.38);
  const shadowDiscGeo = new THREE.PlaneGeometry(1.5, 0.72);
  const softShadowTexture = createSoftFloorShadowTexture();
  const maxAnisotropy = softGl ? 1 : Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  const rigs: ModelRig[] = [];
  const hitMeshes: THREE.Mesh[] = [];

  function loadCutoutTexture(rig: ModelRig, url: string) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) return;
      const { canvas, alphaData } = buildTransparentCutoutCanvas(img);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAnisotropy;
      tex.needsUpdate = true;

      if (rig.cutout) {
        rig.cutout.texture.dispose();
      }
      rig.cutout = {
        texture: tex,
        width: canvas.width,
        height: canvas.height,
        alphaData,
      };
      rig.portraitMaterial.map = tex;
      rig.portraitMaterial.needsUpdate = true;
    };
    img.src = url;
  }

  for (let i = 0; i < count; i++) {
    const item = items[i];
    const root = new THREE.Group();

    const placeholderTex = createPlaceholderTexture(item.title);
    const portraitMat = new THREE.MeshBasicMaterial({
      map: placeholderTex,
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.14,
      depthWrite: true,
      opacity: 1,
      side: THREE.DoubleSide,
    });

    const portraitMesh = new THREE.Mesh(portraitGeo, portraitMat);
    portraitMesh.userData.modelIndex = i;

    const shadowMat = new THREE.MeshBasicMaterial({
      map: softShadowTexture,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowDiscGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.18, 0);

    root.add(portraitMesh, shadowMesh);
    scene.add(root);
    hitMeshes.push(portraitMesh);

    const rig: ModelRig = {
      index: i,
      root,
      hitMesh: portraitMesh,
      portraitMaterial: portraitMat,
      shadowMaterial: shadowMat,
      cutout: null,
      placeholderTexture: placeholderTex,
    };
    rigs.push(rig);
    loadCutoutTexture(rig, item.imageUrl);
  }

  let activeIndex = ((options.initialIndex ?? 0) % count + count) % count;
  let targetPhase = activeIndex;
  let currentPhase = activeIndex;
  let prevPhase = activeIndex;
  let isDragging = false;
  let dragStartX = 0;
  let dragLastX = 0;
  let dragDistance = 0;
  let dragBasePhase = activeIndex;
  let pointerParallaxX = 0;
  let pointerParallaxY = 0;
  let disposed = false;
  let contextLost = false;
  let rafId = 0;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const clock = new THREE.Clock();

  function pickOpaqueHit(hits: THREE.Intersection[]): number | null {
    for (const hit of hits) {
      const idx = hit.object.userData.modelIndex as number;
      const rig = rigs[idx];
      if (!rig?.cutout || !hit.uv) {
        return idx;
      }
      const px = Math.min(
        rig.cutout.width - 1,
        Math.max(0, Math.floor(hit.uv.x * rig.cutout.width))
      );
      const py = Math.min(
        rig.cutout.height - 1,
        Math.max(0, Math.floor((1 - hit.uv.y) * rig.cutout.height))
      );
      const alpha = rig.cutout.alphaData[py * rig.cutout.width + px];
      if (alpha > 32) {
        return idx;
      }
    }
    return null;
  }

  function setTargetIndex(nextIdx: number) {
    const normalized = ((nextIdx % count) + count) % count;
    const shortestDelta = wrapSigned(normalized - (targetPhase % count), count);
    targetPhase += shortestDelta;
    if (normalized !== activeIndex) {
      activeIndex = normalized;
      onActiveIndexChange?.(activeIndex);
    }
  }

  function stepLeft() {
    targetPhase -= 1;
    activeIndex = ((activeIndex - 1) % count + count) % count;
    onActiveIndexChange?.(activeIndex);
  }

  function stepRight() {
    targetPhase += 1;
    activeIndex = ((activeIndex + 1) % count + count) % count;
    onActiveIndexChange?.(activeIndex);
  }

  function updateNdcFromClient(clientX: number, clientY: number) {
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    ndc.y = -((clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
  }

  function onPointerDown(e: PointerEvent) {
    if (contextLost) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragLastX = e.clientX;
    dragDistance = 0;
    dragBasePhase = targetPhase;
    renderer.domElement.style.cursor = 'grabbing';
    try {
      renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
  }

  function onPointerMove(e: PointerEvent) {
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
    pointerParallaxX = THREE.MathUtils.clamp(nx, -1, 1);
    pointerParallaxY = THREE.MathUtils.clamp(ny, -1, 1);

    if (isDragging) {
      const dx = e.clientX - dragLastX;
      dragLastX = e.clientX;
      dragDistance += Math.abs(dx);
      const totalDx = e.clientX - dragStartX;
      const sensitivity = Math.max(rect.width * 0.22, 120);
      targetPhase = dragBasePhase - totalDx / sensitivity;
      return;
    }

    updateNdcFromClient(e.clientX, e.clientY);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    const opaqueIdx = pickOpaqueHit(hits);
    renderer.domElement.style.cursor = opaqueIdx !== null ? 'pointer' : 'grab';
  }

  function onPointerUp(e: PointerEvent) {
    if (!isDragging) return;
    isDragging = false;
    renderer.domElement.style.cursor = 'grab';
    try {
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (dragDistance < 8) {
      updateNdcFromClient(e.clientX, e.clientY);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      const clickedIndex = pickOpaqueHit(hits);
      if (clickedIndex !== null) {
        if (clickedIndex === activeIndex) {
          onCenteredActivate?.(clickedIndex);
        } else {
          setTargetIndex(clickedIndex);
        }
        return;
      }
      if (ndc.x < -0.2) {
        stepLeft();
        return;
      }
      if (ndc.x > 0.2) {
        stepRight();
        return;
      }
    }

    const snapped = Math.round(targetPhase);
    targetPhase = snapped;
    const normalized = ((snapped % count) + count) % count;
    if (normalized !== activeIndex) {
      activeIndex = normalized;
      onActiveIndexChange?.(activeIndex);
    }
  }

  function onResize() {
    if (disposed) return;
    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 380);
    camera.aspect = w / h;
    const responsiveDist = w < 480 ? 8.55 : w < 680 ? 7.85 : 7.15;
    camera.position.z = responsiveDist;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.setPixelRatio(softGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  }

  function onContextLost(e: Event) {
    e.preventDefault();
    contextLost = true;
  }

  function onContextRestored() {
    contextLost = false;
  }

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
  resizeObserver?.observe(container);
  window.addEventListener('resize', onResize);

  const canvasEl = renderer.domElement;
  canvasEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvasEl.addEventListener('webglcontextlost', onContextLost);
  canvasEl.addEventListener('webglcontextrestored', onContextRestored);
  onResize();

  const halfCount = count / 2;

  function animate() {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    if (contextLost) return;

    const delta = Math.min(clock.getDelta(), 0.05);

    prevPhase = currentPhase;
    if (prefersReducedMotion) {
      currentPhase = targetPhase;
    } else {
      currentPhase = THREE.MathUtils.damp(currentPhase, targetPhase, isDragging ? 14 : 6.6, delta);
    }

    const phaseVelocity = THREE.MathUtils.clamp((currentPhase - prevPhase) / Math.max(delta, 0.008), -4, 4);

    const baseCamZ =
      container.clientWidth < 480 ? 8.55 : container.clientWidth < 680 ? 7.85 : 7.15;
    if (!prefersReducedMotion) {
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        pointerParallaxX * 0.22 + phaseVelocity * 0.05,
        4.5,
        delta
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        0.16 + pointerParallaxY * 0.05,
        4.5,
        delta
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        baseCamZ + Math.abs(phaseVelocity) * 0.05,
        5.5,
        delta
      );
      camera.lookAt(0, -0.04, 0.35);
    }

    // Background-free real models standing in a V-shape inside the heritage boutique main background
    for (let i = 0; i < rigs.length; i++) {
      const rig = rigs[i];
      const t = wrapSigned(i - currentPhase, count);
      const absT = Math.abs(t);
      const signT = t >= 0 ? 1 : -1;

      let posX: number;
      let posZ: number;
      let rotY: number;
      let scale: number;
      let opacity: number;

      const wingEdge = Math.max(halfCount - 0.45, 1.55);
      if (absT <= wingEdge) {
        posX = t * 1.48;
        posZ = 2.05 - absT * 1.65;
        rotY = -signT * Math.min(absT, 2) * 0.36;
        scale = 1.09 - absT * 0.14;
        opacity = 1.0;
      } else {
        const span = Math.max(halfCount - wingEdge, 0.01);
        const u = THREE.MathUtils.clamp((absT - wingEdge) / span, 0, 1);
        posX = signT * (wingEdge * 1.48) * Math.cos(u * Math.PI * 0.5);
        posZ = 2.05 - wingEdge * 1.65 - Math.sin(u * Math.PI * 0.5) * 1.4;
        rotY = -signT * wingEdge * 0.36 * (1 - u);
        scale = (1.09 - wingEdge * 0.14) * (1 - 0.3 * u);
        opacity = 1 - u * 0.65;
      }

      const focusRatio = Math.max(0, 1 - absT * 0.42);
      const posY = focusRatio * 0.02 - (1 - focusRatio) * 0.05;

      rig.root.position.set(posX, posY, posZ);
      rig.root.rotation.set(0, rotY, 0);
      rig.root.scale.setScalar(scale);

      const brightness = 0.88 + focusRatio * 0.12;
      rig.portraitMaterial.color.setRGB(brightness, brightness, brightness);
      rig.portraitMaterial.opacity = opacity;
      rig.shadowMaterial.opacity = (0.36 + focusRatio * 0.22) * opacity;
    }

    renderer.render(scene, camera);
  }

  animate();

  return {
    stepLeft,
    stepRight,
    selectIndex: setTargetIndex,
    updateItems: (nextItems: RunwayModelItem[]) => {
      items = [...nextItems];
      for (let i = 0; i < Math.min(rigs.length, items.length); i++) {
        loadCutoutTexture(rigs[i], items[i].imageUrl);
      }
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);

      for (const rig of rigs) {
        rig.cutout?.texture.dispose();
        rig.placeholderTexture.dispose();
        rig.portraitMaterial.dispose();
        rig.shadowMaterial.dispose();
      }
      softShadowTexture.dispose();
      portraitGeo.dispose();
      shadowDiscGeo.dispose();
      renderer.dispose();
      if (canvasEl.parentNode === container) {
        container.removeChild(canvasEl);
      }
    },
  };
}
