(function () {
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    Object.assign(n, props);
    kids.forEach((k) => n.append(k));
    return n;
  };
  const clientId = Math.random().toString(36).slice(2) + Date.now().toString(36);

  /* ---------- 1. Cipher tool ---------- */
  const opts = () => ({ pad: $("pad").checked });
  const showError = (msg) => ($("error").textContent = msg || "");

  function renderGrid(text, key) {
    const wrap = $("gridWrap");
    wrap.textContent = "";
    try {
      const g = Cipher.grid(text, key, opts());
      const table = el("table", { className: "grid" });
      table.append(el("caption", { textContent: "Plaintext written row by row (\u2423 = space). Columns are read in the numbered order." }));
      const head = el("tr");
      g.key.forEach((ch) => head.append(el("th", { textContent: ch })));
      const ranks = el("tr");
      g.rank.forEach((r) => ranks.append(el("th", { className: "rank", textContent: r })));
      table.append(head, ranks);
      g.rows.forEach((row) => {
        const tr = el("tr");
        for (let i = 0; i < g.key.length; i++) tr.append(el("td", { textContent: row[i] === " " ? "\u2423" : row[i] || "" }));
        table.append(tr);
      });
      wrap.append(table);
    } catch (e) {
      /* grid is optional; errors are shown by the main action */
    }
  }

  $("enc").onclick = () => {
    showError();
    try {
      const out = Cipher.encrypt($("text").value, $("key").value.trim(), opts());
      $("result").value = out;
      renderGrid($("text").value, $("key").value.trim());
    } catch (e) {
      showError(e.message);
    }
  };

  $("dec").onclick = () => {
    showError();
    try {
      const out = Cipher.decrypt($("text").value, $("key").value.trim());
      $("result").value = out;
      renderGrid(out, $("key").value.trim());
    } catch (e) {
      showError(e.message);
    }
  };

  $("swap").onclick = () => {
    $("text").value = $("result").value;
    $("result").value = "";
  };

  $("randKey").onclick = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    $("key").value = [...bytes].map((b) => String.fromCharCode(65 + (b % 26))).join("");
  };

  /* ---------- 2. Sender <-> Receiver ---------- */
  const state = { room: null, name: "", since: 0, timer: null, keyPair: null, peerId: null };

  const log = (node, cls = "") => {
    const li = el("li", { className: cls });
    li.append(node);
    $("log").append(li);
    $("log").scrollTop = $("log").scrollHeight;
    return li;
  };
  const sys = (text) => log(document.createTextNode(text), "sys");

  async function api(path, body) {
    const res = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  }

  const send = (type, payload) => api("/api/send", { room: state.room, clientId, type, payload });

  function setConnected(on) {
    ["dh", "sendKey", "send"].forEach((id) => ($(id).disabled = !on));
  }

  $("join").onclick = async () => {
    const room = $("room").value.trim();
    const name = $("name").value.trim() || "Guest";
    try {
      await api("/api/join", { room, name, clientId });
    } catch (e) {
      $("status").className = "status";
      $("status").textContent = e.message;
      return;
    }
    clearInterval(state.timer);
    $("log").textContent = "";
    Object.assign(state, { room, name, since: 0, keyPair: null, peerId: null });
    setConnected(true);
    $("status").className = "status ok";
    $("status").textContent = `Connected to room "${room}".`;
    sys("Joined the room. Waiting for the other person...");
    poll();
    state.timer = setInterval(poll, 1500);
  };

  async function poll() {
    if (!state.room) return;
    try {
      const data = await api(`/api/poll?room=${encodeURIComponent(state.room)}&since=${state.since}`);
      $("status").textContent = `Connected to room "${state.room}" · In room: ${data.members.join(", ")}`;
      for (const m of data.messages) {
        state.since = Math.max(state.since, m.id);
        if (m.from !== clientId) await handleIncoming(m);
        else if (m.type === "cipher") continue; // own messages are logged when sent
      }
    } catch (e) {
      $("status").className = "status";
      $("status").textContent = "Connection problem: " + e.message;
    }
  }

  async function handleIncoming(m) {
    if (m.type === "pubkey") return onPeerPublicKey(m);
    if (m.type === "key") {
      const li = log(el("span", {}, el("span", { className: "tag", textContent: `${m.name} sent a key:` }), el("code", { textContent: m.payload })));
      li.append(el("button", { type: "button", textContent: "Use this key", onclick: () => ($("key").value = m.payload) }));
      return;
    }
    if (m.type === "cipher") {
      const li = log(el("span", {}, el("span", { className: "tag", textContent: `${m.name}:` }), el("code", { textContent: m.payload })));
      const out = el("div");
      const tryDecrypt = () => {
        try {
          out.textContent = "Decrypted: " + Cipher.decrypt(m.payload, $("key").value.trim());
        } catch (e) {
          out.textContent = "Cannot decrypt: " + e.message;
        }
      };
      li.append(el("button", { type: "button", textContent: "Decrypt with my key", onclick: tryDecrypt }), out);
      if ($("key").value.trim()) tryDecrypt();
    }
  }

  /* --- Diffie-Hellman key exchange (Web Crypto, ECDH P-256) --- */
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function ensureKeyPair() {
    if (!window.crypto || !crypto.subtle) throw new Error("Secure key exchange needs HTTPS or localhost. Use 'Send my key' instead.");
    if (state.keyPair) return false;
    state.keyPair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    const raw = await crypto.subtle.exportKey("raw", state.keyPair.publicKey);
    await send("pubkey", b64(raw));
    return true;
  }

  async function onPeerPublicKey(m) {
    try {
      const created = await ensureKeyPair(); // respond automatically if we haven't sent ours
      const peerKey = await crypto.subtle.importKey("raw", unb64(m.payload), { name: "ECDH", namedCurve: "P-256" }, false, []);
      const bits = await crypto.subtle.deriveBits({ name: "ECDH", public: peerKey }, state.keyPair.privateKey, 256);
      const key = [...new Uint8Array(bits).slice(0, 8)].map((b) => String.fromCharCode(65 + (b % 26))).join("");
      $("key").value = key;
      sys(`Shared key agreed with ${m.name}: ${key}${created ? " (your public value was sent automatically)" : ""}`);
    } catch (e) {
      sys("Key exchange failed: " + e.message);
    }
  }

  $("dh").onclick = async () => {
    try {
      if (await ensureKeyPair()) sys("Your public value was sent. The shared key appears when the other person joins/responds.");
      else sys("Already sent your public value.");
    } catch (e) {
      sys(e.message);
    }
  };

  $("sendKey").onclick = async () => {
    try {
      const key = $("key").value.trim();
      if (!/^[A-Za-z]{2,}$/.test(key)) throw new Error("Enter a valid key (letters only) in section 1 first.");
      await send("key", key.toUpperCase());
      sys("Key sent in plain text.");
    } catch (e) {
      sys(e.message);
    }
  };

  $("send").onclick = async () => {
    const text = $("chatText").value;
    try {
      const cipher = Cipher.encrypt(text, $("key").value.trim(), opts());
      await send("cipher", cipher);
      log(el("span", {}, el("span", { className: "tag", textContent: "You sent:" }), el("code", { textContent: cipher }), el("div", { textContent: "Original: " + text })), "me");
      $("chatText").value = "";
    } catch (e) {
      sys(e.message);
    }
  };
  $("chatText").addEventListener("keydown", (e) => e.key === "Enter" && $("send").click());
})();
