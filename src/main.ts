import * as THREE from "three";
import { VRButton } from "three/addons/webxr/VRButton.js";
import RAPIER from "@dimforge/rapier3d-compat";
import "./styles.css";
import { createInitialState, reduceGame, type State } from "./core/GameState";
import { collect, createCollection } from "./gameplay/Rules";
import { normalizeAxis } from "./input/InputManager";
import {
  createPlatformHero,
  type HeroAnimationState,
} from "./gameplay/PlatformHero";
import {
  applyScore,
  completionBonus,
  createScoreState,
} from "./gameplay/Scoring";
import {
  createXRControlState,
  readQuestGamepads,
  stepXRControls,
  type XRGamepadLike,
} from "./input/XRGamepad";

const canvas = document.querySelector("canvas")!;
const panel = document.querySelector<HTMLElement>("#panel")!;
const hud = document.querySelector<HTMLElement>("#hud")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#87c9ed");
scene.fog = new THREE.Fog("#87c9ed", 28, 75);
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
const hero = createPlatformHero();
player.add(hero.root);
world.add(player);
let score = createScoreState();
let xrControls = createXRControlState();
let xrLeft: XRGamepadLike | undefined;
let xrRight: XRGamepadLike | undefined;
let xrJumpWasPressed = false;
let worldYaw = 0;
let justLanded = 0;
type Collider = { box: THREE.Box3; top: number };
const colliders: Collider[] = [];
const seeds: { id: string; mesh: THREE.Object3D }[] = [];
const shards: { id: string; mesh: THREE.Object3D }[] = [];
const enemies: {
  mesh: THREE.Group;
  dir: number;
  min: number;
  max: number;
  dead: boolean;
  baseY: number;
  speed: number;
  initialPosition: THREE.Vector3;
  initialDir: number;
}[] = [];
const hazards: THREE.Object3D[] = [];
const movingPlatforms: {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  axis: "x" | "z";
  range: number;
  speed: number;
  collider: Collider;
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
// Six-zone adventure course: meadow, village, gauntlet, canyon, tower, summit.
const platforms = [
  [-8, 0, 0, 9, 1, 9, "#4d914d"],
  [0, 0.8, 0, 6, 1, 7, "#58a454"],
  [7, 1.5, 0, 7, 1, 8, "#55934c"],
  [15, 2.2, 0, 7, 1, 7, "#768d42"],
  [23, 3, 0, 7, 1, 8, "#7a8646"],
  [31, 4, 0, 8, 1, 9, "#617745"],
] as const;
for (const [x, y, z, sx, sy, sz, color] of platforms)
  cube(new THREE.Vector3(x, y, z), new THREE.Vector3(sx, sy, sz), color);

// Route-defining jump stairs and tower climb.
for (const [x, y, z, sx, sz] of [
  [-3.2, 1.2, 2.4, 1.4, 1.4],
  [3.5, 2, -2.2, 1.5, 1.5],
  [10.8, 2.8, 2.5, 1.4, 1.4],
  [18.6, 3.6, -2.6, 1.5, 1.5],
  [26.3, 4.5, 2.5, 1.4, 1.4],
  [29, 5.2, -2.4, 1.4, 1.4],
  [31, 6, 0, 2.4, 2.4],
  [31, 7.2, 0, 1.7, 1.7],
] as const)
  cube(new THREE.Vector3(x, y, z), new THREE.Vector3(sx, 0.45, sz), "#e7a640");

// Village cottages, trees and summit towers make the world read as a place.
for (const [x, z, color] of [
  [-10, -2.8, "#f2d29d"],
  [-6, 2.8, "#f0b68c"],
  [1, 2.3, "#d7c08c"],
] as const) {
  cube(
    new THREE.Vector3(x, 1.35, z),
    new THREE.Vector3(1.8, 1.7, 1.7),
    color,
    false,
  );
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(1.45, 1.1, 4),
    new THREE.MeshStandardMaterial({ color: "#a94c42" }),
  );
  roof.position.set(x, 2.75, z);
  roof.rotation.y = Math.PI / 4;
  world.add(roof);
}
for (const [x, z] of [
  [-12, 3],
  [-9, -3],
  [-4, 3],
  [4, -3],
  [13, 3],
  [21, -3],
  [29, 3],
] as const) {
  cube(
    new THREE.Vector3(x, 1.5, z),
    new THREE.Vector3(0.35, 2.2, 0.35),
    "#7e4e2d",
    false,
  );
  const crown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.1, 0),
    new THREE.MeshStandardMaterial({ color: "#367b46" }),
  );
  crown.position.set(x, 3.2, z);
  world.add(crown);
}
for (const x of [28, 34]) {
  cube(
    new THREE.Vector3(x, 6.1, -3.3),
    new THREE.Vector3(1.8, 5, 1.8),
    "#7e6f74",
    false,
  );
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: "#593f68" }),
  );
  roof.position.set(x, 9.3, -3.3);
  world.add(roof);
}

function seed(id: string, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.2, 0.07, 8, 14),
    new THREE.MeshStandardMaterial({ color: "#79ffbe", emissive: "#207344" }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.x = Math.PI / 2;
  world.add(mesh);
  seeds.push({ id, mesh });
}
function shard(id: string, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42),
    new THREE.MeshStandardMaterial({ color: "#ffdd65", emissive: "#a97000" }),
  );
  mesh.position.set(x, y, z);
  world.add(mesh);
  shards.push({ id, mesh });
}
let seedIndex = 0;
for (const [x, y, z] of [
  [-11, 1, -2],
  [-9, 1.2, 0],
  [-7, 1, 2],
  [-5, 1, -1],
  [-3.2, 2, 2.4],
  [-1, 2, 0],
  [1, 2, 2],
  [3.5, 2.8, -2.2],
  [5, 2.6, 0],
  [7, 2.6, -2],
  [9, 2.7, 1],
  [10.8, 3.6, 2.5],
  [13, 3.3, -2],
  [15, 3.4, 0],
  [17, 3.5, 2],
  [18.6, 4.4, -2.6],
  [21, 4.2, 1],
  [23, 4.2, -2],
  [25, 4.2, 1],
  [26.3, 5.3, 2.5],
  [28, 5.2, 0],
  [29, 6, -2.4],
  [31, 5.4, 2],
  [33, 5.4, 0],
  [31, 6.8, 0],
  [31, 8, 0],
  [34, 5.3, 2],
  [35, 5.3, -1],
  [30, 5.3, -3],
  [33, 7.5, -3],
] as const)
  seed(`seed-${seedIndex++}`, x, y, z);
shard("shard-meadow", -3.2, 2.8, 2.4);
shard("shard-gauntlet", 15, 4, 0);
shard("shard-summit", 31, 8.8, 0);

function addMovingPlatform(
  x: number,
  y: number,
  z: number,
  axis: "x" | "z",
  range: number,
  speed: number,
) {
  const mesh = cube(
    new THREE.Vector3(x, y, z),
    new THREE.Vector3(2.2, 0.35, 1.8),
    "#7189dc",
  );
  const collider = colliders[colliders.length - 1];
  movingPlatforms.push({
    mesh,
    origin: mesh.position.clone(),
    axis,
    range,
    speed,
    collider,
  });
  return mesh;
}
addMovingPlatform(19, 4.15, 2.2, "z", 2.3, 1.1);
addMovingPlatform(24.5, 4.9, -2.2, "x", 1.8, 1.35);

function addHazard(x: number, y: number, z: number) {
  const group = new THREE.Group();
  for (const offset of [-0.45, 0, 0.45]) {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.25, 0.75, 6),
      new THREE.MeshStandardMaterial({ color: "#cf3d51", emissive: "#5b0811" }),
    );
    spike.position.x = offset;
    group.add(spike);
  }
  group.position.set(x, y, z);
  world.add(group);
  hazards.push(group);
  return group;
}
addHazard(8, 2.65, 2.4);
addHazard(14, 3.35, -2.4);
addHazard(22, 4.15, 2.6);
addHazard(30, 5.15, -2.7);

function addEnemy(
  x: number,
  y: number,
  z: number,
  min: number,
  max: number,
  variant: "beetle" | "shell",
) {
  const m = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: variant === "beetle" ? "#8b4b36" : "#3e9b66",
    roughness: 0.7,
  });
  const shellMat = new THREE.MeshStandardMaterial({
    color: variant === "beetle" ? "#d26745" : "#267a56",
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 9), bodyMat);
  body.scale.y = 0.72;
  body.castShadow = true;
  m.add(body);
  const shell = new THREE.Mesh(
    variant === "beetle"
      ? new THREE.DodecahedronGeometry(0.38, 0)
      : new THREE.SphereGeometry(0.4, 10, 8),
    shellMat,
  );
  shell.position.set(0, 0.12, -0.22);
  shell.scale.z = 0.65;
  m.add(shell);
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(0.27, 0.14, 0.36),
      new THREE.MeshStandardMaterial({ color: "#34231f" }),
    );
    foot.position.set(side * 0.28, -0.36, 0.08);
    m.add(foot);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshStandardMaterial({ color: "white" }),
    );
    eye.position.set(side * 0.16, 0.08, 0.4);
    m.add(eye);
    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 6),
      new THREE.MeshStandardMaterial({ color: "#171923" }),
    );
    pupil.position.set(side * 0.16, 0.08, 0.475);
    m.add(pupil);
    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.045, 0.05),
      new THREE.MeshStandardMaterial({ color: "#33221e" }),
    );
    brow.position.set(side * 0.16, 0.22, 0.47);
    brow.rotation.z = side * 0.25;
    m.add(brow);
  }
  m.position.set(x, y, z);
  world.add(m);
  enemies.push({
    mesh: m,
    dir: 1,
    min,
    max,
    dead: false,
    baseY: y,
    speed: variant === "beetle" ? 1.15 : 0.8,
    initialPosition: m.position.clone(),
    initialDir: 1,
  });
}
addEnemy(5, 2.55, 0, 4, 8, "beetle");
addEnemy(11.5, 3.25, -1, 10, 14, "shell");
addEnemy(15, 3.95, 1, 13, 17, "beetle");
addEnemy(21, 4.7, -1, 20, 24, "shell");
addEnemy(27, 5.2, 0, 26, 29, "beetle");
addEnemy(33, 5.7, 1, 31, 35, "shell");

const reward = cube(
  new THREE.Vector3(1, 3.4, -1.8),
  new THREE.Vector3(1, 0.75, 1),
  "#edc64c",
);
let rewardHit = false;
let checkpointActive = false;
const portal = new THREE.Mesh(
  new THREE.TorusGeometry(0.9, 0.18, 10, 20),
  new THREE.MeshStandardMaterial({ color: "#64758c", emissive: "#182233" }),
);
portal.position.set(34, 5.7, 0);
portal.rotation.x = Math.PI / 2;
world.add(portal);
const checkpointMesh = new THREE.Mesh(
  new THREE.ConeGeometry(0.25, 1.3, 4),
  new THREE.MeshStandardMaterial({ color: "#7be7ff" }),
);
checkpointMesh.position.set(17, 3.75, -2.2);
world.add(checkpointMesh);
function reset() {
  state = reduceGame(state, { type: "RESTART" });
  collection = createCollection();
  health = 3;
  elapsed = 0;
  score = createScoreState();
  vy = 0;
  grounded = false;
  invulnerable = 0;
  justLanded = 0;
  xrJumpWasPressed = false;
  checkpoint.set(-7, 1.6, 0);
  player.position.copy(checkpoint);
  for (let index = seeds.length - 1; index >= 0; index--) {
    if (seeds[index].id === "reward-seed") {
      world.remove(seeds[index].mesh);
      seeds.splice(index, 1);
    }
  }
  for (const s of [...seeds, ...shards]) s.mesh.visible = true;
  for (const e of enemies) {
    e.dead = false;
    e.mesh.visible = true;
    e.mesh.position.copy(e.initialPosition);
    e.dir = e.initialDir;
  }
  for (const moving of movingPlatforms) {
    const delta = moving.origin.clone().sub(moving.mesh.position);
    moving.mesh.position.copy(moving.origin);
    moving.collider.box.translate(delta);
    moving.collider.top = moving.collider.box.max.y;
  }
  rewardHit = false;
  checkpointActive = false;
  const rewardMaterial = reward.material as THREE.MeshStandardMaterial;
  rewardMaterial.color.set("#edc64c");
  const checkpointMaterial =
    checkpointMesh.material as THREE.MeshStandardMaterial;
  checkpointMaterial.color.set("#7be7ff");
  checkpointMaterial.emissive.set("#000000");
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
  hud.innerHTML = `❤ ${"●".repeat(health)}<br>★ Score ${score.points.toLocaleString()}<br>✦ Glow Rings ${collection.seeds}/${seeds.length}<br>◆ Star Shards ${collection.shards}/3<br>⚔ Enemies ${score.enemiesDefeated}/${enemies.length}<br>⏱ ${elapsed.toFixed(1)}s`;
}
function menu(message = "") {
  hud.hidden = true;
  panel.innerHTML = `<div><h1>Pipebound VR</h1><h2>Starfall Isles — Summit Run</h2><p class="hint">Guide Pip across six platforming zones, defeat Shellbacks and Bramble Beetles, collect three Star Shards, and open the summit portal.<br>Desktop: WASD / arrows move, Space jumps, Q/E snap the diorama, R recenters, Esc pauses.<br>Quest 3: left stick moves, A jumps, right stick snap-turns, hold both grips one second to recenter.</p><button id="play">Begin Adventure</button><button id="controls">Mission</button><p>${message}</p></div>`;
  document.querySelector("#play")?.addEventListener("click", start);
  document
    .querySelector("#controls")
    ?.addEventListener("click", () =>
      alert(
        "Collect all 3 Star Shards to awaken the summit portal. Stomp enemies, hit the gold reward block from below, cross moving canyon platforms, activate the midpoint beacon, and avoid crimson spike beds.",
      ),
    );
}
function complete() {
  if (state.phase !== "playing") return;
  const bonus = completionBonus(elapsed);
  score = { ...score, points: score.points + bonus };
  state = reduceGame(state, { type: "COMPLETE" });
  hud.hidden = true;
  panel.innerHTML = `<div><h1>Starfall Summit Restored!</h1><h2>Score ${score.points.toLocaleString()}</h2><p>Time: ${elapsed.toFixed(1)} seconds<br>Completion bonus: ${bonus.toLocaleString()}<br>Glow Rings: ${collection.seeds}/${seeds.length}<br>Enemies defeated: ${score.enemiesDefeated}/${enemies.length}<br>Damage taken: ${state.stats.damage}<br>Star Shards: ${collection.shards}/3</p><button id="again">Play again</button></div>`;
  document.querySelector("#again")?.addEventListener("click", start);
}
function damage() {
  if (invulnerable > 0) return;
  health--;
  state = reduceGame(state, { type: "DAMAGE" });
  invulnerable = 1.25;
  hero.bodyMaterial.color.set("#ffffff");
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
  justLanded = Math.max(0, justLanded - dt);
  if (invulnerable === 0) hero.bodyMaterial.color.set("#e63737");

  const quest = readQuestGamepads(xrLeft, xrRight);
  const xrStep = stepXRControls(xrControls, quest, dt);
  xrControls = xrStep.state;
  if (xrStep.snap) {
    worldYaw += xrStep.snap * THREE.MathUtils.degToRad(30);
    world.rotation.y = worldYaw;
  }
  if (xrStep.recenter) {
    world.position.set(0, -1.15, -2.7);
    worldYaw = 0;
    world.rotation.y = 0;
  }

  const keyboardX =
    (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
    (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  const keyboardZ =
    (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) -
    (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0);
  const axis = normalizeAxis(keyboardX + quest.moveX, keyboardZ + quest.moveY);
  const moving = Math.hypot(axis.x, axis.y);
  const speed = 4.4;
  player.position.x += axis.x * speed * dt;
  player.position.z += axis.y * speed * dt;
  hero.setFacing(axis.x, axis.y, dt);

  if (quest.jump && !xrJumpWasPressed && grounded) vy = 6.35;
  xrJumpWasPressed = quest.jump;
  const wasGrounded = grounded;
  vy -= 15 * dt;
  player.position.y += vy * dt;
  grounded = false;
  for (const c of colliders) {
    if (
      player.position.x > c.box.min.x - 0.28 &&
      player.position.x < c.box.max.x + 0.28 &&
      player.position.z > c.box.min.z - 0.28 &&
      player.position.z < c.box.max.z + 0.28 &&
      player.position.y <= c.top + 0.52 &&
      player.position.y >= c.top - 0.75 &&
      vy <= 0
    ) {
      player.position.y = c.top + 0.48;
      vy = 0;
      grounded = true;
    }
  }
  if (!wasGrounded && grounded) justLanded = 0.16;
  if (player.position.y < -5) respawn();

  for (const p of movingPlatforms) {
    const offset = Math.sin(elapsed * p.speed) * p.range;
    const next = p.origin[p.axis] + offset;
    const delta = next - p.mesh.position[p.axis];
    const riding =
      grounded &&
      player.position.x >= p.collider.box.min.x - 0.28 &&
      player.position.x <= p.collider.box.max.x + 0.28 &&
      player.position.z >= p.collider.box.min.z - 0.28 &&
      player.position.z <= p.collider.box.max.z + 0.28 &&
      Math.abs(player.position.y - (p.collider.top + 0.48)) < 0.08;
    p.mesh.position[p.axis] = next;
    p.collider.box.translate(
      p.axis === "x"
        ? new THREE.Vector3(delta, 0, 0)
        : new THREE.Vector3(0, 0, delta),
    );
    p.collider.top = p.collider.box.max.y;
    if (riding) player.position[p.axis] += delta;
  }
  for (const e of enemies) {
    if (e.dead) continue;
    e.mesh.position.x += e.dir * e.speed * dt;
    e.mesh.position.y = e.baseY + Math.sin(elapsed * 5 + e.min) * 0.07;
    e.mesh.rotation.y = e.dir < 0 ? Math.PI : 0;
    if (e.mesh.position.x < e.min || e.mesh.position.x > e.max) e.dir *= -1;
    if (player.position.distanceTo(e.mesh.position) < 0.9) {
      if (vy < -0.7 && player.position.y > e.mesh.position.y + 0.25) {
        e.dead = true;
        e.mesh.visible = false;
        vy = 4.5;
        score = applyScore(score, "enemy");
      } else damage();
    }
  }
  for (const s of seeds) {
    s.mesh.rotation.z += dt * 2.8;
    if (s.mesh.visible && player.position.distanceTo(s.mesh.position) < 0.72) {
      s.mesh.visible = false;
      const nextCollection = collect(collection, s.id, "seed");
      if (nextCollection !== collection) {
        collection = nextCollection;
        state = reduceGame(state, { type: "COLLECT_SEED" });
        score = applyScore(score, "seed");
      }
    }
  }
  for (const s of shards) {
    s.mesh.rotation.y += dt * 2;
    if (s.mesh.visible && player.position.distanceTo(s.mesh.position) < 0.82) {
      s.mesh.visible = false;
      const nextCollection = collect(collection, s.id, "shard");
      if (nextCollection !== collection) {
        collection = nextCollection;
        state = reduceGame(state, { type: "COLLECT_SHARD" });
        score = applyScore(score, "shard");
      }
    }
  }
  if (
    !rewardHit &&
    vy > 0 &&
    player.position.distanceTo(reward.position) < 1 &&
    player.position.y < reward.position.y
  ) {
    rewardHit = true;
    seed("reward-seed", 1, 4.4, -1.8);
    reward.material = new THREE.MeshStandardMaterial({ color: "#805d49" });
    score = applyScore(score, "reward-block");
  }
  if (
    !checkpointActive &&
    player.position.distanceTo(checkpointMesh.position) < 0.9
  ) {
    checkpointActive = true;
    checkpoint.copy(checkpointMesh.position).add(new THREE.Vector3(0, 0.5, 0));
    const checkpointMaterial =
      checkpointMesh.material as THREE.MeshStandardMaterial;
    checkpointMaterial.color.set("#fff28a");
    checkpointMaterial.emissive.set("#7b6500");
  }
  for (const spike of hazards)
    if (player.position.distanceTo(spike.position) < 0.85) damage();
  portal.rotation.z += dt;
  const portalMaterial = portal.material as THREE.MeshStandardMaterial;
  portalMaterial.color.set(collection.portalUnlocked ? "#ffe263" : "#64758c");
  portalMaterial.emissive.set(
    collection.portalUnlocked ? "#a56e00" : "#182233",
  );
  if (
    collection.portalUnlocked &&
    player.position.distanceTo(portal.position) < 1.2
  )
    complete();

  let animation: HeroAnimationState = "idle";
  if (!grounded) animation = vy > 0 ? "jump" : "fall";
  else if (justLanded > 0) animation = "land";
  else if (moving > 0.08) animation = "run";
  hero.animate(animation, moving, elapsed, dt);

  if (!renderer.xr.isPresenting) {
    camera.position.lerp(
      new THREE.Vector3(
        player.position.x + 8,
        player.position.y + 7,
        player.position.z + 12,
      ),
      Math.min(1, dt * 3),
    );
    camera.lookAt(player.position);
  }
  showHUD();
}
addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "Space" && grounded) vy = 6.35;
  if (e.code === "Escape" && state.phase === "playing") {
    state = reduceGame(state, { type: "PAUSE" });
    menu("Paused — press Play to restart.");
  }
  if (e.code === "KeyQ" || e.code === "KeyE") {
    worldYaw += (e.code === "KeyQ" ? -1 : 1) * THREE.MathUtils.degToRad(30);
    world.rotation.y = worldYaw;
  }
  if (e.code === "KeyR") {
    world.position.set(0, -1.15, renderer.xr.isPresenting ? -2.7 : -3.6);
    worldYaw = 0;
    world.rotation.y = 0;
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
addEventListener("blur", () => keys.clear());
try {
  await (RAPIER.init as unknown as (options: object) => Promise<void>)({});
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
    xrControls = createXRControlState();
  });
  renderer.xr.addEventListener("sessionend", () => {
    keys.clear();
    xrLeft = undefined;
    xrRight = undefined;
    xrJumpWasPressed = false;
  });
  for (let index = 0; index < 2; index++) {
    const controller = renderer.xr.getController(index);
    controller.addEventListener("connected", (event) => {
      const source = event.data as XRInputSource;
      const pad = source.gamepad as XRGamepadLike | undefined;
      if (source.handedness === "left") xrLeft = pad;
      if (source.handedness === "right") xrRight = pad;
    });
    controller.addEventListener("disconnected", (event) => {
      const source = event.data as XRInputSource;
      if (source.handedness === "left") xrLeft = undefined;
      if (source.handedness === "right") xrRight = undefined;
    });
  }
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
