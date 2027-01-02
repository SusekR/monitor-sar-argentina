// Our own reader of Prefectura's table, for the hourly job. Prefectura's site answers
// only to South America and nearby countries, and GitHub's servers are outside (measured
// on 22 December 2026), so this runs in São Paulo (`vercel.json`) and gives the job the
// table as Prefectura wrote it. It reads that one page and nothing else, and the answer is
// kept 15 minutes, so Prefectura gets at most four requests an hour whoever asks.
//
// The usual connection is always tried first. Only if its one problem is that Prefectura's
// certificate has expired is the page read with the checks of `lib/expired.js`.

import { readExpired } from '../lib/expired.js';

const PREFECTURA_URL = 'https://contenidosweb.prefecturanaval.gob.ar/alturas/';

export async function GET() {
  try {
    const { status, body } = await read({
      signal: AbortSignal.timeout(20_000),
      headers: { 'user-agent': 'monitor-sar (github.com/SusekR/monitor-sar-argentina)' },
    });
    if (status < 200 || status > 299) return new Response(`Prefectura respondió ${status}`, { status: 502 });
    return new Response(body, {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, s-maxage=900' },
    });
  } catch (error) {
    const why = [error.message, error.cause?.code].filter(Boolean).join(', ');
    console.error(`No se pudo leer Prefectura: ${why}`);
    return new Response(`No se pudo leer Prefectura: ${why}`, { status: 502 });
  }
}

async function read(options) {
  try {
    const response = await fetch(PREFECTURA_URL, options);
    return { status: response.status, body: await response.text() };
  } catch (error) {
    if (error.cause?.code !== 'CERT_HAS_EXPIRED') throw error;
    const page = await readExpired(PREFECTURA_URL, options);
    console.warn('Prefectura leída con su certificado vencido; lo demás está en orden');
    return page;
  }
}
