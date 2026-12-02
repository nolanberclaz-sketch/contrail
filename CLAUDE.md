# Contrail

Radar d'avions en direct de Nolan (inspiré de FlightDeck). Site en ligne : https://nolanberclaz-sketch.github.io/contrail/
Nolan l'utilise sur iPad, ajouté à l'écran d'accueil. Interface en français, réponses claires et sans détour.

## Architecture
- Tout tient dans `index.html` (HTML + CSS + JS, pas de build). Carte : MapLibre GL 4.7.1 (jsDelivr), fond CARTO dark-matter, relief AWS terrarium.
- Publié par GitHub Pages depuis `main` / racine. Un push sur `main` = en ligne en ~1 min.
- Aéroports (couche `aeroway` des tuiles CARTO) : tarmac, pistes ≈ 45 m avec bords blancs, axe pointillé et feux de bord (`line-gap-width`), taxiways avec ligne jaune. Bâtiments 3D dès z12,5, couleur selon la hauteur, dégradé vertical ; lumière (`setLight`) et ciel/brume à l'horizon (`setSky`).
- Pas de service worker (évite les vieilles versions en cache).
- Vue 3D (bouton 3D) : vrais modèles 3D d'avions dessinés en WebGL pur dans une couche personnalisée MapLibre (`P3D` dans `index.html`, aucune dépendance). 7 familles générées par le code et choisies selon le type OACI / la catégorie ADS-B : court-courrier, gros porteur, quadriréacteur, jet d'affaires (moteurs arrière, empennage en T), turbopropulseur (hélices qui tournent), avion léger, hélicoptère (rotors qui tournent). Détails : hublots, pare-brise, winglets, nacelles, mâts. Peintures de ~90 compagnies d'après les 3 lettres de l'indicatif (table `LIV` : dérive, moteurs, fuselage, ventre, dessus, nez, motif de dérive — croix Swiss, anneau Lufthansa, bandes Air France…), dessinées dans le shader ; compagnie inconnue = fuselage blanc et dérive à la couleur d'altitude ; militaires en kaki ; hélicos Rega (HB-Z…) en rouge. Nom de la compagnie peint sur le fuselage (table `TTL`, texte dessiné dans un atlas canvas 2048² puis texture). Train d'atterrissage animé (`gearAnim` : sorti au sol et en finale sous ~850 m sol, rentré dès que l'avion monte, sortie ~7 s / rentrée ~6 s ; dans le shader les jambes remontent et se replient vers l'axe, k 15), cônes de réacteurs. Taille réelle quand on zoome très près (demi-longueur min. 19 m). Attention, repère mercator : y vers le sud (aile droite = est quand le cap est 0) ; un test hors MapLibre doit inverser y sinon tout paraît en miroir. Feux de navigation (rouge/vert), strobes et anticollision qui clignotent. Ombre au sol sous 2 500 m (mélange MIN), traînées de condensation au-dessus de FL260. Tangage selon la vitesse verticale, altitude × 1,25 comme le relief. Clic en 3D = avion le plus proche à l'écran. Si WebGL échoue, retour aux icônes.
- Maquette 3D (bouton « Voir l'avion en 3D » dans la fiche) : `P3D.openViewer` crée son propre contexte WebGL plein écran (`#viewer`), même modèle et même peinture que sur la carte, rotation à un doigt, zoom à deux doigts. Mode « Cabine » = coupe du fuselage (`u_cut`, les faces vues de l'intérieur prennent la couleur des parois) avec plancher, sièges (couleur de la compagnie, business en cuir sombre), offices et poste de pilotage générés par `cabin()`. Cabine (`cabin(kd, code)`, réglages par compagnie dans `CABC`) : éco détaillée (pieds, accoudoirs, têtière, écran au dos), business européenne avec siège du milieu bloqué sur court-courrier (Swiss, Lufthansa, Air France…), business 1-2-1 en quinconce en coques (portes pour BA, Qatar Qsuite, Delta, KLM…), First en suites 1-1-1 fermées pour les compagnies qui en ont (Swiss, Lufthansa, Air France, BA, Emirates bois et or, Singapore…), low-cost tout éco aux couleurs de la compagnie. Aménagement typique, pas la vraie config de l'avion (le dire à Nolan).

## Données
- Les API d'avions refusent les appels directs depuis le navigateur (CORS). On passe par le relais Cloudflare de Nolan :
  `https://contrail.nolanberclaz.workers.dev/?url=<URL encodée>` (code dans `worker.js`, déployé à la main par Nolan dans le tableau de bord Cloudflare ; le connecteur Cloudflare ne peut que lire le code).
- `?test=1` sur le relais teste toutes les sources. Résultat du 2 déc. 2026 : adsb.lol OK, adsbdb OK ; airplanes.live et adsb.fi refusent Cloudflare (403) ; OpenSky ne répond pas (522).
- Positions : adsb.lol `/v2/point/lat/lon/rayon` (max 250 NM). Grande zone = plusieurs cercles (max 40, pour couvrir les États-Unis en entier) balayés un par un (une seule requête à la fois, adsb.lol bloque les rafales) : centre une fois sur deux, ~1,8 s entre requêtes. Un avion sans nouvelles disparaît après `keepMs` (45 s, ou la durée d'un tour complet des cercles × 1,35 si c'est plus long ; sa position continue d'être estimée entre-temps). Version affichée dans le panneau diagnostic (point en haut à droite).
- Fiche avion, 3 onglets (Vol / Avion / Historique) :
  - route, compagnie, n° de vol : adsbdb ;
  - photo : Planespotters (crédit du photographe obligatoire, affiché sur la photo) ;
  - numéro de série (MSN), n° de ligne, construction, 1er vol, moteurs, propriétaire : métadonnées OpenSky `/api/metadata/aircraft/icao/<hex>` (si OpenSky ne répond pas : « — ») ; âge = date de construction, sinon `year` de la trace ;
  - derniers vols : trace adsb.lol `adsb.lol/data/traces/<2 derniers car.>/trace_full_<hex>.json` (~24 h), + essai des 2 jours d'avant via `globe_history` (ignoré si absent). Découpage en vols (drapeau « nouveau vol » de readsb, trous, passages au sol), aéroports = le plus proche du décollage/atterrissage dans `airports.json` (OurAirports, grands + moyens + petits européens).
- Le relais doit autoriser `adsb.lol` et `api.planespotters.net` (worker.js à redéployer à la main).

## Fluidité
- Rendu ~20 images/s, seulement les avions visibles (+15 % de marge).
- Entre deux mises à jour : position estimée (vitesse + cap), et glissement doux sur 2 s quand une nouvelle position arrive (pas de saut).

## Pièges WebGL
- Un uniform utilisé dans les deux shaders doit avoir la même précision (le vertex shader est en highp par défaut, le fragment en mediump) : déclarer `uniform mediump float …` dans le vertex shader, sinon le programme ne se lie pas et toute la 3D tombe.
- Tester les modèles hors carte : `/home/claude/work`-style, page qui charge le bloc `P3D` + Chrome headless (playwright-core + swiftshader).
