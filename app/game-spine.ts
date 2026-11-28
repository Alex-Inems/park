import { BoxGeometry, CylinderGeometry, Group, Mesh, Vector3 } from "three";
import { Capsule } from "three/examples/jsm/math/Capsule.js";
import { Octree } from "three/examples/jsm/math/Octree.js";

/** three.js examples/games_fps.html (MIT) — gravity, jump impulse, velocity damping. */
export const GRAVITY = 30;
export const STEPS_PER_FRAME = 5;
export const JUMP_SPEED = 12;
export const PLAYER_RADIUS = 0.35;
export const PLAYER_HEIGHT = 1.05;

export type SpineCollider = {
  x: number;
  z: number;
  r: number;
  hx?: number;
  hz?: number;
  rot?: number;
};

export { Capsule, Octree };

const scratch = new Vector3();

export function buildWorldOctree(colliders: SpineCollider[], radius = 18.6) {
  const worldOctree = new Octree();
  const root = new Group();
  const ground = new Mesh(new CylinderGeometry(radius, radius + 3, 0.5, 28));
  ground.position.y = -0.22;
  root.add(ground);
  for (const collider of colliders) {
    if (collider.hx && collider.hz) {
      const mesh = new Mesh(new BoxGeometry(collider.hx * 2, 2.7, collider.hz * 2));
      mesh.position.set(collider.x, 1.35, collider.z);
      mesh.rotation.y = collider.rot ?? 0;
      root.add(mesh);
    } else if (collider.r > 0.18) {
      const mesh = new Mesh(new CylinderGeometry(collider.r, collider.r, 2.5, 8));
      mesh.position.set(collider.x, 1.25, collider.z);
      root.add(mesh);
    }
  }
  worldOctree.fromGraphNode(root);
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (mesh.isMesh) mesh.geometry.dispose();
  });
  return worldOctree;
}

export function makePlayerCapsule(x: number, z: number) {
  return new Capsule(new Vector3(x, PLAYER_RADIUS, z), new Vector3(x, PLAYER_HEIGHT, z), PLAYER_RADIUS);
}

export function setCapsuleCrouch(capsule: Capsule, crouch: boolean) {
  const line = crouch ? 0.42 : PLAYER_HEIGHT - PLAYER_RADIUS;
  capsule.radius = crouch ? 0.28 : PLAYER_RADIUS;
  capsule.end.set(capsule.start.x, capsule.start.y + line, capsule.start.z);
}

function playerCollisions(octree: Octree, capsule: Capsule, velocity: Vector3) {
  const result = octree.capsuleIntersect(capsule);
  let onFloor = false;
  if (result) {
    onFloor = result.normal.y >= 0.15;
    if (!onFloor) {
      velocity.addScaledVector(result.normal, -result.normal.dot(velocity));
    }
    if (result.depth >= 1e-10) {
      capsule.translate(result.normal.multiplyScalar(result.depth));
    }
  }
  return onFloor;
}

export function updatePlayer(
  octree: Octree,
  capsule: Capsule,
  velocity: Vector3,
  deltaTime: number,
  onFloor: boolean,
) {
  let damping = Math.exp(-4 * deltaTime) - 1;
  if (!onFloor) {
    velocity.y -= GRAVITY * deltaTime;
    damping *= 0.1;
  }
  velocity.addScaledVector(velocity, damping);
  scratch.copy(velocity).multiplyScalar(deltaTime);
  capsule.translate(scratch);
  return playerCollisions(octree, capsule, velocity);
}

export function applyMove(
  velocity: Vector3,
  deltaTime: number,
  onFloor: boolean,
  dirX: number,
  dirZ: number,
  speed: number,
) {
  const speedDelta = deltaTime * (onFloor ? speed : speed * 0.32);
  velocity.x += dirX * speedDelta;
  velocity.z += dirZ * speedDelta;
}
