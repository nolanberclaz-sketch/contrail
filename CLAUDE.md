# Contrail

Radar d'avions en direct de Nolan (inspiré de FlightDeck). Site en ligne : https://nolanberclaz-sketch.github.io/contrail/
Nolan l'utilise sur iPad, ajouté à l'écran d'accueil. Interface en français, réponses claires et sans détour.

## Architecture
- Tout tient dans `index.html` (HTML + CSS + JS, pas de build). Carte : MapLibre GL 4.7.1 (jsDelivr), fond CARTO dark-matter, relief AWS terrarium.
- Publié par GitHub Pages depuis `main` / racine. Un push sur `main` = en ligne en ~1 min.
- Pas de service worker (évite les vieilles versions en cache).

## Données
- Les API d'avions refusent les appels directs depuis le navigateur (CORS). On passe par le relais Cloudflare de Nolan :
  `https://contrail.nolanberclaz.workers.dev/?url=<URL encodée>` (code dans `worker.js`, déployé à la main par Nolan dans le tableau de bord Cloudflare ; le connecteur Cloudflare ne peut que lire le code).
- `?test=1` sur le relais teste toutes les sources. Résultat du 2 déc. 2026 : adsb.lol OK, adsbdb OK ; airplanes.live et adsb.fi refusent Cloudflare (403) ; OpenSky ne répond pas (522).
- Positions : adsb.lol `/v2/point/lat/lon/rayon` (max 250 NM). Grande zone = plusieurs cercles (max 8), sondage toutes les 4 s (8 s si plusieurs cercles).
- Fiche avion (route, photo, exploitant) : adsbdb.

## Fluidité
- Rendu ~20 images/s, seulement les avions visibles (+15 % de marge).
- Entre deux mises à jour : position estimée (vitesse + cap), et glissement doux sur 2 s quand une nouvelle position arrive (pas de saut).
