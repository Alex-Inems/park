import {
  BufferAttribute,
  BufferGeometry,
  Color,
  MeshPhysicalMaterial,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
  type SkinnedMesh,
} from "three";

export type Look = {
  skin: number;
  hair: number;
  cloth: number[];
  police: boolean;
};

export const SKINS = [0xf8e0d0, 0xf0cbb4, 0xe4b392, 0xd19a6c, 0xb97a49, 0x9a5c32, 0x754226, 0x56301c, 0x3a2114];
export const HAIRS = [0x1c1c1c, 0x2b2118, 0x4a3422, 0x6b4428, 0x8d6239, 0xc6a36a, 0x3a2418, 0x111111];
export const CLOTHES = [
  [0xd4543c, 0x31425c, 0x241c18],
  [0xf0c14a, 0x3d3428, 0x241c18],
  [0x3d6fd8, 0x2a3142, 0x1a1a1a],
  [0x8d4ec9, 0x2c2438, 0x241c18],
  [0xe07aa8, 0x3a2a32, 0x241c18],
  [0xf4f1ea, 0x31425c, 0x2a211c],
  [0x2f6f4e, 0x1e2a24, 0x1a1a1a],
  [0xe8e4dc, 0x6b3a2a, 0x241c18],
  [0xc65b45, 0x243044, 0x1a1a1a],
  [0x4aa3c7, 0x2a3340, 0x241c18],
  [0xf2a65a, 0x3e3428, 0x2a211c],
  [0x7d4e3b, 0x243044, 0x1a1a1a],
];
export const CLOTH_NAMES = new Set(["Red_Dark", "LightBrown", "Red", "Brown", "LimeGreen", "White"]);

export const LOOK_KEY = "hangout-look";

export function lookFromCodes(codes: number[]): Look {
  const pick = <T,>(list: T[], index: number | undefined) => list[Math.abs(Math.trunc(index ?? 0)) % list.length];
  return {
    skin: pick(SKINS, codes[0]),
    hair: pick(HAIRS, codes[1]),
    cloth: pick(CLOTHES, codes[2]),
    police: false,
  };
}

export function readLookCodes(): number[] {
  const next = [2, 0, 0, 0, 0];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOOK_KEY) ?? "");
    if (!Array.isArray(parsed)) return next;
    for (let slot = 0; slot < 5; slot += 1) {
      next[slot] = Math.abs(Math.trunc(Number(parsed[slot]) || 0));
    }
    next[3] %= 2;
    next[4] %= 5;
    return next;
  } catch {
    return next;
  }
}

export function saveLookCodes(codes: number[]) {
  try {
    window.localStorage.setItem(LOOK_KEY, JSON.stringify(codes));
  } catch {
    /* ignore */
  }
}

export function clothColor(meshName: string, look: Look) {
  const name = meshName.toLowerCase();
  if (look.police) {
    if (name.includes("leg")) return 0x151922;
    if (name.includes("feet") || name.includes("foot")) return 0x111111;
    return 0x1a2d52;
  }
  if (name.includes("leg")) return look.cloth[1] ?? look.cloth[0];
  if (name.includes("feet") || name.includes("foot")) return look.cloth[2] ?? 0x241c18;
  return look.cloth[0];
}

function asPhysical(material: Material): MeshPhysicalMaterial {
  if ((material as MeshPhysicalMaterial).isMeshPhysicalMaterial) {
    return material.clone() as MeshPhysicalMaterial;
  }
  const src = material as MeshStandardMaterial;
  const next = new MeshPhysicalMaterial();
  if (src.color) next.color.copy(src.color);
  next.map = src.map ?? null;
  next.normalMap = src.normalMap ?? null;
  next.roughnessMap = src.roughnessMap ?? null;
  next.metalnessMap = src.metalnessMap ?? null;
  next.aoMap = src.aoMap ?? null;
  next.emissiveMap = src.emissiveMap ?? null;
  if (src.emissive) next.emissive.copy(src.emissive);
  next.emissiveIntensity = src.emissiveIntensity ?? 0;
  next.roughness = src.roughness ?? 0.5;
  next.metalness = src.metalness ?? 0;
  next.transparent = Boolean(src.transparent);
  next.opacity = src.opacity ?? 1;
  next.side = src.side;
  next.name = src.name;
  next.vertexColors = Boolean(src.vertexColors);
  next.alphaMap = src.alphaMap ?? null;
  next.envMapIntensity = src.envMapIntensity ?? 1;
  if (src.normalScale) next.normalScale.copy(src.normalScale);
  next.aoMapIntensity = src.aoMapIntensity ?? 1;
  next.dithering = true;
  next.flatShading = false;
  return next;
}

const SKIN_SHEEN = new Color(0xffd6b8);

export function applyLookColors(material: MeshStandardMaterial | MeshPhysicalMaterial, meshName: string, look: Look) {
  const name = material.name || "";
  const mesh = meshName.toLowerCase();
  const head = mesh.includes("head");
  const physical = material as MeshPhysicalMaterial;
  const isPhysical = Boolean(physical.isMeshPhysicalMaterial);
  if (!material.color) return;

  if (name === "Skin") {
    material.color.setHex(look.skin);
    material.roughness = 0.55;
    material.metalness = 0;
    material.envMapIntensity = 0.2;
    material.emissive.setHex(look.skin);
    material.emissiveIntensity = 0.02;
    if (isPhysical) {
      physical.sheen = 0.32;
      physical.sheenRoughness = 0.62;
      physical.sheenColor.copy(SKIN_SHEEN);
      physical.clearcoat = 0.07;
      physical.clearcoatRoughness = 0.48;
      physical.ior = 1.38;
      physical.specularIntensity = 0.32;
    }
    return;
  }
  if (name === "Hair" || name === "Eyebrows" || (head && (name === "Brown" || name === "Red" || name === "LimeGreen" || name === "White"))) {
    material.color.setHex(look.hair);
    material.roughness = 0.4;
    material.metalness = 0.02;
    material.envMapIntensity = 0.32;
    material.emissive.setHex(0x000000);
    material.emissiveIntensity = 0;
    if (isPhysical) {
      physical.sheen = 0.75;
      physical.sheenRoughness = 0.28;
      physical.sheenColor.setHex(look.hair);
      physical.clearcoat = 0.14;
      physical.clearcoatRoughness = 0.36;
    }
    return;
  }
  if (name === "Eye") {
    material.roughness = 0.06;
    material.metalness = 0.08;
    material.envMapIntensity = 1.15;
    if (isPhysical) {
      physical.clearcoat = 1;
      physical.clearcoatRoughness = 0.06;
      physical.ior = 1.5;
    }
    return;
  }
  if (name === "Gold" || name === "Earrings") {
    material.roughness = 0.22;
    material.metalness = 0.85;
    material.envMapIntensity = 1.1;
    return;
  }
  if (CLOTH_NAMES.has(name)) {
    material.color.setHex(clothColor(meshName, look));
    material.roughness = 0.56;
    material.metalness = 0;
    material.envMapIntensity = 0.38;
    material.emissive.setHex(0x000000);
    material.emissiveIntensity = 0;
    if (isPhysical) {
      physical.sheen = 0.5;
      physical.sheenRoughness = 0.7;
      physical.sheenColor.setHex(clothColor(meshName, look));
      physical.clearcoat = 0.04;
      physical.clearcoatRoughness = 0.7;
    }
  }
}

export function styleMaterial(material: Material, meshName: string, look: Look) {
  const next = asPhysical(material);
  next.flatShading = false;
  applyLookColors(next, meshName, look);
  return next;
}

function rawComponent(attr: BufferAttribute, index: number, k: number) {
  const interleaved = attr as BufferAttribute & {
    isInterleavedBufferAttribute?: boolean;
    data?: { array: ArrayLike<number>; stride: number };
    offset?: number;
  };
  if (interleaved.isInterleavedBufferAttribute && interleaved.data) {
    return interleaved.data.array[index * interleaved.data.stride + (interleaved.offset ?? 0) + k] ?? 0;
  }
  return attr.array[index * attr.itemSize + k] ?? 0;
}

function smoothSkinnedGeometry(geometry: BufferGeometry) {
  const src = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  src.deleteAttribute("normal");
  const pos = src.getAttribute("position");
  if (!pos) return geometry;

  const names = Object.keys(src.attributes);
  const remap: number[] = new Array(pos.count);
  const buckets = new Map<string, number>();
  const values: Record<string, number[]> = {};
  for (const name of names) values[name] = [];

  let unique = 0;
  for (let i = 0; i < pos.count; i += 1) {
    const key = `${Math.round(pos.getX(i) * 10000)},${Math.round(pos.getY(i) * 10000)},${Math.round(pos.getZ(i) * 10000)}`;
    const existing = buckets.get(key);
    if (existing !== undefined) {
      remap[i] = existing;
      continue;
    }
    buckets.set(key, unique);
    remap[i] = unique;
    for (const name of names) {
      const attr = src.getAttribute(name);
      for (let k = 0; k < attr.itemSize; k += 1) {
        values[name].push(rawComponent(attr, i, k));
      }
    }
    unique += 1;
  }

  if (unique < 3) return geometry;

  const out = new BufferGeometry();
  for (const name of names) {
    const attr = src.getAttribute(name);
    const ArrayCtor = attr.array.constructor as new (data: number[]) => Float32Array;
    out.setAttribute(name, new BufferAttribute(new ArrayCtor(values[name]), attr.itemSize, attr.normalized));
  }
  out.setIndex(remap);
  out.groups = src.groups.map((group) => ({ ...group }));
  out.computeVertexNormals();
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

export function prepareCharacter(root: Object3D) {
  root.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    if (mesh.userData.hangoutSmoothed) return;
    mesh.geometry = smoothSkinnedGeometry(mesh.geometry);
    const skinned = mesh as SkinnedMesh;
    if (skinned.isSkinnedMesh && skinned.skeleton) {
      skinned.bind(skinned.skeleton, skinned.bindMatrix);
    }
    mesh.userData.hangoutSmoothed = true;
  });
}
