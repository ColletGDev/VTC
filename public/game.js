import * as T from "three";
import { scene, V, avatar, colors, lamp, ball, animate } from "./world.js";
import { toggle, stop } from "./tracking.js";
import { voice } from "./voice.js";
const $ = (id) => document.getElementById(id),
  socket = io(),
  renderer = new T.WebGLRenderer({ antialias: true }),
  camera = new T.PerspectiveCamera(65, 1, 0.035, 60);
renderer.domElement.id = "world";
document.body.append(renderer.domElement);
let timeout;
function notify(text) {
  $("toast").textContent = text;
  $("toast").hidden = false;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($("toast").hidden = true), 3500);
}
const audio = voice(socket, notify);
function resize() {
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, [0.75, 1.25, 2][$("quality").selectedIndex]),
  );
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
window.onresize = $("quality").onchange = resize;
resize();
const me = {
  name: "Ramal",
  color: 0,
  x: 0,
  y: 0,
  z: 1.4,
  yaw: 0,
  h: [],
  f: [],
  sit: 0,
  wave: 0,
  talk: 0,
};
let model = avatar(me),
  state,
  active = false,
  solo = false,
  id,
  code = "",
  first = false,
  pitch = 0.12,
  vy = 0,
  invitation,
  inviteTimer,
  joining = false;
const others = new Map(),
  keys = new Set();
$("nick").value = localStorage.getItem("nickname") || "Ramal";
$("code").value = location.hash.slice(1, 9);
colors.forEach((c, i) => {
  let b = document.createElement("button");
  b.style.background = "#" + c.toString(16).padStart(6, "0");
  b.ariaLabel = "Rəng " + (i + 1);
  b.onclick = () => {
    me.color = i;
    model.dispose();
    model = avatar(me);
    model.label.visible = false;
    document.querySelector(".selected")?.classList.remove("selected");
    b.classList.add("selected");
  };
  $("colors").append(b);
  if (!i) b.click();
});
socket.on("connect", () => {
  $("status").textContent = "●  Serverə qoşuldun";
  if (active && !solo) join(code);
});
socket.on("disconnect", () => {
  $("status").textContent = "Serverlə əlaqə kəsildi";
  if (active && !solo) notify("Bağlantı kəsildi, yenidən qoşuluram…");
});
function enter() {
  active = true;
  $("menu").hidden = true;
  $("hud").hidden = false;
  $("room").textContent = solo ? "Məşq" : code + " ⧉";
  if (!solo) history.replaceState(null, "", "#" + code);
  notify(
    solo
      ? "Topa yaxınlaş və “Top” düyməsinə bas"
      : "Dəvət linkini kopyalamaq üçün otaq koduna toxun",
  );
}
function join(room) {
  if (joining || !socket.connected) return notify("Serverə bağlantını gözlə");
  joining = true;
  audio.start();
  me.name = $("nick").value.trim() || "Qonaq";
  localStorage.setItem("nickname", me.name);
  socket
    .timeout(6000)
    .emit(
      "join",
      { code: room, name: me.name, color: me.color },
      (err, res) => {
        joining = false;
        if (err || res.error) {
          if (active) location.reload();
          return notify(res?.error || "Server cavab vermədi");
        }
        ({ state, id, code } = res);
        Object.assign(me, state.players[id]);
        audio.setup(id, res.ice);
        enter();
      },
    );
}
$("create").onclick = () => join("");
$("join").onclick = () =>
  $("code").value.trim()
    ? join($("code").value.trim())
    : notify("Otaq kodunu yaz");
$("solo").onclick = () => {
  if (joining) return;
  solo = true;
  id = "solo";
  state = {
    players: { solo: me },
    ball: { x: 0, y: 0.18, z: 0 },
    lights: true,
  };
  enter();
};
$("exit").onclick = () => {
  stop();
  history.replaceState(null, "", location.pathname);
  location.reload();
};
$("room").onclick = async () => {
  if (!solo)
    try {
      await navigator.clipboard.writeText(location.href);
      notify("Link kopyalandı");
    } catch {
      notify("Kod: " + code);
    }
};
socket.on("state", (s) => {
  if (!active || solo || !s.players[id]) return;
  if (s.players[id].link !== me.link) {
    notify(s.players[id].link ? "Əl-ələ tutdunuz" : "Əllər ayrıldı");
    navigator.vibrate?.(35);
  }
  state = s;
  me.link = s.players[id].link;
});
socket.on("invite", (from) => {
  let p = state?.players[from];
  if (!p) return;
  invitation = from;
  $("who").textContent = p.name + " əlini tutmaq istəyir";
  $("invite").hidden = false;
  clearTimeout(inviteTimer);
  inviteTimer = setTimeout(() => ($("invite").hidden = true), 10000);
});
$("yes").onclick = () => {
  socket.emit("hold", invitation);
  $("invite").hidden = true;
};
$("no").onclick = () => {
  socket.emit("decline", invitation);
  $("invite").hidden = true;
};
function distance(p) {
  return Math.hypot(me.x - p.x, me.z - p.z);
}
$("hand").onclick = () => {
  if (me.link) return socket.emit("hold", "");
  let near = Object.values(state.players)
    .filter((p) => p.id !== id && !p.link)
    .sort((a, b) => distance(a) - distance(b))[0];
  if (!near || distance(near) > 1.7) return notify("Dostuna bir az yaxınlaş");
  socket.emit("hold", near.id);
  notify("Sorğu göndərildi");
};
function grab() {
  let b = state.ball;
  if (b.owner !== id && (b.owner || distance(b) > 1.6))
    return notify("Sərbəst topa yaxınlaş");
  if (!solo) return socket.emit("ball");
  if (!b.owner) b.owner = id;
  else
    Object.assign(b, {
      owner: null,
      vy: 3,
      vx: -4 * Math.sin(me.yaw),
      vz: -4 * Math.cos(me.yaw),
    });
}
$("ball").onclick = grab;
$("light").onclick = () => {
  if (solo) state.lights = !state.lights;
  else socket.emit("light");
};
$("jump").onclick = () => {
  if (!me.y) {
    vy = 4;
    me.sit = 0;
  }
};
$("sit").onclick = () => (me.sit = +!me.sit);
$("wave").onclick = () => {
  me.wave = 1;
  setTimeout(() => (me.wave = 0), 1850);
};
$("view").onclick = () => {
  mirror = false;
  $("mirror").classList.remove("on");
  first = !first;
  $("view").textContent = first ? "FPS" : "TPS";
};
$("cam").onclick = () => toggle(me, notify, grab, draw);
$("mic").onclick = async () => {
  if (solo) return notify("Səsli söhbət üçün otaq yarat");
  $("mic").classList.toggle("on", await audio.toggle());
};
function panel() {
  $("panel").hidden = !$("panel").hidden;
  $("list").replaceChildren();
  for (let p of Object.values(state.players))
    if (p.id !== id) {
      let b = document.createElement("button");
      const refresh = () =>
        (b.textContent =
          p.name + (audio.muted.has(p.id) ? " · Səsi aç" : " · Susdur"));
      b.onclick = () => {
        audio.mute(p.id);
        refresh();
      };
      refresh();
      $("list").append(b);
    }
}
$("settings").onclick = $("people").onclick = $("close").onclick = panel;
window.onkeydown = (e) => {
  if (!active || e.repeat) return;
  keys.add(e.code);
  const action = {
    Space: "jump",
    KeyV: "view",
    KeyH: "cam",
    KeyM: "mic",
    KeyE: "ball",
    KeyF: "hand",
    KeyC: "sit",
    KeyQ: "wave",
    Escape: "settings",
  }[e.code];
  if (action) {
    e.preventDefault();
    $(action).click();
  }
};
window.onkeyup = (e) => keys.delete(e.code);
let mirror = false,
  painting = false,
  previous = null;
$("mirror").onclick = () => {
  mirror = !mirror;
  $("mirror").classList.toggle("on", mirror);
  panel();
};
$("paint").onclick = () => {
  painting = !painting;
  previous = null;
  $("paint").classList.toggle("on", painting);
  panel();
  notify(
    painting
      ? "Kameranı aç və iki barmağını birləşdirərək havada çək"
      : "Top jesti aktivdir",
  );
};
const ink = new T.InstancedMesh(
  new T.CylinderGeometry(0.013, 0.013, 1, 6),
  new T.MeshBasicMaterial(),
  1200,
);
ink.frustumCulled = false;
ink.count = 0;
scene.add(ink);
let cursor = 0;
function stroke(points, color) {
  const a = new V(...points.slice(0, 3)),
    b = new V(...points.slice(3)),
    length = a.distanceTo(b);
  if (length < 0.004 || length > 0.55) return;
  let obj = new T.Object3D();
  obj.position.lerpVectors(a, b, 0.5);
  obj.scale.y = length + 0.013;
  obj.quaternion.setFromUnitVectors(new V(0, 1, 0), b.sub(a).normalize());
  obj.updateMatrix();
  ink.setMatrixAt(cursor, obj.matrix);
  ink.setColorAt(cursor, new T.Color(colors[color]));
  ink.count = Math.min(1200, ink.count + 1);
  cursor = (cursor + 1) % 1200;
  ink.instanceMatrix.needsUpdate = ink.instanceColor.needsUpdate = true;
}
socket.on("draw", stroke);
function draw(point) {
  if (!painting) return false;
  if (point) {
    let pos = model.g.localToWorld(new V(...point)).toArray();
    if (previous) {
      let line = [...previous, ...pos];
      stroke(line, me.color);
      if (!solo) socket.volatile.emit("draw", line);
    }
    previous = pos;
  } else previous = null;
  return true;
}
let autoFirst = false,
  jx = 0,
  jz = 0,
  look = null;
window.onblur = () => {
  keys.clear();
  jx = jz = 0;
  look = null;
};
const pad = $("pad"),
  canvas = renderer.domElement;
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  pad.onpointermove(e);
};
pad.onpointermove = (e) => {
  if (!pad.hasPointerCapture(e.pointerId)) return;
  let r = pad.getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    z = e.clientY - r.top - r.height / 2,
    k = Math.max(38, Math.hypot(x, z));
  jx = x / k;
  jz = z / k;
  pad.firstChild.style.transform =
    "translate(" + jx * 38 + "px," + jz * 38 + "px)";
};
pad.onlostpointercapture = () => {
  jx = jz = 0;
  pad.firstChild.style.transform = "";
};
canvas.onpointerdown = (e) => {
  look = e;
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (look?.pointerId !== e.pointerId) return;
  let k = 0.001 * $("sens").value;
  me.yaw -= (e.clientX - look.clientX) * k;
  me.yaw = Math.atan2(Math.sin(me.yaw), Math.cos(me.yaw));
  pitch = T.MathUtils.clamp(
    pitch + (e.clientY - look.clientY) * k,
    -0.52,
    0.84,
  );
  look = e;
};
canvas.onlostpointercapture = () => (look = null);
function valid(x, z) {
  return (
    Math.max(Math.abs(x), Math.abs(z)) < 4.48 &&
    !(Math.abs(x) > 3.3 && Math.abs(z - 0.3) < 2.04) &&
    !(x > 1.1 && z < -3.45) &&
    Math.hypot(x + 3.65, z + 3.7) > 1.32
  );
}
function move(dt) {
  let x = jx + keys.has("KeyD") - keys.has("KeyA"),
    z = jz + keys.has("KeyS") - keys.has("KeyW"),
    len = Math.hypot(x, z);
  me.walk = len > 0.05;
  if (me.walk) me.sit = 0;
  const speed =
    (keys.has("ShiftLeft") || Math.hypot(jx, jz) > 0.96 ? 3.65 : 2.15) /
    Math.max(1, len);
  let a = me.yaw,
    c = Math.cos(a),
    s = Math.sin(a),
    dx = (x * c + z * s) * speed * dt,
    dz = (z * c - x * s) * speed * dt;
  if (valid(me.x + dx, me.z)) me.x += dx;
  if (valid(me.x, me.z + dz)) me.z += dz;
  vy -= 10 * dt;
  me.y = Math.max(0, me.y + vy * dt);
  if (!me.y) vy = 0;
  me.yaw = a;
  const focus = new V(me.x, me.y + (me.sit ? 1.12 : 1.6), me.z);
  let dir = new V(-s * Math.cos(pitch), -Math.sin(pitch), -c * Math.cos(pitch));
  autoFirst = false;
  camera.fov = innerHeight > innerWidth ? 76 : 62;
  camera.updateProjectionMatrix();
  if (mirror) {
    let pos = focus.clone().addScaledVector(new V(-s, 0, -c), 2.4);
    pos.y = 1.55;
    pos.x = T.MathUtils.clamp(pos.x, -4.7, 4.7);
    pos.z = T.MathUtils.clamp(pos.z, -4.7, 4.7);
    camera.position.copy(pos);
    focus.y = 1.18;
    camera.lookAt(focus);
  } else if (first) {
    camera.position.copy(focus).addScaledVector(dir, 0.07);
    camera.lookAt(camera.position.clone().add(dir));
  } else {
    dir.y -= 0.19;
    let dist = innerWidth < innerHeight ? 3.65 : 3.12;
    for (let d = 0.15; d <= dist; d += 0.1) {
      let test = focus.clone().addScaledVector(dir, -d);
      if (
        Math.abs(test.x) > 4.73 ||
        Math.abs(test.z) > 4.73 ||
        test.y > 4.28 ||
        test.y < 0.2
      ) {
        dist = d - 0.1;
        break;
      }
    }
    if (dist < 1.3) {
      autoFirst = true;
      dir.y += 0.19;
      camera.position.copy(focus).addScaledVector(dir, 0.07);
      camera.lookAt(camera.position.clone().add(dir));
    } else {
      camera.position.copy(focus).addScaledVector(dir, -dist);
      camera.lookAt(focus);
    }
  }
}
let ping = 0;
setInterval(() => {
  if (active && !solo && socket.connected) {
    let start = performance.now();
    socket.timeout(2500).emit("pingGame", (err) => {
      if (!err) ping = Math.round(performance.now() - start);
    });
  }
}, 3000);
$("photo").onclick = () => {
  renderer.render(scene, camera);
  let a = document.createElement("a");
  a.href = renderer.domElement.toDataURL("image/png");
  a.download = "Qar-evi.png";
  a.click();
  panel();
};
let last = 0,
  frames = 0,
  sec = 0;
function frame(ms) {
  let t = ms / 1000,
    dt = Math.min(0.06, t - last);
  last = t;
  animate(t, dt);
  if (!active) {
    model.g.position.set(0.36, 0.02, -0.36);
    model.g.rotation.y = Math.PI + 0.24;
    model.update({ ...me, wave: t % 8 < 1.6 }, t, dt, false);
    model.label.visible = false;
    const narrow = innerWidth < 720;
    camera.fov = narrow ? 58 : 48;
    camera.updateProjectionMatrix();
    camera.position.set(
      0.1 + 0.17 * Math.sin(t * 0.3),
      1.42,
      narrow ? 4.45 : 3.35,
    );
    camera.lookAt(narrow ? 0.36 : -0.91, narrow ? -0.23 : 1.16, -0.4);
  } else {
    move(dt);
    let { players, lights, ball: b } = state;
    if (!solo) audio.update(players, me);
    $("people").textContent = Object.keys(players).length + " / 16";
    $("hand").textContent = me.link ? "Burax" : "Əl tut";
    $("ball").textContent = b.owner === id ? "At" : "Top";
    $("sit").textContent = me.sit ? "Qalx" : "Otur";
    lamp.intensity = lights ? 26 : 0;
    model.g.position.set(me.x, me.y, me.z);
    model.g.rotation.y = me.yaw;
    for (let [key, m] of others)
      if (!players[key] || key === id) {
        m.dispose();
        others.delete(key);
      }
    for (let p of Object.values(players)) {
      if (p.id === id) continue;
      let m = others.get(p.id),
        pos = new V(p.x, p.y, p.z);
      if (!m) {
        m = avatar(p);
        others.set(p.id, m);
        m.g.position.copy(pos);
      }
      p.walk = m.g.position.distanceTo(pos) > 0.045;
      m.g.position.lerp(pos, 1 - Math.exp(-15 * dt));
      m.g.rotation.y +=
        Math.atan2(
          Math.sin(p.yaw - m.g.rotation.y),
          Math.cos(p.yaw - m.g.rotation.y),
        ) *
        (1 - Math.exp(-16 * dt));
    }
    for (let [key, m] of [[id, model], ...others]) {
      let p = key === id ? me : players[key],
        partner = p.link === id ? model : others.get(p.link),
        target;
      if (partner) {
        let mid = m.g.position.clone().lerp(partner.g.position, 0.5);
        mid.y += 1.04;
        target = m.g.worldToLocal(mid);
        if (p.sit) target.y += 0.48;
      }
      m.update(
        p,
        t,
        dt,
        key === id && !mirror && (first || autoFirst),
        target,
        b.owner === key,
      );
      m.label.visible = key !== id;
      m.label.material.color.set(p.talk > 0.13 ? 0x69ffbc : 0xffffff);
    }
    if (solo && !b.owner && b.vy !== undefined) {
      b.vy -= 9.8 * dt;
      b.y += b.vy * dt;
      if (b.y < 0.18) {
        b.y = 0.18;
        b.vy *= -0.6;
        b.vx *= 0.87;
        b.vz *= 0.87;
      }
      for (let k of ["x", "z"]) {
        b[k] += b["v" + k] * dt;
        if (Math.abs(b[k]) > 4.4) {
          b[k] = Math.sign(b[k]) * 4.4;
          b["v" + k] *= -0.7;
        }
      }
    }
    const holder = b.owner === id ? model : others.get(b.owner);
    ball.position.lerp(
      holder
        ? holder.g.localToWorld(
            new V(0, players[b.owner].sit ? 0.52 : 1, -0.49),
          )
        : new V(b.x, b.y, b.z),
      1 - Math.exp(-24 * dt),
    );
    if (++frames && t - sec >= 1) {
      $("fps").textContent =
        Math.round(frames / (t - sec)) +
        " FPS" +
        (solo ? "" : " · " + ping + " ms");
      frames = 0;
      sec = t;
    }
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
setInterval(() => {
  if (active && !solo && socket.connected) socket.volatile.emit("move", me);
}, 50);
requestAnimationFrame(frame);
