"use client";

import * as React from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RotateCcw, Box } from "lucide-react";

type ColorRole = "frame" | "dial" | "mirror" | "accent";

interface TaggedMaterial {
  material: THREE.MeshStandardMaterial;
  role: ColorRole;
  originalColor: THREE.Color;
}

interface Atelier3DViewerProps {
  model: string;
  productName: string;
  category: "Jam" | "Cermin" | "Furniture";
  frameColor: string;
  dialColor: string;
  fallbackImg: string;
}

const DEFAULT_FRAME = "#172b2e";
const DEFAULT_DIAL = "#ffffff";

function classifyMesh(
  mesh: THREE.Mesh,
  mat: THREE.MeshStandardMaterial,
  category: "Jam" | "Cermin" | "Furniture"
): ColorRole {
  const name = `${mesh.name} ${mat.name}`.toLowerCase();

  // Mirror / glass surfaces stay reflective
  if (
    /mirror|cermin|glass|kaca/.test(name) ||
    (category === "Cermin" && mat.metalness >= 0.7 && mat.roughness <= 0.2)
  ) {
    return "mirror";
  }

  // Clock hands, screws, brass hardware stay accent
  if (/hand|jarum|needle|pin|screw|bolt|baut|brass|gold|emas|clockwork/.test(name)) {
    return "accent";
  }

  // Dial / face / cushion / fabric / inner surface -> dialColor
  if (
    /dial|face|wajah|muka|panel|back|belakang|inner|dalam|jok|cushion|seat|pad|fabric|kain|busa|upholstery|top|label/.test(
      name
    )
  ) {
    return "dial";
  }

  // Frame / body / wood / leg / case -> frameColor
  if (
    /frame|bingkai|rim|bezel|ring|body|badan|wood|kayu|leg|kaki|stand|rack|rak|shelf|case|shell|box|kotak|base|tali|strap|bar|table|meja|chair|kursi/.test(
      name
    )
  ) {
    return "frame";
  }

  // Fallback by original luminance so untagged meshes still respond cleanly
  const hsl = { h: 0, s: 0, l: 0 };
  mat.color.getHSL(hsl);
  if (hsl.l >= 0.72) {
    return "dial";
  }
  return "frame";
}

export function Atelier3DViewer({
  model,
  productName,
  category,
  frameColor,
  dialColor,
  fallbackImg,
}: Atelier3DViewerProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState(false);

  const taggedRef = React.useRef<TaggedMaterial[]>([]);
  const controlsRef = React.useRef<OrbitControls | null>(null);
  const cameraRef = React.useRef<THREE.PerspectiveCamera | null>(null);
  const defaultCamPosRef = React.useRef<THREE.Vector3>(new THREE.Vector3(0, 0.3, 3.2));

  const applyColors = React.useCallback(
    (frameHex: string, dialHex: string) => {
      const fColor = new THREE.Color(frameHex);
      const dColor = new THREE.Color(dialHex);
      const isDefaultFrame = frameHex.toLowerCase() === DEFAULT_FRAME;
      const isDefaultDial = dialHex.toLowerCase() === DEFAULT_DIAL;

      for (const item of taggedRef.current) {
        if (item.role === "frame") {
          item.material.color.copy(isDefaultFrame ? item.originalColor : fColor);
          if (item.material.map && !isDefaultFrame) {
            item.material.color.copy(fColor);
          }
          item.material.needsUpdate = true;
        } else if (item.role === "dial") {
          item.material.color.copy(isDefaultDial ? item.originalColor : dColor);
          item.material.needsUpdate = true;
        }
      }
    },
    []
  );

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    setLoading(true);
    setLoadError(false);
    taggedRef.current = [];

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 100);
    camera.position.set(0, 0.25, 3.1);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setLoadError(true);
      setLoading(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Soft studio lighting + environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe8e2d5, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.4);
    keyLight.position.set(3.5, 4.5, 4.0);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdcebf0, 0.7);
    fillLight.position.set(-4.0, 2.0, 2.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.55);
    rimLight.position.set(0, 3.0, -4.0);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.2;
    controls.maxDistance = 7.0;
    controlsRef.current = controls;

    // Load GLB model
    const loader = new GLTFLoader();
    const glbUrl = `/atelier-assets/${model}.glb`;

    loader.load(
      glbUrl,
      (gltf) => {
        if (disposed) return;

        const root = gltf.scene;
        const tagged: TaggedMaterial[] = [];
        let frameCount = 0;
        let dialCount = 0;

        root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const clonedMats = mats.map((m) => {
            if (m instanceof THREE.MeshStandardMaterial) {
              const cloned = m.clone();
              const role = classifyMesh(obj, cloned, category);
              if (role === "frame") frameCount++;
              if (role === "dial") dialCount++;
              tagged.push({
                material: cloned,
                role,
                originalColor: cloned.color.clone(),
              });
              return cloned;
            }
            return m;
          });
          obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
        });

        // Guarantee at least one mesh responds to frameColor when possible
        if (frameCount === 0 && tagged.length > 0) {
          const fallback = tagged.find((t) => t.role !== "mirror") ?? tagged[0];
          fallback.role = "frame";
        }
        // Guarantee at least one mesh responds to dialColor when multiple non-mirror meshes exist
        if (dialCount === 0 && tagged.filter((t) => t.role !== "mirror").length > 1) {
          const nonFrame = tagged.find((t) => t.role === "accent");
          if (nonFrame) nonFrame.role = "dial";
        }

        taggedRef.current = tagged;

        // Center & normalize scale to fit viewport
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const targetSize = 1.9;
        const scale = targetSize / maxDim;

        root.scale.setScalar(scale);
        root.position.sub(center.multiplyScalar(scale));
        scene.add(root);

        const camDist = category === "Furniture" ? 3.5 : 3.0;
        const camY = category === "Furniture" ? 0.85 : 0.15;
        defaultCamPosRef.current.set(category === "Furniture" ? 1.8 : 0.35, camY, camDist);
        camera.position.copy(defaultCamPosRef.current);
        controls.target.set(0, 0, 0);
        controls.update();

        applyColors(frameColor, dialColor);
        setLoading(false);
      },
      undefined,
      () => {
        if (disposed) return;
        setLoadError(true);
        setLoading(false);
      }
    );

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    let rafId = 0;
    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      taggedRef.current = [];
    };
  }, [model, category]);

  // Immediately recolor meshes whenever user picks a new color swatch
  React.useEffect(() => {
    if (taggedRef.current.length > 0) {
      applyColors(frameColor, dialColor);
    }
  }, [frameColor, dialColor, applyColors]);

  const handleResetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.copy(defaultCamPosRef.current);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  if (loadError) {
    return (
      <div className="relative flex h-full w-full items-center justify-center p-6">
        <img
          src={fallbackImg}
          alt={productName}
          className="max-h-[340px] w-auto object-contain drop-shadow-xl"
        />
      </div>
    );
  }

  return (
    <div className="relative h-[380px] w-full sm:h-[460px]">
      <div
        ref={containerRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label={`Model 3D ${productName}`}
      />

      {loading && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/40 backdrop-blur-[2px]">
          <img
            src={fallbackImg}
            alt={productName}
            className="max-h-[220px] w-auto opacity-60 object-contain"
          />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark/90 px-3 py-1 text-xs font-medium text-white">
            <Box className="h-3.5 w-3.5 animate-pulse" />
            Memuat model 3D...
          </span>
        </div>
      )}

      <div className="absolute right-3 top-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleResetCamera}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-surface/90 px-2.5 py-1 text-xs font-medium text-text-primary shadow-sm backdrop-blur hover:bg-surface"
          title="Reset sudut kamera"
        >
          <RotateCcw className="h-3 w-3" />
          Reset sudut
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-3 right-3 rounded-md bg-brand-dark/75 px-2.5 py-1 text-[11px] font-medium text-white">
        Geser untuk putar 360° · Scroll untuk zoom
      </div>
    </div>
  );
}
