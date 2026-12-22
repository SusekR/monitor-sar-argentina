// Our own reader of Prefectura's table, for the hourly job. Prefectura's site answers
// only to South America and nearby countries, and GitHub's servers are outside (measured
// on 22 December 2026), so this runs in São Paulo (`vercel.json`) and gives the job the
// table as Prefectura wrote it. It reads that one page and nothing else, and the answer is
// kept 15 minutes, so Prefectura gets at most four requests an hour whoever asks.

const PREFECTURA_URL = 'https://contenidosweb.prefecturanaval.gob.ar/alturas/';

export async function GET() {
  try {
    const response = await fetch(PREFECTURA_URL, {
      signal: AbortSignal.timeout(20_000),
      headers: { 'user-agent': 'monitor-sar (github.com/SusekR/monitor-sar-argentina)' },
    });
    if (!response.ok) return new Response(`Prefectura respondió ${response.status}`, { status: 502 });
    return new Response(await response.text(), {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, s-maxage=900' },
    });
  } catch (error) {
    return new Response(`No se pudo leer Prefectura: ${error.message}`, { status: 502 });
  }
}
