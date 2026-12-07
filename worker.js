// Relais Cloudflare pour Contrail (version du 2 déc. 2026, soir : fiche avion pro).
// ?url=...  relaie une requête vers un site d'avions autorisé et ajoute CORS
// ?test=1   teste chaque source et montre sa réponse
const OK = ['api.adsb.lol','adsb.lol','opendata.adsb.fi','api.airplanes.live','api.adsbdb.com','opensky-network.org','api.planespotters.net','aviationweather.gov'];
const CORS = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, OPTIONS'};
const UA = 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const TESTS = {
  adsblol: 'https://api.adsb.lol/v2/point/46.3/7.4/50',
  adsbfi: 'https://opendata.adsb.fi/api/v2/lat/46.3/lon/7.4/dist/50',
  airplaneslive: 'https://api.airplanes.live/v2/point/46.3/7.4/50',
  opensky: 'https://opensky-network.org/api/states/all?lamin=45.8&lomin=5.9&lamax=47.8&lomax=10.5',
  adsbdb: 'https://api.adsbdb.com/v0/callsign/SWR8',
  historique: 'https://adsb.lol/data/traces/05/trace_full_4b1805.json',
  fiche_opensky: 'https://opensky-network.org/api/metadata/aircraft/icao/4b1805',
  photo: 'https://api.planespotters.net/pub/photos/hex/4b1805'
};
async function get(t) {
  let r;
  for (const ua of [UA, null]) {
    const headers = {'Accept':'application/json'};
    if (ua) headers['User-Agent'] = ua;
    r = await fetch(t, {headers});
    if (r.status !== 401 && r.status !== 403) return r;
  }
  return r;
}
export default {
  async fetch(req) {
    if (req.method === 'OPTIONS') return new Response(null,{headers:CORS});
    const p = new URL(req.url).searchParams;
    if (p.has('test')) {
      const out = {};
      await Promise.all(Object.entries(TESTS).map(async ([k,u]) => {
        try { const r = await get(u); out[k] = {status:r.status, debut:(await r.text()).slice(0,150)}; }
        catch (e) { out[k] = {erreur:String(e)}; }
      }));
      return new Response(JSON.stringify(out,null,1),{headers:{...CORS,'Content-Type':'application/json'}});
    }
    let t;
    try { t = new URL(p.get('url')); } catch { return new Response('Relais Contrail OK',{headers:CORS}); }
    if (!OK.includes(t.hostname)) return new Response('Site refusé',{status:403,headers:CORS});
    const r = await get(t);
    const h = new Headers(r.headers);
    for (const [k,v] of Object.entries(CORS)) h.set(k,v);
    return new Response(r.body,{status:r.status,headers:h});
  }
};
