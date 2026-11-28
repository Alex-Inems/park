import type * as THREE from "three";

export type BodyCard = {
  name: string;
  file: string;
};

export const GUY_BODIES: BodyCard[] = [
  { name: "Beach", file: "/models/chars/m_party.glb" },
  { name: "Casual", file: "/models/chars/m_casual.glb" },
  { name: "Suit", file: "/models/chars/m_suit.glb" },
  { name: "Punk", file: "/models/chars/m_punk.glb" },
  { name: "Worker", file: "/models/chars/m_worker.glb" },
];

export const GIRL_BODIES: BodyCard[] = [
  { name: "Party", file: "/models/chars/f_party.glb" },
  { name: "Casual", file: "/models/chars/f_casual.glb" },
  { name: "Suit", file: "/models/chars/f_suit.glb" },
  { name: "Punk", file: "/models/chars/f_punk.glb" },
  { name: "Worker", file: "/models/chars/f_worker.glb" },
];

export const ALL_BODIES = [...GUY_BODIES, ...GIRL_BODIES];

const BONE_ALIAS: Record<string, string> = {
  Body: "Hips",
  WristL: "HandL",
  WristR: "HandR",
};

export function genderFromCodes(codes: number[]) {
  return Math.abs(Math.trunc(codes[3] ?? 0)) % 2;
}

export function bodyFromCodes(codes: number[]) {
  return Math.abs(Math.trunc(codes[4] ?? 0)) % GUY_BODIES.length;
}

export function rigIndexFromCodes(codes: number[]) {
  return genderFromCodes(codes) * GUY_BODIES.length + bodyFromCodes(codes);
}

export function padLook(codes: number[] | undefined): number[] {
  const next = [2, 0, 0, 0, 0];
  if (!codes) return next;
  for (let slot = 0; slot < 5; slot += 1) {
    next[slot] = Math.abs(Math.trunc(Number(codes[slot]) || 0));
  }
  next[3] %= 2;
  next[4] %= GUY_BODIES.length;
  return next;
}

export function retargetClips(
  THREE: typeof import("three"),
  clips: THREE.AnimationClip[],
  root: THREE.Object3D,
) {
  const bones = new Set<string>();
  root.traverse((object) => {
    if ((object as THREE.Bone).isBone) bones.add(object.name);
  });
  return clips.map((clip) => {
    const tracks: THREE.KeyframeTrack[] = [];
    for (const track of clip.tracks) {
      const split = track.name.indexOf(".");
      if (split < 0) continue;
      const bone = track.name.slice(0, split);
      const mapped = bones.has(bone) ? bone : BONE_ALIAS[bone];
      if (!mapped || !bones.has(mapped)) continue;
      const next = track.clone();
      next.name = mapped + track.name.slice(split);
      tracks.push(next);
    }
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  });
}
