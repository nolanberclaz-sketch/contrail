// Relais Cloudflare pour Contrail.
// Il récupère les données d'avions à la place de la page et ajoute l'autorisation CORS.
// Ne relaie que les sites listés ci-dessous.
const OK = ['api.adsb.lol', 'opendata.adsb.fi', 'api.airplanes.live', 'api.adsbdb.com', 'opensky-network.org'];
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };

export default {
  async fetch(req) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    let target;
    try { target = new URL(new URL(req.url).searchParams.get('url')); }
    catch { return new Response('Relais Contrail OK', { headers: CORS }); }
    if (!OK.includes(target.hostname)) return new Response('Site refusé', { status: 403, headers: CORS });
    const r = await fetch(target, { headers: { 'User-Agent': 'Contrail/1.0', 'Accept': 'application/json' } });
    const h = new Headers(r.headers);
    for (const [k, v] of Object.entries(CORS)) h.set(k, v);
    return new Response(r.body, { status: r.status, headers: h });
  }
};
