#!/usr/bin/env node
// Build a large variant of a corpus message for performance tests by attaching
// deterministic filler of the requested size. No dependencies.
//   node tools/make-large.mjs messages/sc-000123.eml 25 > large.eml      (25 MB attachment)
import fs from 'node:fs';
import crypto from 'node:crypto';

const [file, mbArg] = process.argv.slice(2);
if (!file) {
    console.error('usage: make-large.mjs <message.eml> [megabytes=10]');
    process.exit(1);
}
const mb = Math.max(1, Math.min(200, Number(mbArg || 10)));
const src = fs.readFileSync(file, 'latin1');
const split = src.indexOf('\r\n\r\n') >= 0 ? src.indexOf('\r\n\r\n') : src.indexOf('\n\n');
const eol = src.includes('\r\n') ? '\r\n' : '\n';
const head = src.slice(0, split);
const body = src.slice(split).replace(/^(\r?\n){2}/, '');

// Original Content-* headers move into the first part; the rest stay on top.
const lines = head.split(/\r?\n(?![ \t])/);
const contentHeaders = lines.filter(l => /^content-/i.test(l));
const topHeaders = lines.filter(l => !/^content-|^mime-version/i.test(l));
const boundary =
    'large-' +
    crypto
        .createHash('sha1')
        .update(file + mb)
        .digest('hex')
        .slice(0, 16);

// Deterministic pseudo-random bytes (SHA-256 counter mode), base64 in 76-char lines.
const total = mb * 1024 * 1024;
const chunks = [];
for (let i = 0, made = 0; made < total; i++) {
    const block = crypto.createHash('sha256').update(String(i)).digest();
    chunks.push(block);
    made += block.length;
}
const filler = Buffer.concat(chunks)
    .subarray(0, total)
    .toString('base64')
    .replace(/.{76}/g, '$&' + eol);

process.stdout.write(
    [
        ...topHeaders,
        'MIME-Version: 1.0',
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        ...(contentHeaders.length ? contentHeaders : ['Content-Type: text/plain; charset=us-ascii']),
        '',
        body,
        `--${boundary}`,
        `Content-Type: application/octet-stream; name="filler-${mb}mb.bin"`,
        `Content-Disposition: attachment; filename="filler-${mb}mb.bin"`,
        'Content-Transfer-Encoding: base64',
        '',
        filler,
        `--${boundary}--`,
        ''
    ].join(eol)
);
