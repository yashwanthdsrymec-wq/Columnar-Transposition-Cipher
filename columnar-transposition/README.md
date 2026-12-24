# Columnar Transposition Cipher: Web App

Encrypt and decrypt with a columnar transposition cipher, and share the key between a sender and a receiver. No dependencies, only Node.js.

## Run in VS Code

1. Install [Node.js](https://nodejs.org) (v16+).
2. In VS Code: **File > Open Folder** and choose `columnar-transposition`.
3. Open the terminal (**Ctrl + `**) and run:
   ```
   node server.js
   ```
   (or press **F5** and pick "Run web app")
4. Open http://localhost:3000 in the browser.

Run the tests with `node test.js` (or F5 > "Run tests").

## How to demo sender and receiver

1. Open http://localhost:3000 in **two browser windows** (or two computers on the same network using `http://<your-ip>:3000`).
2. Both enter the **same room code** and click **Join**.
3. Share the key in either direction:
   - **Secure key exchange (Diffie-Hellman):** one person clicks the button; the other side responds automatically. Both get the same key without it ever being sent.
   - **Send my key as plain text:** type a key in section 1, click send; the other side clicks "Use this key".
4. Type a message and click **Send**. It travels encrypted; the receiver sees the ciphertext and the decrypted text.

> Diffie-Hellman uses the browser Web Crypto API, which works on `localhost` or HTTPS only. On a plain `http://<ip>` address, use the plain-text key option.

## How the cipher works

1. Write the plaintext in rows, as wide as the key length.
2. Number the key letters alphabetically (ties go left to right).
3. Read the columns top to bottom in that numbered order. That is the ciphertext.

Decryption reverses this: split the ciphertext into column pieces by length, then read the grid row by row.

Notes: text is converted to uppercase. Letters (A-Z) and **spaces are kept**; spaces are treated like any other character, so `HELLO MAVA` decrypts back to `HELLO MAVA`. Digits and symbols are dropped. The optional "Pad with X" fills the last row.

## Files

| File | Purpose |
| --- | --- |
| `public/cipher.js` | Encrypt / decrypt logic |
| `public/index.html`, `style.css`, `app.js` | Web page |
| `server.js` | Static server + room relay for sender/receiver |
| `test.js` | Cipher and server tests |

## Limitations (good to mention in the report)

- Transposition ciphers are classical and **not secure** by modern standards.
- Rooms are in memory and reset when the server restarts.
- Diffie-Hellman here is unauthenticated, so it does not stop an active man-in-the-middle.
