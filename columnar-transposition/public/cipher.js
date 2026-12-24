// Columnar Transposition Cipher (works in browser and Node)
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Cipher = factory();
})(this, function () {
  // Returns column indexes in the order they are read.
  // Alphabetical order of key letters; ties broken left to right.
  function keyOrder(key) {
    return [...key.toUpperCase()]
      .map((ch, i) => ({ ch, i }))
      .sort((a, b) => (a.ch < b.ch ? -1 : a.ch > b.ch ? 1 : a.i - b.i))
      .map((o) => o.i);
  }

  function validateKey(key) {
    if (!/^[A-Za-z]{2,}$/.test(key || "")) {
      throw new Error("Key must be at least 2 letters (A-Z only).");
    }
  }

  // Uppercase letters and spaces are kept. Spaces are treated like any other
  // character, so they are encrypted and restored on decryption.
  // Tabs/newlines become spaces; other symbols and digits are dropped.
  function clean(text, cleanText) {
    return cleanText
      ? text.toUpperCase().replace(/\s/g, " ").replace(/[^A-Z ]/g, "").trim()
      : text;
  }

  function encrypt(text, key, opts = {}) {
    validateKey(key);
    const n = key.length;
    let t = clean(text, opts.cleanText !== false);
    if (!t) throw new Error("Enter some text first.");
    if (opts.pad) while (t.length % n) t += "X";
    let out = "";
    for (const c of keyOrder(key)) for (let i = c; i < t.length; i += n) out += t[i];
    return out;
  }

  function decrypt(cipher, key) {
    validateKey(key);
    const n = key.length;
    // Do NOT strip spaces: they are part of the ciphertext. Only line breaks are removed.
    const c = cipher.replace(/[\r\n]+/g, "");
    if (!c.trim()) throw new Error("Enter the ciphertext first.");
    const rows = Math.ceil(c.length / n);
    const full = c.length % n === 0 ? n : c.length % n; // columns that have a full height
    const cols = [];
    let pos = 0;
    for (const col of keyOrder(key)) {
      const h = col < full ? rows : rows - 1;
      cols[col] = c.slice(pos, pos + h);
      pos += h;
    }
    let out = "";
    for (let r = 0; r < rows; r++)
      for (let col = 0; col < n; col++) if (cols[col][r] !== undefined) out += cols[col][r];
    return out;
  }

  // Grid used for the step-by-step visualisation (plaintext written row by row)
  function grid(text, key, opts = {}) {
    validateKey(key);
    const n = key.length;
    let t = clean(text, opts.cleanText !== false);
    if (opts.pad) while (t.length % n) t += "X";
    const rows = [];
    for (let i = 0; i < t.length; i += n) rows.push([...t.slice(i, i + n)]);
    const order = keyOrder(key);
    const rank = [];
    order.forEach((col, r) => (rank[col] = r + 1));
    return { key: [...key.toUpperCase()], rank, rows };
  }

  return { encrypt, decrypt, grid, keyOrder };
});
