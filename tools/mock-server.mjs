#!/usr/bin/env node
// Offline stand-in for the corpus hosts, so tests never need the network.
//   node tools/mock-server.mjs [port] [corpus-dir]
// Point img.sc.imapkit.com, l.sc.imapkit.com and u.sc.imapkit.com at 127.0.0.1
// (hosts file or your HTTP client's resolver), or call http://127.0.0.1:<port>/<host>/<path>.
// No dependencies.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2] || 8025);
const root = path.resolve(process.argv[3] || path.join(path.dirname(new URL(import.meta.url).pathname), '..'));
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp' };
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

function send(res, status, type, body) {
    res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(body);
}

function image(res, file, ext) {
    if (!fs.existsSync(file)) {
        return send(res, 404, 'text/plain', 'not found');
    }
    send(res, 200, TYPES[ext] || 'application/octet-stream', fs.readFileSync(file));
}

function fault(res, kind, n, ext, url) {
    switch (kind) {
        case '404':
            return send(res, 404, 'text/plain', 'not found');
        case 'redirect': {
            const hop = Number(url.searchParams.get('hop') || 0);
            if (hop < 3) {
                res.writeHead(302, { location: `/fault/redirect/${n}.${ext}?hop=${hop + 1}` });
                return res.end();
            }
            return send(res, 200, 'image/gif', PIXEL);
        }
        case 'slow':
            return setTimeout(() => send(res, 200, 'image/gif', PIXEL), 8000);
        case 'wrong-type':
            return send(res, 200, 'text/html; charset=utf-8', PIXEL);
        case 'corrupt':
            return send(res, 200, TYPES[ext] || 'image/png', PIXEL.subarray(0, 20));
        case 'huge':
            return send(res, 200, 'image/png', Buffer.alloc(20 * 1024 * 1024));
        default:
            return send(res, 400, 'text/plain', 'unknown fault');
    }
}

http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let host = (req.headers.host || '').split(':')[0];
    let p = url.pathname;
    const prefixed = /^\/(img|l|u)\.sc\.imapkit\.com(\/.*)$/.exec(p);
    if (prefixed) {
        host = prefixed[1] + '.sc.imapkit.com';
        p = prefixed[2];
    }
    if (host.startsWith('img.')) {
        const v1 = /^\/v1\/(sc-\d{6})\/(\d{1,4})\.(png|jpg|jpeg|gif|bmp)$/.exec(p);
        if (v1) {
            return image(res, path.join(root, 'assets', 'v1', v1[1], `${v1[2]}.${v1[3]}`), v1[3]);
        }
        const f = /^\/fault\/([a-z0-9-]+)\/(\d{1,4})\.(png|jpg|jpeg|gif|bmp)$/.exec(p);
        return f ? fault(res, f[1], f[2], f[3], url) : send(res, 404, 'text/plain', 'not found');
    }
    if (host.startsWith('u.') && req.method === 'POST') {
        let body = '';
        req.on('data', c => (body += c));
        return req.on('end', () => {
            const ok = /List-Unsubscribe=One-Click/i.test(body);
            send(res, ok ? 200 : 400, 'text/plain', ok ? 'unsubscribed (synthetic)' : 'expected List-Unsubscribe=One-Click');
        });
    }
    send(res, 200, 'text/html; charset=utf-8', '<!doctype html><title>Synthetic link</title><p>Synthetic Email Corpus link. Nothing here is real.</p>');
}).listen(port, () => console.log(`mock corpus hosts on http://127.0.0.1:${port} (assets from ${root})`));
