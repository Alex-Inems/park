"use client";

import { useEffect, useRef, useState } from "react";
import {
  ALL_BODIES,
  GIRL_BODIES,
  GUY_BODIES,
  bodyFromCodes,
  genderFromCodes,
  padLook,
  retargetClips,
  rigIndexFromCodes,
} from "./chars";
import {
  CLOTHES,
  HAIRS,
  SKINS,
  applyLookColors,
  lookFromCodes,
  prepareCharacter,
  readLookCodes,
  saveLookCodes,
  styleMaterial,
} from "./look";
import { loadRemotePlayer, rememberPlayer, savedLocalName, syncPlayer } from "./player-sync";

const NAME_KEY = "hangout-name";

type StudioProps = {
  onEnter: (name: string, look: number[]) => void;
};

type LoadedRig = {
  scene: import("three").Group;
  animations: import("three").AnimationClip[];
};

export function CharacterStudio({ onEnter }: StudioProps) {
  const [step, setStep] = useState<"login" | "look">("login");
  const [name, setName] = useState("");
  const [look, setLook] = useState([2, 0, 0, 0, 0]);
  const lookRef = useRef(look);
  lookRef.current = look;
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const localLook = readLookCodes();
    const localName = savedLocalName();
    if (localName) setName(localName);
    setLook(localLook);
    rememberPlayer(localName, localLook);
    void loadRemotePlayer().then((remote) => {
      if (!remote) return;
      if (!localName && remote.name) {
        setName(remote.name);
        try {
          window.localStorage.setItem(NAME_KEY, remote.name);
        } catch {
          /* ignore */
        }
      }
      const remoteLook = Array.isArray(remote.look) ? remote.look : null;
      const localIsDefault = localLook.every((value, index) => value === [2, 0, 0, 0, 0][index]);
      if (remoteLook && localIsDefault) {
        const next = padLook(remoteLook);
        setLook(next);
        saveLookCodes(next);
        rememberPlayer(remote.name || localName, next);
      }
      try {
        const raw = window.localStorage.getItem("hangout-stash");
        const localStash = raw ? JSON.parse(raw) : null;
        const empty = !localStash || (!localStash.cash && !(localStash.items && localStash.items.length));
        if (empty && (remote.cash || (Array.isArray(remote.items) && remote.items.length))) {
          window.localStorage.setItem("hangout-stash", JSON.stringify({ cash: remote.cash ?? 0, items: remote.items ?? [] }));
        }
      } catch {
        /* ignore */
      }
    });
  }, []);

  useEffect(() => {
    const host = previewRef.current;
    if (!host || step !== "look") return;
    let cancelled = false;
    let frame = 0;
    let renderer: import("three").WebGLRenderer | null = null;
    let controls: InstanceType<typeof import("three/examples/jsm/controls/OrbitControls.js").OrbitControls> | null = null;
    let resize: ResizeObserver | null = null;
    let onUp: (() => void) | null = null;

    (async () => {
      const THREE = await import("three");
      const [{ GLTFLoader }, { clone }, { MeshoptDecoder }, { RoomEnvironment }, { OrbitControls }] = await Promise.all([
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/utils/SkeletonUtils.js"),
        import("three/examples/jsm/libs/meshopt_decoder.module.js"),
        import("three/examples/jsm/environments/RoomEnvironment.js"),
        import("three/examples/jsm/controls/OrbitControls.js"),
      ]);
      if (cancelled) return;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltfs = await Promise.all(ALL_BODIES.map((body) => loader.loadAsync(body.file)));
      if (cancelled) return;
      const maleClips = gltfs[0].animations;
      const femaleClips = gltfs[GUY_BODIES.length].animations;
      const rigs: LoadedRig[] = gltfs.map((gltf, index) => {
        if (gltf.animations.length > 0) return { scene: gltf.scene, animations: gltf.animations };
        const source = index < GUY_BODIES.length ? maleClips : femaleClips;
        return { scene: gltf.scene, animations: retargetClips(THREE, source, gltf.scene) };
      });
      for (const rig of rigs) prepareCharacter(rig.scene);

      const width = host.clientWidth || 360;
      const height = host.clientHeight || 420;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xb7e3f7);
      const camera = new THREE.PerspectiveCamera(32, width / height, 0.08, 40);
      camera.position.set(0.9, 1.22, 3.55);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.domElement.style.display = "block";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.touchAction = "none";
      renderer.domElement.style.cursor = "grab";
      host.innerHTML = "";
      host.style.touchAction = "none";
      host.appendChild(renderer.domElement);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = true;
      controls.screenSpacePanning = true;
      controls.minDistance = 0.35;
      controls.maxDistance = 7;
      controls.minPolarAngle = 0.12;
      controls.maxPolarAngle = Math.PI / 2 + 0.28;
      controls.target.set(0, 0.92, 0);
      controls.update();
      renderer.domElement.addEventListener("pointerdown", () => {
        renderer?.domElement.style.setProperty("cursor", "grabbing");
      });
      onUp = () => renderer?.domElement.style.setProperty("cursor", "grab");
      window.addEventListener("pointerup", onUp);

      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
      scene.environmentIntensity = 0.52;
      pmrem.dispose();

      scene.add(new THREE.HemisphereLight(0xfff4ea, 0x6a7d68, 0.42));
      const key = new THREE.DirectionalLight(0xfff3e6, 1.28);
      key.position.set(2.2, 4.2, 3.1);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.near = 0.4;
      key.shadow.camera.far = 14;
      key.shadow.camera.left = -3;
      key.shadow.camera.right = 3;
      key.shadow.camera.top = 4;
      key.shadow.camera.bottom = -1;
      key.shadow.bias = -0.0002;
      key.shadow.normalBias = 0.02;
      key.shadow.radius = 4;
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xc9dcff, 0.7);
      rim.position.set(-2.8, 2.4, -2.2);
      scene.add(rim);
      const fill = new THREE.DirectionalLight(0xffe8d6, 0.35);
      fill.position.set(-1.6, 1.2, 2.4);
      scene.add(fill);
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(3.4, 64),
        new THREE.MeshPhysicalMaterial({ color: 0x7f9a72, roughness: 0.82, metalness: 0, envMapIntensity: 0.25 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      let group: import("three").Group | null = null;
      let mixer: import("three").AnimationMixer | null = null;
      let currentRig = -1;

      const dress = (root: import("three").Object3D, codes: number[]) => {
        const styled = lookFromCodes(codes);
        root.traverse((child) => {
          const mesh = child as import("three").Mesh;
          if (!mesh.isMesh || !mesh.material) return;
          const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const material of list) {
            applyLookColors(material as import("three").MeshStandardMaterial, mesh.name || "", styled);
          }
        });
      };

      const spawn = (codes: number[]) => {
        const nextRig = rigIndexFromCodes(codes);
        if (group && currentRig === nextRig) {
          dress(group, codes);
          return;
        }
        if (group) scene.remove(group);
        const rig = rigs[nextRig] ?? rigs[0];
        group = clone(rig.scene) as import("three").Group;
        group.traverse((child) => {
          const mesh = child as import("three").Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          const sourceMat = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const styled = sourceMat.map((material) => styleMaterial(material, mesh.name, lookFromCodes(codes)));
          mesh.material = styled.length === 1 ? styled[0] : styled;
        });
        group.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(group);
        const tall = box.max.y - box.min.y;
        if (tall > 0) group.scale.multiplyScalar(1.72 / tall);
        group.updateMatrixWorld(true);
        const grounded = new THREE.Box3().setFromObject(group);
        group.position.y -= grounded.min.y;
        group.rotation.y = 0;
        scene.add(group);
        mixer = new THREE.AnimationMixer(group);
        const idle =
          rig.animations.find((clip) => clip.name.includes("Idle_Neutral") || clip.name.endsWith("|Idle") || clip.name === "Idle") ??
          rig.animations[0];
        if (idle) mixer.clipAction(idle).play();
        currentRig = nextRig;
      };

      spawn(lookRef.current);
      const fit = () => {
        if (!renderer) return;
        const nextW = host.clientWidth || 360;
        const nextH = host.clientHeight || 420;
        camera.aspect = nextW / nextH;
        camera.updateProjectionMatrix();
        renderer.setSize(nextW, nextH);
      };
      resize = new ResizeObserver(fit);
      resize.observe(host);
      const clock = new THREE.Clock();
      const tick = () => {
        if (cancelled) return;
        spawn(lookRef.current);
        const dt = Math.min(clock.getDelta(), 0.05);
        mixer?.update(dt);
        controls?.update();
        renderer?.render(scene, camera);
        frame = requestAnimationFrame(tick);
      };
      tick();
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      resize?.disconnect();
      if (onUp) window.removeEventListener("pointerup", onUp);
      controls?.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, [step]);

  const hex = (value: number) => `#${value.toString(16).padStart(6, "0")}`;
  const setCode = (slot: number, value: number) => {
    const next = padLook(look);
    next[slot] = value;
    const fitted = padLook(next);
    setLook(fitted);
    saveLookCodes(fitted);
    syncPlayer({ event: "look", name, look: fitted });
  };
  const pickBody = (gender: number, body: number) => {
    const next = padLook(look);
    next[3] = gender;
    next[4] = body;
    setLook(next);
    saveLookCodes(next);
    syncPlayer({ event: "look", name, look: next });
  };

  if (step === "login") {
    return (
      <div className="absolute inset-0 z-30 grid place-items-center bg-[#b7e3f7] px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-[#1e3328]">
        <form
          className="w-full max-w-sm rounded-3xl bg-white/92 p-6 shadow-sm"
          onSubmit={(event) => {
            event.preventDefault();
            const next = name.trim().slice(0, 16) || `Guest ${Math.floor(Math.random() * 900) + 100}`;
            setName(next);
            try {
              window.localStorage.setItem(NAME_KEY, next);
            } catch {
              /* ignore */
            }
            syncPlayer({ event: "login", name: next, look });
            setStep("look");
          }}
        >
          <p className="text-sm font-semibold tracking-wide uppercase opacity-70">The Hangout</p>
          <h2 className="mt-2 text-2xl font-semibold">Log in</h2>
          <p className="mt-2 text-sm leading-snug opacity-80">Use your name. Next you pick how you look, then you walk in.</p>
          <label className="mt-5 block text-sm font-semibold">
            Your name
            <input
              value={name}
              maxLength={16}
              autoFocus
              autoComplete="nickname"
              onChange={(event) => setName(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-full bg-[#eef6ea] px-4 text-base outline-none"
              placeholder="Guest"
            />
          </label>
          <button type="submit" className="mt-5 min-h-11 w-full rounded-full bg-[#1e3328] text-sm font-semibold text-[#f7f1e4]">
            Continue
          </button>
        </form>
      </div>
    );
  }

  const gender = genderFromCodes(look);
  const body = bodyFromCodes(look);

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#b7e3f7] text-[#1e3328] md:flex-row">
      <div className="relative min-h-[42vh] flex-1 md:min-h-full">
        <div ref={previewRef} className="absolute inset-0" />
        <p className="pointer-events-none absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] right-[max(0.75rem,env(safe-area-inset-right))] text-sm font-semibold text-[#1e3328]/80">
          Drag to turn · scroll to zoom · right-drag to move
        </p>
      </div>
      <div className="max-h-[58vh] overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] md:max-h-none md:w-[22rem] md:p-6 md:pt-[max(1.5rem,env(safe-area-inset-top))] md:pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="text-sm font-semibold tracking-wide uppercase opacity-70">After login</p>
        <h2 className="mt-1 text-2xl font-semibold">Character</h2>
        <p className="mt-2 text-sm leading-snug opacity-80">Pick a person, then tweak the colors. Drag the preview to look around.</p>
        <p className="mt-4 text-sm font-semibold">{name}</p>
        <BodyRow label="Guys" bodies={GUY_BODIES} selected={gender === 0 ? body : -1} onPick={(index) => pickBody(0, index)} />
        <BodyRow label="Girls" bodies={GIRL_BODIES} selected={gender === 1 ? body : -1} onPick={(index) => pickBody(1, index)} />
        <Swatches label="Skin" colors={SKINS} value={look[0] % SKINS.length} onPick={(index) => setCode(0, index)} hex={hex} />
        <Swatches label="Hair" colors={HAIRS} value={look[1] % HAIRS.length} onPick={(index) => setCode(1, index)} hex={hex} />
        <Swatches
          label="Clothes"
          colors={CLOTHES.map((set) => set[0])}
          value={look[2] % CLOTHES.length}
          onPick={(index) => setCode(2, index)}
          hex={hex}
        />
        <button
          type="button"
          className="mt-6 min-h-12 w-full rounded-full bg-[#1e3328] text-sm font-semibold text-[#f7f1e4]"
          onClick={() => {
            const next = padLook(look);
            saveLookCodes(next);
            syncPlayer({ event: "enter", name, look: next });
            onEnter(name, next);
          }}
        >
          Walk into the park
        </button>
        <button type="button" className="mt-2 min-h-11 w-full text-sm font-semibold opacity-70" onClick={() => setStep("login")}>
          Back to login
        </button>
      </div>
    </div>
  );
}

function BodyRow({
  label,
  bodies,
  selected,
  onPick,
}: {
  label: string;
  bodies: { name: string }[];
  selected: number;
  onPick: (index: number) => void;
}) {
  return (
    <div className="mt-4">
      <p className="text-sm font-semibold">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {bodies.map((body, index) => (
          <button
            key={`${label}-${body.name}`}
            type="button"
            onClick={() => onPick(index)}
            className={`min-h-10 rounded-full px-3 text-sm font-semibold ${
              selected === index ? "bg-[#1e3328] text-[#f7f1e4]" : "bg-white/90"
            }`}
          >
            {body.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Swatches({
  label,
  colors,
  value,
  onPick,
  hex,
}: {
  label: string;
  colors: number[];
  value: number;
  onPick: (index: number) => void;
  hex: (value: number) => string;
}) {
  return (
    <div className="mt-5">
      <p className="text-sm font-semibold">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {colors.map((color, index) => (
          <button
            key={`${label}-${index}`}
            type="button"
            aria-label={`${label} ${index + 1}`}
            onClick={() => onPick(index)}
            className={`h-9 w-9 rounded-full border-2 ${value === index ? "border-[#1e3328]" : "border-white/80"}`}
            style={{ background: hex(color) }}
          />
        ))}
      </div>
    </div>
  );
}
