import * as T from "three";
import { RoundedBoxGeometry } from "/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "/addons/utils/BufferGeometryUtils.js";
export const scene = new T.Scene(),
  V = T.Vector3;
const mats = {},
  geos = {};
export function group(parent, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
function mesh(g, geo, c, x, y, z, lit = true) {
  let key = c + ":" + lit,
    m = (mats[key] ??= lit
      ? new T.MeshStandardMaterial({ color: c })
      : new T.MeshBasicMaterial({ color: c }));
  let o = new T.Mesh(geo, m);
  o.position.set(x, y, z);
  g.add(o);
  return o;
}
const unit = new T.SphereGeometry(1, 16, 12);
function orb(g, c, x, y, z, a, b = a, d = a, lit = true) {
  let o = mesh(g, unit, c, x, y, z, lit);
  o.scale.set(a, b, d);
  return o;
}
function box(g, c, x, y, z, a, b, d, r = 0, l = true) {
  let key = [a, b, d, r].join();
  return mesh(
    g,
    (geos[key] ??= r
      ? new RoundedBoxGeometry(a, b, d, 2, r)
      : new T.BoxGeometry(a, b, d)),
    c,
    x,
    y,
    z,
    l,
  );
}
const room = group(scene),
  wood = 0x693c32,
  dark = 0x292338,
  cream = 0xffe4bf;
scene.background = new T.Color(0x182856);
scene.add(new T.HemisphereLight(0xffe8f3, 0xb37a65, 1.3));
export const lamp = new T.PointLight(0xffc688, 26, 12);
lamp.position.set(0, 3.7, 1);
scene.add(lamp);
const fire = new T.PointLight(0xff752a, 15, 6);
fire.position.set(2.8, 0.7, -3.7);
scene.add(fire);
let moon = new T.DirectionalLight(0xa5ceff, 1.4);
moon.position.set(-3, 6, -6);
scene.add(moon);
for (let i = 0; i < 25; i++)
  box(
    room,
    [0x985f46, 0x905843, 0x895842][i % 3],
    i * 0.4 - 4.8,
    -0.08,
    0,
    0.396,
    0.16,
    10,
  );
box(room, wood, 0, 4.65, 0, 10, 0.2, 10);
for (let d of [-1, 1]) {
  box(room, wood, d * 5, 2.25, 0, 0.15, 4.6, 10);
  for (let i = -4; i <= 4; i += 2) {
    box(room, dark, d * 4.89, 2.3, i, 0.19, 4.6, 0.15);
    box(room, dark, 0, 4.5, i, 10, 0.25, 0.18);
  }
}
box(room, wood, 0, 2.25, 5, 10, 4.6, 0.15);
box(room, wood, 3, 2.25, -5, 4, 4.6, 0.15);
for (let i = -5; i <= 1; i += 1.5) box(room, dark, i, 2.25, -5, 0.1, 4.6, 0.15);
for (let y of [0.24, 3.55]) box(room, dark, -2, y, -5, 6, 0.12, 0.16);
orb(room, 0xfff7d5, -4, 5, -13, 0.78, 0.78, 0.78, false);
for (let i = 0; i < 38; i++) {
  let x = Math.random() * 30 - 18,
    z = -8 - Math.random() * 8,
    h = 1 + Math.random() * 3.5;
  box(room, 0x233763, x, h / 2 - 1, z, 1, h, 1);
  for (let j = 0; j < 6; j++)
    box(
      room,
      j % 3 ? 0xffc387 : 0x9dbaff,
      x + ((j % 2) - 0.5) * 0.48,
      h - 1.25 - Math.floor(j / 2) * 0.38,
      z + 0.51,
      0.15,
      0.19,
      0.02,
      0,
      false,
    );
}
let snowGeo = new T.BufferGeometry(),
  arr = new Float32Array(3000);
for (let i = 0; i < arr.length; i += 3) {
  arr[i] = Math.random() * 18 - 11;
  arr[i + 1] = Math.random() * 10;
  arr[i + 2] = -5.3 - Math.random() * 8;
}
snowGeo.setAttribute("position", new T.BufferAttribute(arr, 3));
const snow = new T.Points(
  snowGeo,
  new T.PointsMaterial({ size: 0.045, color: 0xd1eaff }),
);
scene.add(snow);
for (let i = 0; i < 40; i++)
  orb(
    room,
    i % 4 ? 0xffdb91 : 0xff8765,
    -4.85 + i * 0.25,
    4 - 0.52 * Math.abs(Math.sin((i * Math.PI) / 13)),
    -4.55,
    0.048,
    0.048,
    0.048,
    false,
  );
// Hearth and mantel
box(room, 0x483845, 2.8, 2.3, -4.8, 2.35, 4.6, 0.5);
box(room, 0x191426, 2.8, 0.7, -4.46, 1.86, 1.4, 0.3);
for (let x of [1.65, 3.95])
  for (let i = 0; i < 5; i++)
    box(room, 0x987467, x, 0.15 + i * 0.3, -4.5, 0.44, 0.29, 0.78, 0.03);
box(room, wood, 2.8, 1.56, -4.48, 3, 0.19, 1, 0.05);
box(room, 0x553944, 2.8, 0.1, -4.3, 3, 0.2, 1.25, 0.04);
const flames = [];
for (let i = 0; i < 12; i++)
  flames.push(
    orb(
      scene,
      i % 2 ? 0xffad2d : 0xff6222,
      2 + 0.14 * i,
      0.42,
      -4.14 + Math.random() * 0.22,
      0.16,
      0.35,
      0.15,
      false,
    ),
  );
for (let i = 0; i < 15; i++) {
  let a = i * 0.419;
  orb(
    room,
    i % 4 ? 0x206451 : 0xb62d40,
    2.8 + 0.52 * Math.sin(a),
    2.77 + 0.52 * Math.cos(a),
    -4.43,
    0.18,
  );
}
// Spruce
for (let i = 0; i < 4; i++)
  mesh(
    room,
    new T.ConeGeometry(1.05 - i * 0.18, 1.6, 16),
    i % 2 ? 0x207264 : 0x12544b,
    -3.65,
    1 + i * 0.6,
    -3.7,
  );
for (let i = 0; i < 70; i++) {
  let t = i * 0.34,
    r = 1 - i * 0.011;
  orb(
    room,
    i % 3 ? 0xffd584 : 0xff635d,
    -3.65 + Math.sin(t) * r,
    0.34 + i * 0.041,
    -3.7 + Math.cos(t) * r,
    0.055,
    0.055,
    0.055,
    false,
  );
}
orb(room, 0xffd572, -3.65, 3.55, -3.7, 0.16, 0.2, 0.16, false);
for (let i = 0; i < 4; i++) {
  let x = -4.25 + i * 0.45;
  box(room, i % 2 ? 0xd04053 : 0x377e92, x, 0.21, -2.7, 0.43, 0.42, 0.5, 0.04);
  box(room, cream, x, 0.22, -2.7, 0.08, 0.44, 0.52);
}
// Sofa, rugs and gallery
for (let side of [-1, 1]) {
  let sofa = group(room, side * 4.15, 0, 0.3);
  sofa.rotation.y = (-side * Math.PI) / 2;
  box(sofa, 0x295960, 0, 0.66, -0.44, 3.6, 1.2, 0.36, 0.15);
  box(sofa, 0x317477, 0, 0.26, 0, 3.6, 0.52, 1.24, 0.14);
  for (let i = -1; i <= 1; i++)
    box(sofa, 0x509291, i, 0.55, 0.1, 0.99, 0.22, 0.97, 0.09);
  for (let s of [-1, 1]) {
    box(sofa, 0x397575, s * 1.66, 0.56, 0, 0.36, 0.84, 1.3, 0.14);
    box(
      sofa,
      s > 0 ? cream : 0xf09249,
      s * 1.14,
      0.99,
      0.04,
      0.64,
      0.62,
      0.26,
      0.1,
    ).rotation.z = s * 0.22;
  }
  for (let j = -1; j <= 1; j++) {
    box(room, dark, j * 2, 2.3, 4.84, 1.6, 2, 0.1);
    box(
      room,
      [0xed805e, 0x488f98, 0xf1b972][j + 1],
      j * 2,
      2.3,
      4.77,
      1.46,
      1.86,
      0.1,
    );
    orb(room, cream, j * 2, 2.5, 4.69, 0.43, 0.43, 0.03);
  }
}
for (let i = 0; i < 5; i++)
  orb(
    room,
    [0x842f44, 0xe6a765, 0x9e3843, 0xe6a765, 0x9f3e49][i],
    0,
    0.006 * i,
    0,
    3.2 - i * 0.11,
    0.013,
    2.6 - i * 0.11,
  );
for (let i = 0; i < 24; i++) {
  let a = (i * Math.PI) / 12;
  box(
    room,
    cream,
    2.54 * Math.sin(a),
    0.041,
    1.95 * Math.cos(a),
    0.14,
    0.01,
    0.14,
  ).rotation.y = a + 0.78;
}
room.updateMatrixWorld();
const batches = new Map();
room.traverse((o) => {
  if (o.isMesh) {
    if (!batches.has(o.material)) batches.set(o.material, []);
    batches
      .get(o.material)
      .push(
        (o.geometry.index
          ? o.geometry.toNonIndexed()
          : o.geometry.clone()
        ).applyMatrix4(o.matrixWorld),
      );
  }
});
room.clear();
for (let [m, gs] of batches) room.add(new T.Mesh(mergeGeometries(gs), m));
export const ball = orb(scene, 0xf4a32e, 0, 0.2, 0, 0.18);
for (let i = 0; i < 3; i++) {
  let ring = mesh(ball, new T.TorusGeometry(1, 0.034, 5, 24), dark, 0, 0, 0);
  ring.rotation.set(i === 1 ? 1.57 : 0, i === 2 ? 1.57 : 0, 0);
}
export function animate(t, dt) {
  flames.forEach(
    (f, i) =>
      (f.scale.y =
        0.29 + 0.16 * Math.sin(9 * t + i) + 0.11 * Math.sin(17 * t - i)),
  );
  fire.intensity = 15 + Math.sin(t * 12) * 2;
  for (let i = 1; i < arr.length; i += 3)
    if ((arr[i] -= dt * 0.6) < -1) arr[i] = 9;
  snowGeo.attributes.position.needsUpdate = true;
}
export const colors = [
  0x50d3ba, 0xff784e, 0xb19cff, 0xffcf60, 0x65acfe, 0xf277a9,
];
function rod(o, a, b, w) {
  o.position.lerpVectors(a, b, 0.5);
  o.scale.set(w, a.distanceTo(b) * 0.55, w);
  o.quaternion.setFromUnitVectors(new V(0, 1, 0), b.clone().sub(a).normalize());
}
export function avatar(p) {
  let g = group(scene),
    body = group(g),
    skin = 0xffbd91,
    c = colors[p.color];
  const shadow = orb(g, 0x492739, 0, 0.054, 0, 0.39, 0.009, 0.26);
  box(body, c, 0, 1, 0, 0.58, 0.7, 0.42, 0.17);
  orb(body, c, 0, 1.28, 0.11, 0.35, 0.17, 0.27);
  for (let x of [-0.07, 0.07])
    box(body, cream, x, 1.16, -0.212, 0.022, 0.21, 0.021);
  const head = group(body, 0, 1.59, 0);
  box(head, skin, 0, 0, 0, 0.59, 0.57, 0.55, 0.2);
  orb(head, 0x402230, 0, 0.08, 0.11, 0.335, 0.32, 0.25);
  orb(head, c, 0, 0.25, 0, 0.35, 0.29, 0.34);
  box(head, c, 0, 0.16, 0, 0.73, 0.16, 0.7, 0.075);
  orb(head, cream, 0, 0.55, 0, 0.104);
  const mouth = orb(head, 0x752f38, 0, -0.122, -0.274, 0.053, 0.017, 0.011);
  const eyes = [],
    limbs = [];
  for (let s of [-1, 1]) {
    eyes.push(
      orb(head, 0x2b1825, 0.127 * s, -0.018, -0.275, 0.031, 0.052, 0.016),
    );
    orb(head, 0xff897b, 0.19 * s, -0.09, -0.249, 0.05, 0.025, 0.017);
    orb(head, skin, 0.29 * s, -0.034, 0, 0.062, 0.08, 0.055);
    let leg = group(body, 0.148 * s, 0.74, 0);
    box(leg, 0x303452, 0, -0.315, 0, 0.26, 0.63, 0.33, 0.1);
    box(leg, cream, 0, -0.58, -0.055, 0.27, 0.21, 0.45, 0.085);
    let arm = orb(body, c, 0, 0, 0, 1),
      fore = orb(body, c, 0, 0, 0, 1),
      hand = group(body);
    box(hand, skin, 0, 0, 0, 0.172, 0.19, 0.078, 0.035);
    let fingers = [];
    for (let i = 0; i < 5; i++) {
      let base = group(
        hand,
        i ? (0.5 * i - 1.25) * 0.082 * s : -0.09 * s,
        i ? 0.078 : 0,
        0,
      );
      if (!i) base.rotation.z = 0.86 * s;
      let tip = group(base, 0, 0.065, 0);
      for (let part of [base, tip])
        orb(part, skin, 0, 0.032, 0, 0.022, 0.043, 0.023);
      fingers.push([base, tip]);
    }
    limbs.push({ s, arm, fore, leg, hand, fingers });
  }
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 96;
  let ctx = cv.getContext("2d");
  ctx.fillStyle = "#11162ad9";
  ctx.beginPath();
  ctx.roundRect(0, 0, 512, 96, 48);
  ctx.fill();
  ctx.font = "bold 48px sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "white";
  ctx.fillText(p.name, 256, 65, 460);
  const label = new T.Sprite(
    new T.SpriteMaterial({ map: new T.CanvasTexture(cv), depthWrite: false }),
  );
  label.scale.set(1.3, 0.245, 1);
  label.position.y = 2.39;
  body.add(label);
  return {
    g,
    head,
    label,
    dispose() {
      scene.remove(g);
      label.material.map.dispose();
      label.material.dispose();
    },
    update(p, t, dt, first, target, owner) {
      const f = p.f || [],
        u = 1 - Math.exp(-16 * dt);
      body.position.y = T.MathUtils.lerp(body.position.y, p.sit ? -0.48 : 0, u);
      head.visible = label.visible = !first;
      head.rotation.set(f[1] || 0, f[0] || 0, f[2] || 0);
      eyes.forEach(
        (e) => (e.scale.y = f[3] > 0.45 || t % 4 < 0.13 ? 0.006 : 0.052),
      );
      mouth.scale.y = 0.015 + 0.047 * Math.max(p.talk || 0, f[4] || 0);
      mouth.scale.x = 0.05 + 0.05 * (f[5] || 0);
      shadow.position.y = 0.054 - p.y;
      for (let [
        index,
        { s, arm, fore, leg, hand, fingers },
      ] of limbs.entries()) {
        let h = p.h.slice(index * 12, index * 12 + 12),
          stride = p.walk ? Math.sin(t * 10) * s * 0.54 : 0;
        leg.rotation.x = p.sit ? 1.5 : stride;
        let wrist = new V(0.42 * s, 0.86, -0.08 - stride * 0.6),
          rot = Math.PI;
        if (first) {
          wrist.set(0.27 * s, 1.36, -0.47);
          rot = -1.08;
        }
        if (h[0]) {
          wrist.set(h[1], h[2], h[3]);
          rot = h[4];
        }
        if (p.wave && s === 1) {
          wrist.set(0.58 + 0.14 * Math.sin(t * 12), 1.74, -0.22);
          rot = 0;
        }
        if (owner) {
          wrist.set(0.19 * s, 1, -0.49);
          rot = -1.4;
        }
        if (target && s === (target.x >= 0 ? 1 : -1)) {
          wrist.copy(target);
          rot = 1.57;
        }
        hand.position.lerp(wrist, u);
        hand.rotation.x = rot;
        hand.rotation.y = h[5] || 0;
        hand.rotation.z = h[11] || 0;
        fingers.forEach(([a, b], i) => {
          a.rotation.x = b.rotation.x = owner ? 0.8 : h[6 + i] || 0;
        });
        let shoulder = new V(0.28 * s, 1.25, 0),
          elbow = shoulder.clone().lerp(hand.position, 0.5);
        elbow.y -= 0.13;
        elbow.x += s * 0.1;
        if (f.length >= 10 && !target && !owner && !p.wave)
          elbow.set(f[6 + index * 2], f[7 + index * 2], -0.14);
        rod(arm, shoulder, elbow, 0.115);
        rod(fore, elbow, hand.position, 0.097);
      }
    },
  };
}
