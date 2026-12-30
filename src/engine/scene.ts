import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** Renderer i światło wspólne dla widoku 3D i podglądu na zdjęciu. */
export interface SceneKit {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** Przelicza mapę cieni przy najbliższym renderze. Wywołaj po zmianie geometrii, nie po ruchu kamery. */
  updateShadows(): void;
  /** Dopasowuje zasięg cieni do garażu. `reach` to odległość najdalszego narożnika od środka sceny. */
  fitShadows(reach: number): void;
  dispose(): void;
}

/** Część telefonów nigdy nie oddaje utraconego kontekstu. Po tym czasie budujemy scenę na nowym canvasie. */
const RESTORE_TIMEOUT = 5000;

/**
 * Pilnuje utraty karty graficznej, np. po powrocie do przeglądarki na telefonie. W `onRestored` zbuduj scenę od nowa:
 * samo `render()` nie odtwarza mapy otoczenia i garaż robi się czarny.
 */
export function watchContext(canvas: HTMLCanvasElement, onLost: () => void, onRestored: () => void): () => void {
  let timer = 0;
  const waitForRestore = (): void => {
    // Strona w tle nie dostanie karty graficznej, więc próbujemy dopiero po powrocie.
    timer = window.setTimeout(() => (document.hidden ? waitForRestore() : onRestored()), RESTORE_TIMEOUT);
  };
  const handleLost = (event: Event): void => {
    // Bez tego przeglądarka nie odda kontekstu.
    event.preventDefault();
    window.clearTimeout(timer);
    waitForRestore();
    onLost();
  };
  canvas.addEventListener('webglcontextlost', handleLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  return () => {
    window.clearTimeout(timer);
    canvas.removeEventListener('webglcontextlost', handleLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
  };
}

export const SKY_COLOR = '#E3E9ED';

/** Rzuca wyjątek, gdy przeglądarka nie obsługuje WebGL. */
export function createSceneKit(container: HTMLElement, withBackdrop: boolean): SceneKit {
  // Bufor znika po złożeniu klatki, więc odczyt obrazu musi iść zaraz po `render`, w tym samym zadaniu.
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  // Od r182 PCFShadowMap daje ten sam miękki cień co wycofany PCFSoftShadowMap.
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.65;

  const sun = new THREE.DirectionalLight('#FFF4E4', 2.1);
  sun.position.set(-7, 11, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -11;
  sun.shadow.camera.right = sun.shadow.camera.top = 11;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 40;
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.0003;
  // Promień jest w tekselach mapy. Przy 1024 px wartość 2 daje tę samą miękkość co 4 przy 2048 px.
  sun.shadow.radius = 2;
  // Słabe światło od tyłu, żeby grafitowe ściany w cieniu zachowały rysunek przetłoczeń.
  const fill = new THREE.DirectionalLight('#DCE7F0', 0.7);
  fill.position.set(9, 6, -10);
  scene.add(sun, fill, new THREE.HemisphereLight('#E9F1F7', '#8B8C82', 1));

  if (withBackdrop) {
    scene.background = new THREE.Color(SKY_COLOR);
    scene.fog = new THREE.Fog(SKY_COLOR, 22, 58);
  }

  const updateShadows = (): void => {
    renderer.shadowMap.needsUpdate = true;
  };
  updateShadows();
  const fitShadows = (reach: number): void => {
    const extent = Math.min(16, Math.max(9, reach + 2.5));
    const { camera } = sun.shadow;
    camera.left = camera.bottom = -extent;
    camera.right = camera.top = extent;
    camera.updateProjectionMatrix();
    updateShadows();
  };

  return {
    renderer,
    scene,
    updateShadows,
    fitShadows,
    dispose: () => {
      environment.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
