#!/usr/bin/env node
// Makes an ORGANIZER_PASSWORDS hash: scrypt:<N>:<r>:<p>:<salt>:<key>.
// Only node:crypto, so `node scripts/hash-password.mjs` works in the
// production image and on any host with Node 22. Same format and defaults as
// src/auth/password-hash.ts. Reads the password from stdin (typed twice,
// not echoed, on a terminal; once when piped) and prints only the hash.
import { randomBytes, scrypt } from 'node:crypto';

const N = 131072;
const r = 8;
const p = 1;
const MIN_LENGTH = 14;

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    const { stdin, stderr } = process;
    let value = '';
    stderr.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const finish = (fn, arg) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
      stderr.write('\n');
      fn(arg);
    };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n' || ch === '\u0004') return finish(resolve, value);
        if (ch === '\u0003') return finish(reject, new Error('cancelled'));
        if (ch === '\u007f' || ch === '\b') value = [...value].slice(0, -1).join('');
        else value += ch;
      }
    };
    stdin.on('data', onData);
  });
}

async function readPiped() {
  let data = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) data += chunk;
  // One trailing newline from `echo` or a here-string is not part of it.
  return data.replace(/\r?\n$/, '');
}

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

let password;
if (process.stdin.isTTY) {
  password = await readHidden('Password: ');
  if (password.length >= MIN_LENGTH) {
    const again = await readHidden('Password again: ');
    if (again !== password) fail('The two passwords differ.');
  }
} else {
  password = await readPiped();
}
if ([...password].length < MIN_LENGTH) {
  fail(`The password must be at least ${MIN_LENGTH} characters.`);
}
if (password.length > 1024) fail('The password must be at most 1024 characters.');

const salt = randomBytes(16);
const key = await new Promise((resolve, reject) => {
  scrypt(
    Buffer.from(password, 'utf8'),
    salt,
    32,
    { N, r, p, maxmem: 128 * r * (N + p + 2) * 2 },
    (error, derived) => (error ? reject(error) : resolve(derived)),
  );
});
process.stdout.write(
  `scrypt:${N}:${r}:${p}:${salt.toString('base64url')}:${key.toString('base64url')}\n`,
);
