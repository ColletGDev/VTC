export function voice(socket, notify) {
  let ctx, stream, analyser, ice, me;
  let loaded, worklet, source;
  const relay = document.getElementById("relay");
  relay.onchange = () => {
    if (stream) {
      relay.checked = !relay.checked;
      notify("Əvvəl mikrofonu söndür");
    }
  };
  socket.on("speech", (from, chunk) => {
    if (!ctx || !(chunk instanceof ArrayBuffer) || chunk.byteLength !== 1600)
      return;
    const peer = peers.get(from);
    if (!peer || muted.has(from)) return;
    const pcm = new Int16Array(chunk),
      buf = ctx.createBuffer(1, 800, 16000),
      data = buf.getChannelData(0);
    for (let i = 0; i < 800; i++) data[i] = pcm[i] / 32768;
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.connect(peer.gain);
    let at = Math.max(ctx.currentTime + 0.025, peer.end || 0);
    if (at > ctx.currentTime + 0.35) return;
    node.start(at);
    peer.end = at + 0.05;
  });
  const peers = new Map(),
    muted = new Set();
  function add(id) {
    const pc = new RTCPeerConnection({ iceServers: ice }),
      node = ctx.createStereoPanner(),
      gain = ctx.createGain();
    gain.connect(node).connect(ctx.destination);
    const peer = {
      pc,
      node,
      gain,
      queue: [],
      sender:
        me < id
          ? pc.addTransceiver("audio", { direction: "sendrecv" }).sender
          : null,
    };
    peers.set(id, peer);
    if (stream && !relay.checked && peer.sender)
      peer.sender.replaceTrack(stream.getAudioTracks()[0]);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" && !relay.checked)
        notify("Səs qoşulmadı. Ayarlarda serverlə səsi seçə bilərsən.");
    };
    pc.ontrack = (e) => {
      let media = new MediaStream([e.track]);
      peer.audio = new Audio();
      peer.audio.muted = true;
      peer.audio.srcObject = media;
      peer.audio.play().catch(() => {});
      peer.source = ctx.createMediaStreamSource(media);
      peer.source.connect(gain);
    };
    pc.onicecandidate = (e) => {
      if (e.candidate) send(id, { candidate: e.candidate });
    };
    return peer;
  }
  function send(to, msg) {
    socket.emit("rtc", { to, msg });
  }
  socket.on("rtc", async ({ from, msg }) => {
    if (!ctx || !msg) return;
    try {
      let peer = peers.get(from) || add(from),
        pc = peer.pc;
      if (msg.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(msg.candidate);
        else peer.queue.push(msg.candidate);
      }
      if (msg.type) {
        await pc.setRemoteDescription(msg);
        for (let c of peer.queue) await pc.addIceCandidate(c);
        peer.queue = [];
        if (msg.type === "offer") {
          const tx = pc
            .getTransceivers()
            .find((x) => x.receiver.track.kind === "audio");
          tx.direction = "sendrecv";
          peer.sender = tx.sender;
          if (stream && !relay.checked)
            await peer.sender.replaceTrack(stream.getAudioTracks()[0]);
          await pc.setLocalDescription(await pc.createAnswer());
          send(from, pc.localDescription);
        }
      }
    } catch (e) {
      console.warn(e);
    }
  });
  function remove(id) {
    let p = peers.get(id);
    p.pc.close();
    p.node.disconnect();
    p.source?.disconnect();
    if (p.audio) p.audio.srcObject = null;
    peers.delete(id);
  }
  return {
    start() {
      ctx ??= new AudioContext();
      ctx.resume();
    },
    setup(id, servers) {
      me = id;
      ice = servers;
      for (let key of peers.keys()) remove(key);
    },
    mute(id) {
      if (muted.has(id)) muted.delete(id);
      else muted.add(id);
      return muted.has(id);
    },
    muted,
    async toggle() {
      try {
        ctx.resume();
        if (stream) {
          worklet?.disconnect();
          worklet = null;
          source?.disconnect();
          stream.getTracks().forEach((t) => t.stop());
          stream = null;
          analyser = null;
        } else {
          if (relay.checked) {
            loaded ??= ctx.audioWorklet.addModule("/pcm.js");
            await loaded;
          }
          stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
            video: false,
          });
          analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source = ctx.createMediaStreamSource(stream);
          source.connect(analyser);
          if (relay.checked) {
            worklet = new AudioWorkletNode(ctx, "speech-packet");
            worklet.port.onmessage = (e) => {
              if (stream && relay.checked && socket.connected)
                socket.volatile.emit("speech", e.data);
            };
            source.connect(worklet);
            worklet.connect(ctx.destination);
          }
        }
        for (let peer of peers.values())
          await peer.sender?.replaceTrack(
            relay.checked ? null : stream?.getAudioTracks()[0] || null,
          );
      } catch (e) {
        notify("Mikrofon: " + e.message);
      }
      return !!stream;
    },
    update(players, p) {
      if (!me) return;
      p.talk = 0;
      if (analyser) {
        let a = new Uint8Array(128);
        analyser.getByteFrequencyData(a);
        p.talk = Math.min(1, a.reduce((x, y) => x + y, 0) / 5500);
      }
      for (let id in players) {
        if (id === me) continue;
        if (!peers.has(id) && me < id) {
          let { pc } = add(id);
          pc.createOffer()
            .then((o) => pc.setLocalDescription(o))
            .then(() => send(id, pc.localDescription))
            .catch(console.warn);
        }
        let peer = peers.get(id);
        if (!peer) continue;
        let dx = players[id].x - p.x,
          dz = players[id].z - p.z,
          d = Math.hypot(dx, dz);
        peer.gain.gain.value = muted.has(id)
          ? 0
          : Math.min(1, 2 / Math.max(0.1, d));
        peer.node.pan.value =
          (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / Math.max(1, d);
      }
      for (let id of peers.keys()) if (!players[id]) remove(id);
    },
  };
}
