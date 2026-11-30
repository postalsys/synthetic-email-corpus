#!/usr/bin/env node
// Reads the messages pack of a release (synthetic-email-corpus-<version>.messages.zst), the messages, the
// mutations and their manifests in one zstd stream. Node.js 22.15 or newer, no dependencies.
//   node tools/read-pack.mjs <pack>                 lists the files
//   node tools/read-pack.mjs <pack> <dir>           writes them below <dir>
//   node tools/read-pack.mjs <pack> - <name>        prints one file, e.g. messages/sc-000123.eml
// Layout after decompressing: "SCPACK01", a 4 byte little endian index length, the JSON index
// { version, files: [{ name, offset, size, mtime }] }, then the files back to back (offsets from the data start).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const [file, target, only] = process.argv.slice(2);
if (!file) {
    console.error('usage: node tools/read-pack.mjs <pack> [<dir> | - <name>]');
    process.exit(2);
}
const buf = zlib.zstdDecompressSync(fs.readFileSync(file));
if (buf.toString('latin1', 0, 8) !== 'SCPACK01') {
    throw new Error(file + ' is not a messages pack');
}
const length = buf.readUInt32LE(8);
const index = JSON.parse(buf.toString('utf-8', 12, 12 + length));
const base = 12 + length;
const data = entry => buf.subarray(base + entry.offset, base + entry.offset + entry.size);

if (target === '-') {
    const entry = index.files.find(item => item.name === only);
    if (!entry) {
        throw new Error(only + ' is not in the pack');
    }
    process.stdout.write(data(entry));
} else if (target) {
    for (const entry of index.files) {
        // names are relative release paths, never absolute or with ..
        if (path.isAbsolute(entry.name) || entry.name.split('/').includes('..')) {
            throw new Error('unexpected file name ' + entry.name);
        }
        const out = path.join(target, entry.name);
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, data(entry));
        fs.utimesSync(out, entry.mtime, entry.mtime);
    }
    console.log(`${index.files.length} files of ${index.version} written to ${target}`);
} else {
    for (const entry of index.files) {
        console.log(entry.size.toString().padStart(9), entry.name);
    }
    console.log(`${index.files.length} files, ${index.version}`);
}
