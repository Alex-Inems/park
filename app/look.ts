import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Bone,
  type Material,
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
    material.color.setHex(0x0b0b0c);
    material.roughness = 0.35;
    material.metalness = 0;
    material.envMapIntensity = 0.05;
    material.emissive.setHex(0x000000);
    material.emissiveIntensity = 0;
    if (isPhysical) {
      physical.clearcoat = 0;
      physical.sheen = 0;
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

function materialName(mesh: Mesh) {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return material?.name || "";
}

function isEyeMesh(mesh: Mesh) {
  const mat = materialName(mesh);
  if (mat === "Eye") return true;
  if (!mesh.name.toLowerCase().includes("head")) return false;
  const count = mesh.geometry.getAttribute("position")?.count ?? 0;
  return mat === "Brown" && count >= 32 && count <= 192;
}

function worldPoints(mesh: Mesh) {
  const pos = mesh.geometry.getAttribute("position");
  const points: Vector3[] = [];
  if (!pos) return points;
  const vertex = new Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    vertex.fromBufferAttribute(pos, i);
    points.push(mesh.localToWorld(vertex.clone()));
  }
  return points;
}

function splitEyeClusters(points: Vector3[]) {
  const mid = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const left = points.filter((point) => point.x < mid);
  const right = points.filter((point) => point.x >= mid);
  if (left.length < 4 || right.length < 4) return null;
  return [left, right];
}

function fitEyeOpening(points: Vector3[], outward: Vector3) {
  const center = new Vector3();
  for (const point of points) center.add(point);
  center.multiplyScalar(1 / points.length);
  const z = outward.clone().normalize();
  const x = new Vector3(0, 1, 0).cross(z);
  if (x.lengthSq() < 1e-10) x.set(1, 0, 0).cross(z);
  x.normalize();
  const y = new Vector3().crossVectors(z, x).normalize();
  let rx = 0;
  let ry = 0;
  for (const point of points) {
    const delta = point.clone().sub(center);
    rx = Math.max(rx, Math.abs(delta.dot(x)));
    ry = Math.max(ry, Math.abs(delta.dot(y)));
  }
  return { center, x, y, z, rx: Math.max(rx, 1e-6), ry: Math.max(ry, 1e-6) };
}

function makeEyeMaterials() {
  const sclera = new MeshPhysicalMaterial({
    name: "EyeSclera",
    color: 0xf4f1ea,
    roughness: 0.42,
    metalness: 0,
    sheen: 0.35,
    sheenColor: new Color(0xffe8dc),
    sheenRoughness: 0.7,
    envMapIntensity: 0.28,
  });
  const iris = new MeshPhysicalMaterial({
    name: "EyeIris",
    color: 0x3c2718,
    roughness: 0.38,
    metalness: 0.04,
    sheen: 0.2,
    sheenColor: new Color(0x6a4428),
    envMapIntensity: 0.22,
  });
  const pupil = new MeshPhysicalMaterial({
    name: "EyePupil",
    color: 0x050506,
    roughness: 0.18,
    metalness: 0,
    envMapIntensity: 0.08,
  });
  const cornea = new MeshPhysicalMaterial({
    name: "EyeCornea",
    color: 0xd7eef8,
    roughness: 0.03,
    metalness: 0,
    transparent: true,
    opacity: 0.22,
    transmission: 0.85,
    thickness: 0.012,
    ior: 1.38,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.35,
    depthWrite: false,
  });
  const light = new MeshBasicMaterial({
    name: "EyeCatchlight",
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  return { sclera, iris, pupil, cornea, light };
}

function buildEyeball(opening: ReturnType<typeof fitEyeOpening>, materials: ReturnType<typeof makeEyeMaterials>) {
  const { rx, ry } = opening;
  const radius = Math.max(rx, ry);
  const eye = new Group();
  eye.name = "HangoutEye";

  const sclera = new Mesh(new SphereGeometry(1, 28, 20), materials.sclera);
  sclera.scale.set(rx * 1.08, ry * 1.08, radius * 0.92);
  sclera.position.z = -radius * 0.22;
  sclera.castShadow = false;
  sclera.receiveShadow = false;
  eye.add(sclera);

  const iris = new Mesh(new CircleGeometry(1, 32), materials.iris);
  iris.scale.set(Math.min(rx, ry) * 0.72, Math.min(rx, ry) * 0.72, 1);
  iris.position.z = radius * 0.52;
  eye.add(iris);

  const pupil = new Mesh(new CircleGeometry(1, 24), materials.pupil);
  pupil.scale.set(Math.min(rx, ry) * 0.34, Math.min(rx, ry) * 0.34, 1);
  pupil.position.z = radius * 0.56;
  eye.add(pupil);

  const corneaHold = new Group();
  const cornea = new Mesh(new SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), materials.cornea);
  cornea.rotation.x = -Math.PI / 2;
  corneaHold.add(cornea);
  corneaHold.scale.set(rx * 1.04, ry * 1.04, radius * 0.7);
  corneaHold.position.z = radius * 0.16;
  corneaHold.renderOrder = 2;
  eye.add(corneaHold);

  const catchlight = new Mesh(new SphereGeometry(1, 10, 8), materials.light);
  catchlight.scale.setScalar(Math.min(rx, ry) * 0.11);
  catchlight.position.set(rx * 0.22, ry * 0.2, radius * 0.72);
  catchlight.renderOrder = 3;
  eye.add(catchlight);

  return eye;
}

function attachCharacterEyes(root: Object3D) {
  if (root.userData.hangoutEyes) return;
  const eyeMeshes: Mesh[] = [];
  root.traverse((child) => {
    const mesh = child as Mesh;
    if (mesh.isMesh && isEyeMesh(mesh)) eyeMeshes.push(mesh);
  });
  if (eyeMeshes.length === 0) return;

  let headBone: Bone | undefined;
  root.traverse((child) => {
    const bone = child as Bone;
    if (!headBone && bone.isBone && bone.name === "Head") headBone = bone;
  });
  const parent = headBone ?? eyeMeshes[0];
  const points = eyeMeshes.flatMap((mesh) => worldPoints(mesh));
  const clusters = splitEyeClusters(points);
  if (!clusters) return;

  const headCenter = new Vector3();
  for (const point of points) headCenter.add(point);
  headCenter.multiplyScalar(1 / points.length);
  const clusterCenters = clusters.map((cluster) => {
    const center = new Vector3();
    for (const point of cluster) center.add(point);
    return center.multiplyScalar(1 / cluster.length);
  });
  const ipd = clusterCenters[0].distanceTo(clusterCenters[1]);
  const materials = makeEyeMaterials();
  const basis = new Matrix4();
  const worldQuat = new Quaternion();
  const parentQuat = new Quaternion();
  const parentScale = new Vector3();
  parent.getWorldScale(parentScale);
  const sx = Math.abs(parentScale.x) || 1;
  const sy = Math.abs(parentScale.y) || 1;

  for (const cluster of clusters) {
    const center = new Vector3();
    for (const point of cluster) center.add(point);
    center.multiplyScalar(1 / cluster.length);
    const outward = center.clone().sub(headCenter);
    if (outward.lengthSq() < 1e-12) outward.set(0, 0, 1);
    else outward.normalize();
    const opening = fitEyeOpening(cluster, outward);
    if (ipd > 0 && (opening.rx > ipd * 0.48 || opening.ry > ipd * 0.48)) continue;
    const localOpening = {
      ...opening,
      rx: opening.rx / sx,
      ry: opening.ry / sy,
    };
    const eyeball = buildEyeball(localOpening, materials);
    parent.getWorldQuaternion(parentQuat);
    basis.makeBasis(opening.x, opening.y, opening.z);
    worldQuat.setFromRotationMatrix(basis);
    eyeball.quaternion.copy(parentQuat.clone().invert().multiply(worldQuat));
    eyeball.position.copy(parent.worldToLocal(opening.center.clone()));
    parent.add(eyeball);
  }

  for (const mesh of eyeMeshes) mesh.visible = false;
  root.userData.hangoutEyes = true;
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
  root.updateMatrixWorld(true);
  attachCharacterEyes(root);
}
