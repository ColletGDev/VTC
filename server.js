const express = require("express"),
  app = express(),
  http = require("http").createServer(app);
const io = new (require("socket.io").Server)(http, {
  maxHttpBufferSize: 32000,
});
const rooms = new Map(),
  { randomBytes } = require("crypto");
app.use(express.static("public"));
app.use("/three", express.static("node_modules/three/build"));
app.use("/addons", express.static("node_modules/three/examples/jsm"));
app.use("/vision", express.static("node_modules/@mediapipe/tasks-vision"));
app.get("/health", (_, r) => r.send("ok"));
const limit = (n, a = -4.5, b = 4.5) =>
  Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : 0;
function release(r, p) {
  const q = r.players[p.link];
  if (q) q.link = null;
  p.link = null;
  p.ask = null;
}
io.on("connection", (s) => {
  let r,
    p,
    code,
    count = 0,
    last = 0;
  const id = s.id;
  s.use((packet, next) => {
    if (Date.now() - last > 1000) {
      last = Date.now();
      count = 0;
    }
    if (++count < 90) next();
  });
  s.on("join", (data, ack) => {
    if (p || !data || typeof ack !== "function") return;
    code = String(data.code || "").toUpperCase();
    if (!code) {
      do {
        code = randomBytes(4).toString("hex").toUpperCase();
      } while (rooms.has(code));
      rooms.set(code, {
        players: Object.create(null),
        ball: { x: 0, z: 0, y: 0.18, vx: 0, vy: 0, vz: 0, owner: null },
        lights: true,
      });
    }
    r = rooms.get(code);
    if (!r || Object.keys(r.players).length >= 16)
      return ack({ error: "Otaq tapılmadı və ya doludur" });
    let i = Object.keys(r.players).length;
    p = r.players[id] = {
      id,
      name: String(data.name || "Qonaq").slice(0, 16),
      color: limit(data.color, 0, 5) | 0,
      x: ((i % 4) - 1.5) * 0.8,
      z: 2 - Math.floor(i / 4) * 0.85,
      y: 0,
      yaw: 0,
      h: [],
      f: [],
      link: null,
    };
    s.join(code);
    const ice = [{ urls: "stun:stun.l.google.com:19302" }];
    if (process.env.TURN_URL)
      ice.push({
        urls: process.env.TURN_URL,
        username: process.env.TURN_USER,
        credential: process.env.TURN_PASS,
      });
    ack({ code, id, ice, state: r });
  });
  s.on("move", (d) => {
    if (!p || !d) return;
    for (let k of ["x", "z", "y", "yaw", "wave", "talk", "sit"])
      p[k] = limit(d[k]);
    for (let k of ["h", "f"])
      p[k] = Array.isArray(d[k])
        ? d[k].slice(0, k === "h" ? 24 : 10).map((n) => limit(n))
        : [];
  });
  s.on("rtc", (d) => {
    if (p && r.players[d?.to])
      io.to(d.to).emit("rtc", { from: id, msg: d.msg });
  });
  s.on("draw", (points) => {
    if (
      !p ||
      !Array.isArray(points) ||
      points.length !== 6 ||
      !points.every(Number.isFinite)
    )
      return;
    for (let i of [0, 3])
      if (
        Math.hypot(points[i] - p.x, points[i + 2] - p.z) > 2 ||
        points[i + 1] > 4 ||
        points[i + 1] < 0
      )
        return;
    s.to(code).volatile.emit("draw", points, p.color);
  });
  s.on("speech", (chunk) => {
    if (p && Buffer.isBuffer(chunk) && chunk.length === 1600)
      s.to(code).volatile.emit("speech", id, chunk);
  });
  s.on("pingGame", (ack) => {
    if (typeof ack === "function") ack();
  });
  s.on("light", () => {
    if (p) r.lights = !r.lights;
  });
  s.on("decline", (who) => {
    if (p && typeof who === "string" && r.players[who]?.ask === id)
      r.players[who].ask = null;
  });
  s.on("hold", (target) => {
    if (!p || typeof target !== "string") return;
    if (!target) return release(r, p);
    let q = r.players[target];
    if (
      !q ||
      q === p ||
      p.link ||
      q.link ||
      Math.hypot(p.x - q.x, p.z - q.z) > 1.7
    )
      return;
    if (q.ask === id && q.until > Date.now()) {
      p.link = q.id;
      q.link = id;
      p.ask = q.ask = null;
    } else {
      p.ask = target;
      p.until = Date.now() + 10000;
      io.to(target).emit("invite", id);
    }
  });
  s.on("ball", () => {
    if (!p) return;
    const b = r.ball;
    if (b.owner === id)
      Object.assign(b, {
        owner: null,
        vy: 3,
        vx: -4 * Math.sin(p.yaw),
        vz: -4 * Math.cos(p.yaw),
      });
    else if (!b.owner && Math.hypot(b.x - p.x, b.z - p.z) < 1.6) b.owner = id;
  });
  s.on("disconnect", () => {
    if (!p) return;
    release(r, p);
    delete r.players[id];
    if (!Object.keys(r.players).length) rooms.delete(code);
  });
});
setInterval(() => {
  for (const [code, r] of rooms) {
    for (const p of Object.values(r.players)) {
      const q = r.players[p.link];
      if (q && Math.hypot(p.x - q.x, p.z - q.z) > 1.85) release(r, p);
    }
    const b = r.ball,
      p = r.players[b.owner];
    if (p)
      Object.assign(b, {
        x: p.x - 0.5 * Math.sin(p.yaw),
        z: p.z - 0.5 * Math.cos(p.yaw),
        y: 1 + p.y,
        vy: 0,
        vx: 0,
        vz: 0,
      });
    else {
      b.owner = null;
      b.vy -= 0.49;
      b.y += b.vy * 0.05;
      if (b.y < 0.18) {
        b.y = 0.18;
        b.vy *= -0.64;
        b.vx *= 0.91;
        b.vz *= 0.91;
      }
      for (const k of ["x", "z"]) {
        b[k] += b["v" + k] * 0.05;
        if (Math.abs(b[k]) > 4.45) {
          b[k] = limit(b[k], -4.45, 4.45);
          b["v" + k] *= -0.75;
        }
      }
    }
    io.to(code).volatile.emit("state", r);
  }
}, 50);
http.listen(process.env.PORT || 3000, "0.0.0.0");
