// Reads one page whose certificate is right in everything except that it has expired.
//
// Prefectura let its certificate expire on 1 January 2027, with the river on alert. Node has no
// way to forgive only that: it reports one error for the whole chain, and an expired date can
// hide another fault. So the connection is opened, its certificate is checked here piece by
// piece, and the page is asked for on that same connection only if nothing else is wrong.

import { X509Certificate } from 'node:crypto';
import { request } from 'node:https';
import { checkServerIdentity, connect, rootCertificates } from 'node:tls';

const DAY = 24 * 60 * 60 * 1000;
// Past this, it is no longer a renewal that came late.
const GRACE_MS = 30 * DAY;
const MAX_BYTES = 5_000_000;
const SERVER_AUTH = '1.3.6.1.5.5.7.3.1';
const ANY_USE = '2.5.29.37.0';
const CURVES = ['prime256v1', 'secp384r1', 'secp521r1'];
// MD5 and SHA-1 signatures, as they are written inside a certificate.
const WEAK_SIGNATURES = ['06092a864886f70d010104', '06092a864886f70d010105', '06072a8648ce3d0401'];
const NAME_CONSTRAINTS = '0603551d1e';
const CA_CONSTRAINTS = /0603551d13(?:0101ff)?04[0-9a-f]{2}30[0-9a-f]{2}0101ff(?:0201([0-9a-f]{2}))?/;

// Throws unless the only fault of the chain is that its first certificate expired a short while
// ago. `chain` is what the server sent, its own certificate first.
export function checkOnlyExpired(chain, { host, roots = rootCertificates, now = Date.now() }) {
  const [leaf, ...sent] = chain;
  const wrongName = checkServerIdentity(host, leaf.toLegacyObject());
  if (wrongName) throw wrongName;
  if (now < Date.parse(leaf.validFrom)) throw new Error('el certificado todavía no vale');
  const expired = Date.parse(leaf.validTo);
  if (!(expired < now)) throw new Error('el certificado no está vencido');
  if (now - expired > GRACE_MS) throw new Error('el certificado venció hace más de 30 días');
  if (leaf.ca || !leaf.keyUsage?.includes(SERVER_AUTH)) throw new Error('el certificado no es de un sitio web');
  if (isWeak(leaf)) throw new Error('el certificado usa una firma débil');

  const anchors = roots.map((pem) => new X509Certificate(pem));
  if (!reachesRoot(leaf, 0)) throw new Error('el certificado no es de una autoridad reconocida');

  // `below` is how many intermediate certificates stand between `child` and the site's own.
  function reachesRoot(child, below) {
    if (below > 5) return false;
    const signs = (parent) => child.checkIssued(parent) && child.verify(parent.publicKey) && isCurrent(parent, now);
    if (anchors.some((root) => signs(root) && allowsBelow(root, below, true))) return true;
    return sent.some((parent) => signs(parent) && isIntermediate(parent) && allowsBelow(parent, below) && reachesRoot(parent, below + 1));
  }
}

const isCurrent = (cert, now) => Date.parse(cert.validFrom) <= now && now <= Date.parse(cert.validTo);

const hexOf = (cert) => cert.raw.toString('hex');

function isWeak(cert) {
  const key = cert.publicKey;
  const strong = key.asymmetricKeyType === 'rsa' ? key.asymmetricKeyDetails.modulusLength >= 2048 : CURVES.includes(key.asymmetricKeyDetails?.namedCurve);
  return !strong || WEAK_SIGNATURES.some((oid) => hexOf(cert).includes(oid));
}

// A certificate limited to some names is refused rather than read by halves.
const isIntermediate = (cert) =>
  cert.ca &&
  !isWeak(cert) &&
  !hexOf(cert).includes(NAME_CONSTRAINTS) &&
  (!cert.keyUsage || cert.keyUsage.includes(SERVER_AUTH) || cert.keyUsage.includes(ANY_USE));

function allowsBelow(cert, below, isRoot = false) {
  const found = hexOf(cert).match(CA_CONSTRAINTS);
  if (!found) return isRoot;
  return found[1] == null || parseInt(found[1], 16) >= below;
}

export async function readExpired(url, { headers = {}, signal, roots = rootCertificates, now, address } = {}) {
  const { hostname, port, pathname, search } = new URL(url);
  const socket = connect({
    host: address ?? hostname,
    port: Number(port) || 443,
    servername: hostname,
    ca: roots,
    ALPNProtocols: ['http/1.1'],
    // Nothing is sent or read until the checks below pass.
    rejectUnauthorized: false,
  });
  const stop = () => socket.destroy(signal.reason);
  signal?.addEventListener('abort', stop, { once: true });
  try {
    signal?.throwIfAborted();
    await new Promise((resolve, reject) => socket.once('secureConnect', resolve).once('error', reject));
    if (socket.authorizationError !== 'CERT_HAS_EXPIRED') throw new Error(`certificado: ${socket.authorizationError ?? 'vigente'}`);
    checkOnlyExpired(sentChain(socket), { host: hostname, roots, now });
    return await new Promise((resolve, reject) => {
      socket.once('error', reject);
      request({ host: hostname, path: pathname + search, headers, createConnection: () => socket }, (response) => {
        const parts = [];
        let size = 0;
        response.on('data', (part) => {
          size += part.length;
          if (size > MAX_BYTES) response.destroy(new Error('la página es demasiado grande'));
          parts.push(part);
        });
        response.on('error', reject);
        response.on('end', () => resolve({ status: response.statusCode, body: Buffer.concat(parts).toString('utf8') }));
      })
        .on('error', reject)
        .end();
    });
  } finally {
    signal?.removeEventListener('abort', stop);
    socket.destroy();
  }
}

function sentChain(socket) {
  const chain = [];
  for (let cert = socket.getPeerCertificate(true); cert?.raw && !chain.some((c) => c.raw.equals(cert.raw)); cert = cert.issuerCertificate) {
    chain.push(new X509Certificate(cert.raw));
  }
  if (!chain.length) throw new Error('el sitio no mandó certificado');
  return chain;
}
