import * as THREE from "three";
import { VRButton } from "three/addons/webxr/VRButton.js";
import RAPIER from "@dimforge/rapier3d-compat";
import "./styles.css";
import { createInitialState, reduceGame, type State } from "./core/GameState";
import { collect, createCollection } from "./gameplay/Rules";
import { normalizeAxis } from "./input/InputManager";

const canvas = document.querySelector("canvas")!;
const panel = document.querySelector<HTMLElement>("#panel")!;
const hud = document.querySelector<HTMLElement>("#hud")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#87c9ed");
scene.fog = new THREE.Fog("#87c9ed", 18, 42);
const camera = new THREE.PerspectiveCamera(
  58,
  innerWidth / innerHeight,
  0.1,
  100,
);
camera.position.set(8, 8, 12);
const world = new THREE.Group();
world.position.set(0, -1.15, -3.6);
scene.add(world);
scene.add(new THREE.HemisphereLight("#d6efff", "#315b34", 2));
const sun = new THREE.DirectionalLight("#fff4c7", 2.5);
sun.position.set(8, 12, 8);
sun.castShadow = true;
scene.add(sun);
const keys = new Set<string>();
let state: State = createInitialState(),
  collection = createCollection();
const checkpoint = new THREE.Vector3(-7, 1.6, 0);
let health = 3,
  vy = 0,
  grounded = false,
  invulnerable = 0,
  elapsed = 0,
  xrLast = 0;
const player = new THREE.Group();
const avatarMat = new THREE.MeshStandardMaterial({
  color: "#ff7567",
  roughness: 0.65,
});
const body = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.42, 0.75, 4, 10),
  avatarMat,
);
body.castShadow = true;
player.add(body);
const cap = new THREE.Mesh(
  new THREE.SphereGeometry(0.48, 12, 8),
  new THREE.MeshStandardMaterial({ color: "#ffe36e" }),
);
cap.position.y = 0.53;
player.add(cap);
world.add(player);
const colliders: { box: THREE.Box3; top: number }[] = [];
const seeds: { id: string; mesh: THREE.Object3D }[] = [];
const shards: { id: string; mesh: THREE.Object3D }[] = [];
const enemies: {
  mesh: THREE.Group;
  dir: number;
  min: number;
  max: number;
  dead: boolean;
}[] = [];
function cube(
  pos: THREE.Vector3,
  size: THREE.Vector3,
  color: string,
  collider = true,
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size.x, size.y, size.z),
    new THREE.MeshStandardMaterial({ color, roughness: 0.8 }),
  );
  mesh.position.copy(pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  world.add(mesh);
  if (collider)
    colliders.push({
      box: new THREE.Box3().setFromCenterAndSize(pos, size),
      top: pos.y + size.y / 2,
    });
  return mesh;
}
// Floating toy islands: meadow, terrace, and crossing.
cube(new THREE.Vector3(-5, 0, 0), new THREE.Vector3(7, 1, 7), "#4d914d");
cube(new THREE.Vector3(1, 1, 0), new THREE.Vector3(5, 1, 6), "#4d914d");
cube(new THREE.Vector3(8, 2, 0), new THREE.Vector3(7, 1, 7), "#4d914d");
for (const [x, z] of [
  [-7, -2],
  [-4, 2],
  [-1, -2],
  [2, 2],
  [6, -2],
  [10, 2],
]) {
  cube(
    new THREE.Vector3(x, 1.8, z),
    new THREE.Vector3(0.35, 1.8, 0.35),
    "#7e4e2d",
    false,
  );
  const crown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: "#367b46" }),
  );
  crown.position.set(x, 3, z);
  world.add(crown);
}
function seed(id: string, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 8),
    new THREE.MeshStandardMaterial({ color: "#79ffbe", emissive: "#207344" }),
  );
  mesh.position.set(x, y, z);
  world.add(mesh);
  seeds.push({ id, mesh });
}
function shard(id: string, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.38),
    new THREE.MeshStandardMaterial({ color: "#ffdd65", emissive: "#a97000" }),
  );
  mesh.position.set(x, y, z);
  world.add(mesh);
  shards.push({ id, mesh });
}
for (let i = 0; i < 12; i++)
  seed(`seed-${i}`, -7 + i * 1.35, 1.2 + (i > 7 ? 1 : 0), i % 2 ? 1.4 : -1.3);
shard("shard-meadow", -2, 2.3, 0);
shard("shard-terrace", 2, 2.4, 1);
shard("shard-crossing", 9, 3.4, -1);
// Stepping blocks, one reward block, platform and hazard route.
for (const [x, y, z] of [
  [-2, 1.1, 0],
  [3, 2, 1],
  [6, 2.5, -1],
])
  cube(
    new THREE.Vector3(x, y, z),
    new THREE.Vector3(1.35, 0.45, 1.35),
    "#e8a33e",
  );
const reward = cube(
  new THREE.Vector3(1, 3.15, -1.6),
  new THREE.Vector3(1, 0.7, 1),
  "#edc64c",
);
let rewardHit = false;
const platform = cube(
  new THREE.Vector3(6, 3, -1),
  new THREE.Vector3(2, 0.35, 1.3),
  "#8396ed",
);
const hazard = new THREE.Mesh(
  new THREE.ConeGeometry(0.32, 0.7, 8),
  new THREE.MeshStandardMaterial({ color: "#cf3d51", emissive: "#6b0713" }),
);
hazard.position.set(7, 2.85, 1.4);
world.add(hazard);
for (const [x, min, max] of [
  [2, -0.5, 3.7],
  [7, 5.7, 9],
]) {
  const m = new THREE.Group();
  const b = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 10, 8),
    new THREE.MeshStandardMaterial({ color: "#7fb855" }),
  );
  b.scale.y = 0.7;
  m.add(b);
  m.position.set(x, 2.1, 0);
  world.add(m);
  enemies.push({ mesh: m, dir: 1, min, max, dead: false });
}
const portal = new THREE.Mesh(
  new THREE.TorusGeometry(0.9, 0.18, 10, 20),
  new THREE.MeshStandardMaterial({ color: "#64758c", emissive: "#182233" }),
);
portal.position.set(10, 3.2, 0);
portal.rotation.x = Math.PI / 2;
world.add(portal);
const checkpointMesh = new THREE.Mesh(
  new THREE.ConeGeometry(0.25, 1.3, 4),
  new THREE.MeshStandardMaterial({ color: "#7be7ff" }),
);
checkpointMesh.position.set(1, 2.15, -2.2);
world.add(checkpointMesh);
function reset() {
  state = reduceGame(state, { type: "RESTART" });
  collection = createCollection();
  health = 3;
  elapsed = 0;
  vy = 0;
  checkpoint.set(-7, 1.6, 0);
  player.position.copy(checkpoint);
  for (const s of [...seeds, ...shards]) s.mesh.visible = true;
  for (const e of enemies) {
    e.dead = false;
    e.mesh.visible = true;
  }
  rewardHit = false;
  reward.material = new THREE.MeshStandardMaterial({ color: "#edc64c" });
  showHUD();
}
function start() {
  state = reduceGame(state, { type: "START" });
  reset();
  panel.innerHTML = "";
  hud.hidden = false;
  showHUD();
}
function showHUD() {
  hud.innerHTML = `❤ ${"●".repeat(health)}<br>✦ Seeds ${collection.seeds}/12<br>◆ Shards ${collection.shards}/3<br>⏱ ${elapsed.toFixed(1)}s`;
}
function menu(message = "") {
  hud.hidden = true;
  panel.innerHTML = `<div><h1>Pipebound VR</h1><h2>Starfall Isles</h2><p class="hint">A cozy original 3D diorama platform adventure.<br>Desktop: WASD / arrows to move, Space to jump, Q/E to orbit, Esc to pause.<br>Quest: left stick moves, A jumps, right stick snaps the world, both grips recenter.</p><button id="play">Play</button><button id="controls">Controls</button><p>${message}</p></div>`;
  document.querySelector("#play")?.addEventListener("click", start);
  document
    .querySelector("#controls")
    ?.addEventListener("click", () =>
      alert(
        "Collect 3 Star Shards to awaken the portal. Jump on Mosslings, hit gold blocks from below, avoid crimson spikes, and use the moving platform.",
      ),
    );
}
function complete() {
  if (state.phase !== "playing") return;
  state = reduceGame(state, { type: "COMPLETE" });
  hud.hidden = true;
  panel.innerHTML = `<div><h1>Isles Restored!</h1><p>Time: ${elapsed.toFixed(1)} seconds<br>Glow Seeds: ${collection.seeds}/12<br>Damage: ${state.stats.damage}<br>Star Shards: ${collection.shards}/3</p><button id="again">Play again</button></div>`;
  document.querySelector("#again")?.addEventListener("click", start);
}
function damage() {
  if (invulnerable > 0) return;
  health--;
  state = reduceGame(state, { type: "DAMAGE" });
  invulnerable = 1.25;
  body.material = new THREE.MeshStandardMaterial({ color: "#fff" });
  if (health <= 0) respawn();
}
function respawn() {
  health = 3;
  vy = 0;
  player.position.copy(checkpoint);
}
function update(dt: number) {
  if (state.phase !== "playing") return;
  elapsed += dt;
  state = reduceGame(state, { type: "TICK", seconds: dt });
  invulnerable = Math.max(0, invulnerable - dt);
  if (invulnerable === 0) body.material = avatarMat;
  const x =
    (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
    (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  const z =
    (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) -
    (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0);
  const axis = normalizeAxis(x, z);
  const speed = 3.6;
  player.position.x += axis.x * speed * dt;
  player.position.z += axis.y * speed * dt;
  vy -= 14 * dt;
  player.position.y += vy * dt;
  grounded = false;
  for (const c of colliders) {
    if (
      player.position.x > c.box.min.x - 0.25 &&
      player.position.x < c.box.max.x + 0.25 &&
      player.position.z > c.box.min.z - 0.25 &&
      player.position.z < c.box.max.z + 0.25 &&
      player.position.y <= c.top + 0.75 &&
      player.position.y >= c.top - 0.7 &&
      vy <= 0
    ) {
      player.position.y = c.top + 0.75;
      vy = 0;
      grounded = true;
    }
  }
  if (player.position.y < -5) respawn();
  const t = elapsed;
  platform.position.x = 6 + Math.sin(t) * 1.6;
  for (const e of enemies) {
    if (!e.dead) {
      e.mesh.position.x += e.dir * dt;
      if (e.mesh.position.x < e.min || e.mesh.position.x > e.max) e.dir *= -1;
      if (player.position.distanceTo(e.mesh.position) < 0.75) {
        if (vy < -0.6 && player.position.y > e.mesh.position.y + 0.2) {
          e.dead = true;
          e.mesh.visible = false;
          vy = 3.8;
        } else damage();
      }
    }
  }
  for (const s of seeds) {
    s.mesh.rotation.y += dt * 3;
    if (s.mesh.visible && player.position.distanceTo(s.mesh.position) < 0.7) {
      s.mesh.visible = false;
      collection = collect(collection, s.id, "seed");
      state = reduceGame(state, { type: "COLLECT_SEED" });
    }
  }
  for (const s of shards) {
    s.mesh.rotation.y += dt * 2;
    if (s.mesh.visible && player.position.distanceTo(s.mesh.position) < 0.75) {
      s.mesh.visible = false;
      collection = collect(collection, s.id, "shard");
      state = reduceGame(state, { type: "COLLECT_SHARD" });
    }
  }
  if (
    !rewardHit &&
    vy > 0 &&
    player.position.distanceTo(reward.position) < 0.9 &&
    player.position.y < reward.position.y
  ) {
    rewardHit = true;
    seed("reward-seed", 1, 4, -1.6);
    reward.material = new THREE.MeshStandardMaterial({ color: "#805d49" });
  }
  if (player.position.distanceTo(checkpointMesh.position) < 0.8) {
    checkpoint.copy(checkpointMesh.position).add(new THREE.Vector3(0, 0.1, 0));
    checkpointMesh.material = new THREE.MeshStandardMaterial({
      color: "#fff28a",
    });
  }
  if (player.position.distanceTo(hazard.position) < 0.7) damage();
  portal.material = new THREE.MeshStandardMaterial({
    color: collection.portalUnlocked ? "#ffe263" : "#64758c",
    emissive: collection.portalUnlocked ? "#a56e00" : "#182233",
  });
  if (
    collection.portalUnlocked &&
    player.position.distanceTo(portal.position) < 1.2
  )
    complete();
  camera.position.lerp(
    new THREE.Vector3(
      player.position.x + 8,
      player.position.y + 7,
      player.position.z + 12,
    ),
    Math.min(1, dt * 3),
  );
  camera.lookAt(player.position);
  showHUD();
}
addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "Space" && grounded) {
    vy = 5.8;
  }

  if (e.code === "Escape" && state.phase === "playing") {
    state = reduceGame(state, { type: "PAUSE" });
    menu("Paused — press Play to restart.");
  }
  if (e.code === "KeyR") world.position.set(0, -1.15, -3.6);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
addEventListener("blur", () => keys.clear());
try {
  await RAPIER.init();
} catch {
  console.warn(
    "Rapier initialization unavailable; using deterministic primitive fallback.",
  );
}
if ("xr" in navigator) {
  const button = VRButton.createButton(renderer);
  button.id = "vr-button";
  document.body.append(button);
  renderer.xr.addEventListener("sessionstart", () => {
    world.position.set(0, -1.15, -2.7);
  });
  renderer.xr.addEventListener("sessionend", () => keys.clear());
}
renderer.setAnimationLoop((time) => {
  const dt = Math.min(0.05, (time - xrLast || 16) / 1000);
  xrLast = time;
  update(dt);
  renderer.render(scene, camera);
});
player.position.copy(checkpoint);
menu(
  "WebXR is optional: desktop play remains available if your browser does not support immersive VR.",
);
