#!/usr/bin/env node
// Verify DKIM, ARC, SPF and DMARC of corpus messages offline, using the shipped DNS
// fixture instead of live DNS. Requires: npm install mailauth
//   node tools/verify-auth.mjs messages/sc-000123.eml [...more]
import fs from 'node:fs';
import path from 'node:path';
import { authenticate } from 'mailauth';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const records = JSON.parse(fs.readFileSync(path.join(root, 'manifest', 'dns-fixture.json'), 'utf8'));

async function resolver(name, type) {
    const n = name.toLowerCase();
    let hits = records.filter(r => r.type === type && r.name.toLowerCase() === n);
    if (!hits.length && type === 'TXT' && /\._domainkey\.[^.]+\.example$/.test(n)) {
        hits = records.filter(r => r.name === '*._domainkey.example');
    }
    if (!hits.length) {
        const err = new Error('not found');
        err.code = 'ENOTFOUND';
        throw err;
    }
    return type === 'TXT' ? hits.map(r => [r.content]) : hits.map(r => ({ exchange: r.content, priority: r.priority || 0 }));
}

for (const file of process.argv.slice(2)) {
    const buf = fs.readFileSync(file);
    const from = (/^From:[^\r\n]*?([^\s<>"]+@[^\s<>"]+)/im.exec(buf.toString('latin1')) || [])[1];
    const res = await authenticate(buf, { resolver, sender: from, ip: '192.0.2.10', helo: 'mail.example', trustReceived: false });
    console.log(
        JSON.stringify({
            file,
            dkim: res.dkim.results.map(r => `${r.signingDomain}:${r.status.result}`),
            arc: res.arc.status.result,
            spf: res.spf.status.result,
            dmarc: res.dmarc.status?.result
        })
    );
}
