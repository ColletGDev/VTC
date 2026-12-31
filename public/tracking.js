const video = document.querySelector("video"),
  canvas = document.querySelector("#preview canvas"),
  ctx = canvas.getContext("2d");
let hands,
  face,
  pose,
  stream,
  seq = 0,
  offset = 0,
  center = 0.5,
  last = 0,
  n = 0,
  pinch = false;
const clamp = (a, b, c) => Math.max(b, Math.min(c, a));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export function stop() {
  seq++;
  stream?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  stream = null;
  document.querySelector("#preview").hidden = true;
  document.querySelector("#cam").classList.remove("on");
}
export async function toggle(me, notify, grab, draw) {
  if (stream) {
    stop();
    me.h = [];
    me.f = [];
    return;
  }
  const token = ++seq,
    full = document.querySelector("#mode").selectedIndex;
  try {
    notify("Kamera icazəsi gözlənilir…");
    if (!navigator.mediaDevices) throw Error("HTTPS tələb olunur");
    let source = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: 640, height: 480 },
      audio: false,
    });
    if (token !== seq) {
      source.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = source;
    video.srcObject = source;
    await video.play();
    document.querySelector("#preview").hidden = false;
    document.querySelector("#cam").classList.add("on");
    notify("İzləmə modeli yüklənir…");
    const { FilesetResolver, HandLandmarker, PoseLandmarker, FaceLandmarker } =
      await import("/vision/vision_bundle.mjs");
    const lib = await FilesetResolver.forVisionTasks("/vision/wasm");
    const opts = (name) => ({
      runningMode: "VIDEO",
      baseOptions: { modelAssetPath: "/" + name + ".task" },
    });
    hands ??= await HandLandmarker.createFromOptions(lib, {
      ...opts("hand_landmarker"),
      numHands: 2,
    });
    if (full) {
      face ??= await FaceLandmarker.createFromOptions(lib, {
        ...opts("face_landmarker"),
        outputFaceBlendshapes: true,
      });
      pose ??= await PoseLandmarker.createFromOptions(
        lib,
        opts("pose_landmarker_lite"),
      );
    }
    if (token !== seq) return;
    notify("Əllərini kameraya göstər");
    document.querySelector("#cal").onclick = () => {
      offset = clamp(center - 0.5, -0.25, 0.25);
      notify("Hündürlük kalibrləndi");
    };
    function run(t) {
      if (token !== seq) return;
      try {
        if (video.readyState >= 2 && t - last > 58) {
          last = t;
          n++;
          let result = hands.detectForVideo(video, t),
            out = Array(24).fill(0),
            closed = false,
            point = null;
          ctx.clearRect(0, 0, 320, 240);
          ctx.strokeStyle = "#a7ffcf";
          ctx.lineWidth = 3;
          result.landmarks.forEach((a, j) => {
            let side = result.handedness[j][0].categoryName === "Left" ? 1 : 0;
            if (out[side * 12]) side = 1 - side;
            for (let path of [
              [0, 1, 2, 3, 4],
              [0, 5, 6, 7, 8],
              [5, 9, 10, 11, 12],
              [9, 13, 14, 15, 16],
              [13, 17, 18, 19, 20],
              [17, 0],
            ]) {
              ctx.beginPath();
              for (let k of path) ctx.lineTo(a[k].x * 320, a[k].y * 240);
              ctx.stroke();
            }
            let palm = Math.max(0.025, dist(a[0], a[9]));
            center = a[9].y;
            const bend = [4, 8, 12, 16, 20].map((k) =>
              clamp(
                (1 -
                  dist(a[k], a[k - 3]) /
                    (dist(a[k], a[k - 1]) +
                      dist(a[k - 1], a[k - 2]) +
                      dist(a[k - 2], a[k - 3]) +
                      0.0001)) *
                  2.4,
                0,
                1.45,
              ),
            );
            let values = [
              1,
              (0.5 - a[9].x) * 1.56,
              clamp(1.35 + (0.5 - center + offset) * 1.75, 0.68, 2),
              clamp(-0.2 - palm * 1.65, -0.73, -0.26),
              Math.atan2(a[9].z - a[0].z, a[0].y - a[9].y),
              Math.atan2(a[5].z - a[17].z, Math.abs(a[5].x - a[17].x)),
              ...bend,
              Math.atan2(a[9].x - a[0].x, a[0].y - a[9].y),
            ];
            values.forEach((x, k) => {
              let i = side * 12 + k;
              out[i] =
                Math.round(
                  (k && me.h[side * 12] ? me.h[i] * 0.36 + x * 0.64 : x) * 1000,
                ) / 1000;
            });
            if (dist(a[4], a[8]) < palm * 0.32) {
              closed = true;
              point = [
                (0.5 - a[8].x) * 1.56,
                1.35 + (0.5 - a[8].y + offset) * 1.75,
                values[3],
              ];
            }
          });
          if (!draw(point) && closed && !pinch) grab();
          pinch = closed;
          me.h = out;
          if (full && n % 3 === 0) {
            let res = face.detectForVideo(video, t),
              a = res.faceLandmarks[0],
              b = res.faceBlendshapes[0]?.categories || [];
            const score = (k) =>
              b.find((x) => x.categoryName === k)?.score || 0;
            me.f = a
              ? [
                  clamp((a[1].x - (a[33].x + a[263].x) / 2) * 6, -1, 1),
                  clamp((a[1].y - a[33].y - 0.08) * 4, -0.5, 0.5),
                  Math.atan2(a[263].y - a[33].y, a[263].x - a[33].x),
                  score("eyeBlinkLeft"),
                  score("jawOpen"),
                  score("mouthSmileLeft"),
                ]
              : [];
          }
          if (full && n % 3 === 1) {
            let a = pose.detectForVideo(video, t).landmarks[0];
            me.f = Array.from({ length: 6 }, (_, i) => me.f[i] || 0);
            if (a)
              for (let k of [13, 14])
                me.f.push(
                  (0.5 - a[k].x) * 1.45,
                  clamp(1.27 + (a[11].y - a[k].y) * 1.55, 0.65, 1.7),
                );
            if (a && a[23].visibility > 0.6)
              me.sit = +(a[23].y - a[11].y < 0.23);
          }
        }
        requestAnimationFrame(run);
      } catch (e) {
        fail(e);
      }
    }
    requestAnimationFrame(run);
  } catch (e) {
    fail(e);
  }
  function fail(e) {
    if (token === seq) {
      stop();
      me.h = [];
      me.f = [];
      notify("Kamera: " + e.message);
      console.error(e);
    }
  }
}
