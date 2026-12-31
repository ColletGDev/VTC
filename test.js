const { io } = require("socket.io-client"),
  assert = require("node:assert/strict"),
  { once } = require("node:events");
const { spawn } = require("node:child_process");
const port = 3339,
  server = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: port },
    stdio: "inherit",
  });
const clients = [],
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
function connect() {
  const s = io("http://127.0.0.1:" + port, {
    forceNew: true,
    reconnectionDelay: 100,
  });
  clients.push(s);
  return s;
}
async function run() {
  let a = connect(),
    b = connect(),
    c = connect();
  await Promise.all(clients.map((s) => once(s, "connect")));
  const join = (s, code) => s.emitWithAck("join", { code, name: "Test" });
  let { code } = await join(a, "");
  assert((await join(c, "wrong")).error);
  await join(b, code);
  let other = await join(c, "");
  assert.notEqual(other.code, code);
  let invite = once(b, "invite");
  a.emit("hold", b.id);
  assert.equal((await invite)[0], a.id);
  const snapshot = async () => (await once(a, "state"))[0];
  assert.equal((await snapshot()).players[a.id].link, null);
  b.emit("hold", a.id);
  await wait(110);
  assert.equal((await snapshot()).players[a.id].link, b.id);
  a.emit("move", { x: 0, z: 0, h: [1, 0.2] });
  a.emit("ball");
  await wait(100);
  const r = await snapshot();
  assert.equal(r.ball.owner, a.id);
  assert.equal(r.players[b.id].link, null);
  assert.equal(r.players[a.id].h[1], 0.2);
  a.emit("ball");
  await wait(100);
  assert.equal((await snapshot()).ball.owner, null);
  let rtc = once(b, "rtc");
  a.emit("rtc", { to: b.id, msg: { type: "offer" } });
  assert.equal((await rtc)[0].from, a.id);
  b.disconnect();
  await wait(100);
  assert.equal(Object.keys((await snapshot()).players).length, 1);
  console.log(
    "OK: rooms, invitation, release, hand data, ball, signaling, departure",
  );
}
let timer = setTimeout(() => {
  server.kill();
  process.exit(1);
}, 12000);
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    clearTimeout(timer);
    clients.forEach((s) => s.disconnect());
    server.kill();
  });
