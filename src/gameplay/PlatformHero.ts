import * as THREE from "three";

export type HeroAnimationState = "idle" | "run" | "jump" | "fall" | "land";

export type PlatformHero = {
  root: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
  animate: (
    state: HeroAnimationState,
    speed: number,
    time: number,
    dt: number,
  ) => void;
  setFacing: (x: number, z: number, dt: number) => void;
};

const material = (color: THREE.ColorRepresentation, roughness = 0.68) =>
  new THREE.MeshStandardMaterial({ color, roughness });

const mesh = (
  geometry: THREE.BufferGeometry,
  mat: THREE.Material,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
) => {
  const result = new THREE.Mesh(geometry, mat);
  result.position.set(x, y, z);
  result.castShadow = true;
  result.receiveShadow = true;
  parent.add(result);
  return result;
};

function limb(
  parent: THREE.Object3D,
  side: number,
  shoulder: boolean,
  red: THREE.Material,
  blue: THREE.Material,
  skin: THREE.Material,
  glove: THREE.Material,
  boot: THREE.Material,
) {
  const joint = new THREE.Group();
  joint.position.set(side * (shoulder ? 0.39 : 0.2), shoulder ? 1.19 : 0.57, 0);
  parent.add(joint);

  const upper = new THREE.Group();
  joint.add(upper);
  mesh(
    new THREE.CapsuleGeometry(
      shoulder ? 0.11 : 0.14,
      shoulder ? 0.29 : 0.3,
      3,
      8,
    ),
    shoulder ? red : blue,
    upper,
    0,
    -0.2,
    0,
  );

  const lowerJoint = new THREE.Group();
  lowerJoint.position.y = shoulder ? -0.42 : -0.48;
  upper.add(lowerJoint);
  mesh(
    new THREE.CapsuleGeometry(
      shoulder ? 0.1 : 0.13,
      shoulder ? 0.25 : 0.26,
      3,
      8,
    ),
    shoulder ? skin : blue,
    lowerJoint,
    0,
    -0.17,
    0,
  );

  if (shoulder) {
    mesh(
      new THREE.SphereGeometry(0.155, 10, 8),
      glove,
      lowerJoint,
      0,
      -0.39,
      0.02,
    );
  } else {
    const foot = mesh(
      new THREE.BoxGeometry(0.29, 0.18, 0.48),
      boot,
      lowerJoint,
      0,
      -0.41,
      0.1,
    );
    foot.geometry.translate(0, 0, 0.06);
  }

  return { joint, lowerJoint };
}

export function createPlatformHero(): PlatformHero {
  const root = new THREE.Group();
  root.name = "Pip-articulated-hero";
  root.scale.setScalar(0.92);

  const bodyMaterial = material("#e63737");
  const red = bodyMaterial;
  const blue = material("#1766b1");
  const blueDark = material("#10477e");
  const skin = material("#f0aa78");
  const brown = material("#5c2e20");
  const boot = material("#4a291f");
  const white = material("#f8f7ed");
  const black = material("#1e2430", 0.5);
  const gold = material("#f4c746", 0.45);

  // Rounded torso and overall bib.
  mesh(new THREE.CapsuleGeometry(0.34, 0.48, 4, 10), red, root, 0, 0.97, 0);
  const bib = mesh(
    new THREE.BoxGeometry(0.5, 0.52, 0.2),
    blue,
    root,
    0,
    0.9,
    0.28,
  );
  bib.geometry.translate(0, 0, 0.01);
  mesh(
    new THREE.BoxGeometry(0.12, 0.52, 0.1),
    blue,
    root,
    -0.23,
    1.16,
    0.21,
  ).rotation.z = -0.14;
  mesh(
    new THREE.BoxGeometry(0.12, 0.52, 0.1),
    blue,
    root,
    0.23,
    1.16,
    0.21,
  ).rotation.z = 0.14;
  mesh(new THREE.SphereGeometry(0.055, 8, 6), gold, root, -0.16, 1.12, 0.39);
  mesh(new THREE.SphereGeometry(0.055, 8, 6), gold, root, 0.16, 1.12, 0.39);
  mesh(
    new THREE.CylinderGeometry(0.36, 0.34, 0.25, 10),
    blueDark,
    root,
    0,
    0.58,
    0,
  );

  // Head, ears, hair, eyes, nose and moustache make this a character, not a capsule.
  mesh(new THREE.SphereGeometry(0.4, 14, 10), skin, root, 0, 1.68, 0);
  mesh(new THREE.SphereGeometry(0.105, 8, 6), skin, root, -0.39, 1.68, 0);
  mesh(new THREE.SphereGeometry(0.105, 8, 6), skin, root, 0.39, 1.68, 0);
  for (const x of [-0.31, -0.15, 0, 0.15, 0.31])
    mesh(new THREE.SphereGeometry(0.12, 8, 6), brown, root, x, 1.85, -0.19);
  for (const x of [-0.14, 0.14]) {
    mesh(new THREE.SphereGeometry(0.075, 8, 8), white, root, x, 1.75, 0.35);
    mesh(new THREE.SphereGeometry(0.035, 8, 8), black, root, x, 1.75, 0.414);
  }
  mesh(new THREE.SphereGeometry(0.13, 10, 8), skin, root, 0, 1.59, 0.42);
  for (const x of [-0.09, 0.09]) {
    const moustache = mesh(
      new THREE.SphereGeometry(0.095, 8, 6),
      brown,
      root,
      x,
      1.49,
      0.38,
    );
    moustache.scale.set(1.35, 0.55, 0.5);
  }

  // Original red cap, deliberately without a franchise emblem.
  const cap = mesh(
    new THREE.SphereGeometry(0.43, 14, 8),
    red,
    root,
    0,
    1.98,
    0,
  );
  cap.scale.y = 0.48;
  const brim = mesh(
    new THREE.BoxGeometry(0.47, 0.08, 0.34),
    red,
    root,
    0,
    1.91,
    0.3,
  );
  brim.geometry.translate(0, 0, 0.03);

  const leftArm = limb(root, -1, true, red, blue, skin, white, boot);
  const rightArm = limb(root, 1, true, red, blue, skin, white, boot);
  const leftLeg = limb(root, -1, false, red, blue, skin, white, boot);
  const rightLeg = limb(root, 1, false, red, blue, skin, white, boot);

  let animationWeight = 0;
  let landing = 0;

  return {
    root,
    bodyMaterial,
    setFacing(x, z, dt) {
      if (x * x + z * z < 0.02) return;
      const target = Math.atan2(x, z);
      let delta = target - root.rotation.y;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      root.rotation.y += delta * Math.min(1, dt * 12);
    },
    animate(state, speed, time, dt) {
      animationWeight +=
        (Math.min(1, speed) - animationWeight) * Math.min(1, dt * 10);
      const cycle = time * (7 + speed * 4);
      const swing = Math.sin(cycle) * 0.78 * animationWeight;
      const bend = Math.max(0, -Math.sin(cycle)) * 0.55 * animationWeight;

      leftArm.joint.rotation.x = swing;
      rightArm.joint.rotation.x = -swing;
      leftLeg.joint.rotation.x = -swing;
      rightLeg.joint.rotation.x = swing;
      leftArm.lowerJoint.rotation.x = -0.18 - bend * 0.4;
      rightArm.lowerJoint.rotation.x =
        -0.18 - (0.55 - bend) * animationWeight * 0.4;
      leftLeg.lowerJoint.rotation.x = bend;
      rightLeg.lowerJoint.rotation.x =
        Math.max(0, Math.sin(cycle)) * 0.55 * animationWeight;
      root.position.y = Math.abs(Math.sin(cycle)) * 0.035 * animationWeight;
      root.rotation.z = Math.sin(cycle * 0.5) * 0.025 * animationWeight;

      if (state === "idle") {
        root.position.y = Math.sin(time * 2.2) * 0.018;
        leftArm.joint.rotation.z = 0.08;
        rightArm.joint.rotation.z = -0.08;
      } else {
        leftArm.joint.rotation.z = 0;
        rightArm.joint.rotation.z = 0;
      }
      if (state === "jump") {
        leftArm.joint.rotation.x = -2.35;
        rightArm.joint.rotation.x = -2.35;
        leftLeg.joint.rotation.x = 0.42;
        rightLeg.joint.rotation.x = 0.42;
        leftLeg.lowerJoint.rotation.x = 0.65;
        rightLeg.lowerJoint.rotation.x = 0.65;
      } else if (state === "fall") {
        leftArm.joint.rotation.z = 0.8;
        rightArm.joint.rotation.z = -0.8;
        leftArm.joint.rotation.x = -0.45;
        rightArm.joint.rotation.x = -0.45;
        leftLeg.joint.rotation.x = -0.2;
        rightLeg.joint.rotation.x = 0.2;
      } else if (state === "land") {
        landing = Math.max(landing, 1);
      }
      landing = Math.max(0, landing - dt * 5);
      if (landing > 0) {
        root.scale.y = 0.92 - Math.sin(landing * Math.PI) * 0.11;
        root.scale.x = root.scale.z = 0.92 + Math.sin(landing * Math.PI) * 0.05;
      } else root.scale.setScalar(0.92);
    },
  };
}
