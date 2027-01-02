import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readExpired } from '../relay/lib/expired.js';

// Real certificates, made by openssl for this run and thrown away after it.
const HOST = 'rios.example';
const DAY = 24 * 60 * 60 * 1000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString().replace(/[-:T]/g, '').slice(0, 14) + 'Z';
let dir;

const path = (name) => join(dir, name);
const pem = (name) => readFileSync(path(`${name}.pem`), 'utf8');
const openssl = (...args) => execFileSync('openssl', args, { cwd: dir, stdio: 'pipe' });

const CA = 'basicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign,cRLSign\n';
const SITE = (name = HOST) => `basicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:${name}\n`;

function make(name, { by = name, ext, from = 400, to = -400, bits = 2048, hash = 'sha256' }) {
  openssl('req', '-newkey', `rsa:${bits}`, '-nodes', '-keyout', `${name}.key`, '-out', `${name}.csr`, '-subj', `/CN=${name}`);
  writeFileSync(path(`${name}.ext`), ext);
  const signer = by === name ? ['-selfsign', '-keyfile', `${name}.key`] : ['-cert', `${by}.pem`, '-keyfile', `${by}.key`];
  openssl('ca', '-batch', '-notext', '-config', 'ca.cnf', ...signer, '-in', `${name}.csr`, '-out', `${name}.pem`, '-extfile', `${name}.ext`, '-startdate', ago(from), '-enddate', ago(to), '-md', hash);
}

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'expired-'));
  writeFileSync(path('index.txt'), '');
  writeFileSync(path('ca.cnf'), '[ca]\ndefault_ca=d\n[d]\ndatabase=index.txt\nnew_certs_dir=.\nrand_serial=yes\nunique_subject=no\npolicy=p\n[p]\ncommonName=supplied\n');
  make('root', { ext: CA });
  make('stranger', { ext: CA });
  make('middle', { by: 'root', ext: CA });
  make('narrow', { by: 'root', ext: CA.replace('CA:TRUE', 'CA:TRUE,pathlen:0') });
  make('deep', { by: 'narrow', ext: CA });
  make('stale', { by: 'root', ext: CA, to: 1 });
  make('limited', { by: 'root', ext: `${CA}nameConstraints=critical,permitted;DNS:otra.example\n` });
  make('notca', { by: 'root', ext: SITE('otra.example') });
  const expired = { ext: SITE(), from: 90, to: 1 };
  make('good', { by: 'middle', ...expired });
  make('current', { by: 'middle', ext: SITE(), from: 90, to: -90 });
  make('long', { by: 'middle', ...expired, to: 40 });
  make('wrongname', { by: 'middle', ...expired, ext: SITE('otra.example') });
  make('selfsigned', { ...expired });
  make('unknown', { by: 'stranger', ...expired });
  make('throughdeep', { by: 'deep', ...expired });
  make('throughstale', { by: 'stale', ...expired });
  make('throughlimited', { by: 'limited', ...expired });
  make('throughnotca', { by: 'notca', ...expired });
  make('client', { by: 'middle', ...expired, ext: SITE().replace('serverAuth', 'clientAuth') });
  make('sha1', { by: 'middle', ...expired, hash: 'sha1' });
});
after(() => rmSync(dir, { recursive: true, force: true }));

// Serves `names[0]` with the rest as its chain, and counts the requests that arrive.
async function readFrom(names, options = {}) {
  let requests = 0;
  const server = createServer({ key: readFileSync(path(`${names[0]}.key`)), cert: names.map(pem).join('') }, (request, response) => {
    requests += 1;
    response.end(`${request.method} ${request.url} ${request.headers['user-agent']} río`);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const page = await readExpired(`https://${HOST}:${server.address().port}/alturas/`, {
      address: '127.0.0.1',
      roots: [pem('root')],
      headers: { 'user-agent': 'monitor' },
      signal: AbortSignal.timeout(5000),
      ...options,
    });
    return { page, requests };
  } catch (error) {
    return { error, requests };
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('a certificate whose only fault is that it expired is read', async () => {
  const { page, error, requests } = await readFrom(['good', 'middle']);
  assert.ifError(error);
  assert.deepEqual(page, { status: 200, body: 'GET /alturas/ monitor río' });
  assert.equal(requests, 1);
});

for (const [what, names, why] of [
  ['a certificate that is still valid, which the usual connection reads', ['current', 'middle'], /vigente/],
  ['an expired one of another host', ['wrongname', 'middle'], /altnames/],
  ['an expired one signed by itself', ['selfsigned'], /autoridad reconocida/],
  ['an expired one of an unknown authority', ['unknown', 'stranger'], /autoridad reconocida/],
  ['an expired one without its intermediate', ['good'], /autoridad reconocida/],
  ['one that expired over 30 days ago', ['long', 'middle'], /30 días/],
  ['an expired one under an expired intermediate', ['throughstale', 'stale'], /autoridad reconocida/],
  ['an expired one signed by a site, not an authority', ['throughnotca', 'notca'], /autoridad reconocida/],
  ['an expired one under more intermediates than allowed', ['throughdeep', 'deep', 'narrow'], /autoridad reconocida/],
  ['an expired one under an intermediate limited to other names', ['throughlimited', 'limited'], /certificad/],
  ['an expired one not meant for web sites', ['client', 'middle'], /sitio web/],
  ['an expired one with a weak signature', ['sha1', 'middle'], /firma débil/],
]) {
  test(`refused, with nothing sent: ${what}`, async () => {
    const { page, error, requests } = await readFrom(names);
    assert.equal(page, undefined);
    assert.match(error.message, why);
    assert.equal(requests, 0);
  });
}

test('with the authorities Node trusts, one made here is refused', async () => {
  const { error, requests } = await readFrom(['good', 'middle'], { roots: undefined });
  assert.match(error.message, /autoridad reconocida/);
  assert.equal(requests, 0);
});
