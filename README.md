# Columnar-Transposition-Cipher
Columnar Transposition Cipher-Based Encryption and Decryption System

Project Overview

This project is a web-based encryption and decryption application developed using HTML, CSS, JavaScript, and Node.js.

It implements the Columnar Transposition Cipher, a classical symmetric-key encryption technique that rearranges characters according to a secret keyword.

Features

- Text encryption using Columnar Transposition Cipher.
- Text decryption using the same secret key.
- Interactive transposition grid visualization.
- Sender and receiver communication.
- Diffie-Hellman (ECDH P-256) key exchange.
- Plain-text key-sharing option.
- Input validation and error handling.
- Node.js server for message relay.

Technologies Used

- HTML
- CSS
- JavaScript
- Node.js
- Web Crypto API

Project Structure

Columnar-Transposition-Cipher/
│
├── public/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── cipher.js
│
├── server.js
├── test.js
├── README.md
└── Project-Report.docx

Installation and Execution

1. Install Node.js version 16 or above.
2. Download or clone this repository.
3. Open the project folder in VS Code.
4. Open the terminal.
5. Run:

node server.js

6. Open your browser and visit:

"http://localhost:3000"

Testing

Run the test program using:

node test.js

Working Principle

1. Enter the plaintext message.
2. Enter a secret keyword.
3. The application arranges the message in a grid.
4. Columns are read in alphabetical order of the keyword.
5. The resulting ciphertext is displayed.
6. Decryption restores the original message using the same key.

Project Information

- Project Title: Columnar Transposition Cipher-Based Encryption and Decryption System
- Domain: Cryptography and Network Security
- Project Type: Academic Project
- Institution: RYMEC, Ballari
- Academic Year: 2026–27

Security Note

This project is developed for academic learning and demonstration. The classical Columnar Transposition Cipher is not suitable for protecting sensitive real-world information.

Author

K Yashwanth
CSE (Data Science)
USN: 3VC23CD019
