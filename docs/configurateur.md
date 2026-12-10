# Configurateur studio — mode d'emploi (version 3)

Le configurateur remplace la grande photo de la page d'accueil. Il n'utilise que des photos réelles et validées du studio : aucun mobilier n'est inventé, superposé ou dessiné.

La version 1 est sauvegardée dans git (étiquette `configurateur-v1`), la version précédant le configurateur aussi (`production-avant-configurateur`).

## Fichiers

| Fichier | Rôle | Publié |
|---|---|---|
| `roomcast-site/tarifs.js` | **Grille tarifaire unique** : cartes Tarifs, FAQ, configurateur, formulaire et récapitulatif | oui |
| `roomcast-site/configurator/studio.config.js` | Catalogue : parcours, sessions, audio, caméras, fonds, mobilier, lumières, angles, durées, photos | oui |
| `roomcast-site/configurator/configurator.js` | Moteur (rendu WebGL, lumière, cadrage, interface, décors, lien avec la réservation) | oui |
| `roomcast-site/configurator/configurator.css` | Styles, basés sur les variables de la charte (`--bg`, `--ink`…) | oui |
| `roomcast-site/configurator/img/` | Photos optimisées (AVIF + JPEG de secours, 1280 et 1600 px) | oui |
| `tools/prepare-image.sh` | Prépare une photo (recadrage 16:9, redimensionnement, compression) | non |
| `studio-sources/` | Photos originales (ignorées par git) | non |

Dans `index.html`, le configurateur est relié par : la feuille de style, le bloc `#studio-configurator`, les champs cachés du formulaire de réservation (`formule`, `duree`, `tarif`, `configuration-studio`), les trois scripts (`tarifs.js` en premier) et les boutons « Configurer mon espace », qui appellent `configureSpace()` ou `configureSpace('audio' | 'av')`.

## Parcours

Défini par `steps` dans le catalogue ; la numérotation suit l'ordre et le type de session :

| Étape | Audio Only | Audio & Video | Propre à chaque décor |
|---|---|---|---|
| Session | oui | oui | non |
| Audio (micros, supports, casques) | oui | oui | oui |
| Camera (DJI Osmo Pocket 3 ou matériel du client, + carte microSD si Osmo) | — | oui | non |
| Setup — Configure your room (fond + mobilier) | — | oui | oui |
| Lights | — | oui | oui |
| Framing (format, zoom, cadrage) | — | oui | oui |
| Time | oui | oui | non |

Puis « Récapitulatif et réservation ». En Audio Only, le parcours se limite à Session, Audio et Time (numérotées 01 à 03) ; aucun réglage de caméra, de décor, d'éclairage ou de cadrage n'est affiché ni transmis dans la réservation. La rubrique « Recording media » a été supprimée.

**Audio Only** = configuration standard (`standard` dans le catalogue : espace vide, Black Wall), sans personnalisation du décor, de la lumière ni du cadrage. L'aperçu montre cette configuration ; les réglages de décor sont conservés si le client revient en Audio & Video.

## Audio et stocks

Le matériel audio est fourni par Roomcast (pas de micro du client). Le client choisit seulement des quantités. Les modèles sont attribués automatiquement, dans l'ordre de la liste et selon les stocks (`stock`, jamais affichés) :

- Micros (1, 2 ou 3) : Shure SM7B d'abord, puis RØDE PodMic. Le modèle attribué s'affiche en petit sous le choix.
- Casques (0 à 2) : Audio-Technica ATH-M40x.
- Par défaut, le nombre de micros suit le nombre de places du mobilier (`places`) : 1 pour un fauteuil ou une chaise, 2 avec deux chaises, 1 pour l'espace vide. Dès que le client choisit lui-même, son choix est conservé.
- Par défaut : pied de sol, aucun casque.
- Supports : le bras RØDE PSA1+ n'est proposé qu'avec la table blanche (`requires.setups`). Ailleurs, le pied de sol s'impose. Le choix du bras est mémorisé si le client revient à la table. Les stocks de supports sont à renseigner (`stock: null` = sans limite).
- La console RØDECaster Pro II est mentionnée discrètement, sans être une option.

## Mobilier

Uniquement des configurations photographiées (`setups`), en deux rubriques (`setupGroups`) ; on part de l'**espace vide** (lien « Espace vide », ou nouveau clic sur l'option choisie) :

- **Choose my seat** : Fauteuil blanc cassé, Fauteuil capitonné.
- **Choose my desk** : Table blanche seule ; Table blanche + chaise grise ; Table blanche + une chaise transparente ; Table blanche + deux chaises transparentes.

Fonds : Black Wall, Grey Wall et White Wall (sans supplément). White Wall : sept photos complètes `face/white__*.webp` (sans perte) partageant exactement la même pièce que le visuel validé White Desk + Graphite Chair, chacune avec son masque d'éclairage `__matte.png` (rouge = mur, vert = mobilier). Aucune marque de mobilier n'apparaît, ni dans l'interface ni dans les noms de fichiers.

Mobilier de référence, quel que soit le fond : table blanche **à pieds argentés**, chaise grise **avec coussin gris foncé**. Les variantes écartées (pieds blancs, chaise sans coussin) restent dans `studio-sources/` et ne sont pas publiées.

« 2 Taupe Sofas » (`addSeat` du Taupe Sofa) n'est proposé qu'une fois sa photo déclarée dans `photos` : il apparaît alors automatiquement.

## Ajouter une photo

1. Copier l'original dans `studio-sources/<angle>/<fond>__<visuel>.png`.
2. `tools/prepare-image.sh studio-sources/face/black__fauteuil-taupe-2.png face/black__fauteuil-taupe-2`
3. Déclarer la photo dans `photos` : `'face/black/fauteuil-taupe-2': {}` (clé = `angle/fond/visuel`).

Un angle (gauche, droite) n'apparaît dans l'étape Framing qu'à partir du moment où au moins une photo existe pour lui. Penser à ajuster sa zone d'éclairage dans `lights.geometry`.

## Une seule pièce, un rideau interchangeable, du mobilier en calques

Pour que rien ne bouge en dehors de ce que le client change :

- **Pièce unique** : l'image Grey Wall sans mobilier (`face/grey__vide`) sert de fond aux deux décors. Murs, panneaux, tapis et cadrage sont donc identiques au pixel près.
- **Black Wall** = cette pièce + le rideau noir de votre image Black Wall sans mobilier, posé en calque : une couleur compressée (`face/rideau__noir__color-*`) découpée par un masque sans perte (`face/rideau__noir__mask-*.png`). Changer de fond ne change que le rideau.
- **Mobilier en calques communs aux deux fonds** (`face/meuble__<id>__layer-*`, AVIF puis PNG) :
  - `table` : la table de « Table blanche + chaise grise », seule table utilisée : même taille, même place, mêmes pieds dans les quatre configurations avec table ;
  - `chaise-grise`, `chaise-transparente-1`, `chaises-transparentes-2` : posées derrière la table, calées sur elle (plateau et sol) ;
  - `fauteuil-blanc`, `fauteuil-taupe`.
- Chaises transparentes : les reflets du verre sont un calque additif (`__add`), justes sur les deux rideaux.
- Déclaration : `photos` (`base` + `layers`, du fond vers l'avant) et `layers` dans `studio.config.js`. Le configurateur assemble l'image avant l'éclairage : éclairage, cadrage et zoom s'appliquent comme avant.
- Les fichiers aplatis `black__*` / `grey__*` (pièce + calques) servent aux vignettes et de secours.
- Originaux conservés : `studio-sources/sauvegarde-grey-wall-2026-12-09/` et `studio-sources/sauvegarde-black-wall-2026-12-09/` (sources et fichiers web).

Outils locaux (frameworks macOS uniquement, non publiés) : `tools/grey-layers.swift` (détourage d'un meuble sur la pièce de référence), `tools/split-layers.swift` (rideau noir, séparation table / chaise, calage des chaises, aperçus aplatis), `tools/export-layer.swift` (export AVIF + PNG en 1600 et 1280).

## Éclairage : deux Amaran 150c et un tube RGB

- Trois sources indépendantes (`lights.fixtures`) : projecteur gauche, projecteur droit, tube RGB. Chacune : allumage, intensité, blanc (température) ou RGB (teinte, saturation).
- **Amaran** : zones éclairées nettement latérales (`geometry.face`) et **ombres portées** par le mobilier (`lights.shadows`) : le projecteur gauche projette l'ombre vers la droite, le droit vers la gauche ; sur le rideau l'ombre descend légèrement, au sol elle part vers l'arrière.
- **Tube RGB** (`lights.tube`) : au sol derrière le mobilier, invisible, orienté vers le rideau. Lumière maximale au bas du rideau, dégradé vers le haut (`rise`), léger halo sur le tapis au pied du rideau (`floor`), presque aucun rebond dans la pièce (`bounce`). Le mobilier le masque ; les murs latéraux ne le reçoivent pas. Rideau gris : la lumière est renvoyée franchement ; rideau noir : le velours absorbe, seul un reflet coloré suit les plis (`sheen`).
- Un masque d'éclairage (rideau / mobilier) est construit avec chaque image à partir de `curtainMask` et des calques de mobilier.
- « Les deux » règle les deux Amaran ensemble et affiche toujours leur état réel : interrupteur intermédiaire si un seul est allumé (un clic allume les deux), valeur « Différents » si leurs réglages diffèrent ; le premier réglage fait dans « Les deux » aligne les deux projecteurs. Les ambiances ne touchent que les Amaran, le tube garde son réglage.
- **Tout éteindre** coupe toutes les sources : la pièce est entièrement noire. **Tout rallumer** rétablit les sources allumées juste avant.
- Audio Only : photo telle quelle, sans ombres ni tube.

## Règle de prise de vue (indispensable)

Pour un même angle, **toutes les photos doivent être prises depuis exactement la même position** (trépied fixe, même focale, même cadrage, même exposition et même balance des blancs à 5600 K). Sinon, changer de fond ou de mobilier fait « sauter » l'image.

## Lumière

- **Mode actuel (photo unique)** : la photo représente l'éclairage de référence (projecteurs à 70 %, 5600 K, blanc). Les réglages modifient la lumière relativement à cette référence, dans la zone éclairée par chaque projecteur (`lights.geometry`). Rendu indicatif.
- **Mode réaliste (trois prises de vue, recommandé)** : pour chaque combinaison, trois photos depuis le même trépied : projecteurs éteints (`__off`), gauche seul à 100 % / 5600 K (`__L`), droite seul à 100 % / 5600 K (`__R`). Préparer les trois fichiers avec ces suffixes, puis déclarer `passes: true`.
- Les ambiances en un clic sont dans `lights.presets`.
- Pour chaque projecteur : allumé / éteint, intensité, **Blanc** (température en Kelvin) ou **RGB** (roue 360° + saturation). Repasser en Blanc remet la saturation à 0. La lumière de face reste professionnelle ; la simulation est indicative.

## Cadrage

Glisser (souris ou doigt), molette sur ordinateur (dans l'étape Framing, ou ⌘/Ctrl + molette ailleurs), pincement sur smartphone, double-clic. L'image ne sort jamais de la photo. « Reset framing » (sur l'aperçu et dans le panneau) remet le zoom à 1 et recentre l'image, sans changer le format, le décor ni l'éclairage.

Correction du bug « Reset framing » : le bouton était posé sur l'aperçu, qui capturait le pointeur pour le glisser ; le clic n'atteignait donc jamais le bouton. Les boutons de l'aperçu sont désormais exclus du cadrage.

## Plusieurs décors (Add another setup)

Audio & Video uniquement. Le bouton apparaît une fois le premier décor configuré, c'est-à-dire lorsque le client atteint l'étape Framing (ou Time). Nombre de décors : `maxSetups` (`null` = sans limite). Un nouveau décor part d'une copie du décor en cours ; chacun garde son fond, son mobilier, son audio, son éclairage et son cadrage. Les miniatures sous l'aperçu permettent de passer de l'un à l'autre ou d'en supprimer un. Les changements de décor se font pendant le temps réservé, **sans supplément**.

## Durée et tarifs

1 h, 2 h, 4 h (demi-journée) ou 8 h (journée). Le tarif dépend uniquement de la formule et de la durée, jamais du décor :

| Durée | Audio Only | Audio & Video |
|---|---|---|
| 1 h | 200 DH | 300 DH |
| 2 h | 400 DH | 600 DH |
| 4 h | 600 DH | 1 000 DH |
| 8 h | 1 000 DH | 1 500 DH |

Ces montants ne sont écrits qu'à un seul endroit : `roomcast-site/tarifs.js`. La page les y lit via `data-tarif` (liste des durées), `data-tarif-depuis` (prix de départ) et `data-tarif-prix="audio:2"` (un prix précis). Pour changer un tarif, modifier uniquement ce fichier.

## Lien avec la réservation

Le formulaire est la suite directe du configurateur et ne redemande rien de ce qui a déjà été choisi :

- « Récapitulatif et réservation » (dernière étape), « Réserver maintenant » (pied du panneau) et les boutons « Réserver » du site ouvrent le formulaire sur l'étape 1 « Votre session » : formule, durée, configuration et tarif, avec « Modifier ma configuration ».
- Étape 2 : date et créneau ; la session est rappelée avec un lien « Modifier ».
- Étape 3 : coordonnées et « Informations complémentaires ».
- Récapitulatif final : date, créneau, coordonnées, session complète et tarif.
- Champs envoyés au formulaire Netlify : `formule`, `duree`, `tarif`, `configuration-studio` (détail complet), `date`, `creneau`, et `heures-supplementaires` (« sans objet », conservé pour compatibilité).
- Règlement : acompte de 50 % pour confirmer, solde réglé sur place à la fin de la session.

Les réglages sont mémorisés dans le navigateur du visiteur (clé `roomcast.studio.v4`).

## Aperçu

L'aperçu reste au centre : une fiche « plateau » posée sur l'image résume les choix en direct (fond, mobilier, micros, ambiance) et fait briller l'élément qui vient de changer. Les étapes franchies sont cochées. Sur smartphone, l'aperçu reste épinglé sous le menu pendant les réglages.

## Nomenclature du mobilier

Noms affichés partout (configurateur, simulateur, récapitulatifs, réservations, emails, administration) : Ivory Seat, Taupe Sofa, Taupe Duo, Grey Sofa, Black Sofa, Graphite Sofa, Graphite Chair, Ice Chair, White Desk, Grey Bed, Black Table, White Table, Black Floor Lamp, Wood Floor Lamp. Les identifiants internes (`fauteuil-capitonne`, `canape-gris`, `lit-gris` ; dans le simulateur `Velvet Seat`, `Canapé 3 places`, `Canapé`, `Canapé IKEA 2 places`, `Table noire`, `Table blanche`, `Lit 180 × 200 cm`) restent inchangés pour que les configurations déjà enregistrées se rouvrent ; seule la fonction `label()` du simulateur et les `label` de `studio.config.js` changent.

## Grey Sofa et Grey Bed

Deux décors photographiés (rubrique « Choose my seat ») : `Grey Sofa` (canapé capitonné gris, 3 places, jusqu'à 3 micros) et `Grey Bed` (180 × 200 cm, 2 places, `maxMics: 2`). Six photos validées, utilisées telles quelles (`face/<fond>__canape-gris.webp`, `face/<fond>__lit-gris.jpg`), chacune avec son masque d'éclairage `__matte.png`. Le Grey Bed est affiché dans un conteneur 5:4 (`frame: '5:4'`) au lieu du 16:9, pour montrer le lit entier (tête de lit et espace au-dessus, pied du lit) sans déformer ni retoucher la photo ; le Grey Sofa dans un conteneur 3:2 (`frame: '3:2'`), pour que le Wood Floor Lamp (1,47 m) reste visible en entier. Cadrage identique sur les trois fonds.

## Choose My Accessories

Rubrique de l'étape Setup (Creator Session) : accessoires détourés posés dans la photo du setup choisi, déclarés dans `decor.items` de `studio.config.js` : Black Floor Lamp (IKEA SKURUP), Wood Floor Lamp (IKEA LAUTERS), Plant 150 cm et Plant 170 cm (cache-pots noirs), Black Side Table et White Side Table (Ø 30 cm, H. 50 cm). Vignettes de même taille, en grille de trois colonnes. Le client ajoute chaque accessoire individuellement, à gauche ou à droite (`side` préféré de l'accessoire, sinon le côté libre). Deux accessoires d'un même groupe (`group` : lampadaires, plantes, tables) ne partagent jamais un côté : changer de côté fait passer l'autre du côté libéré.

Placement (`place`) : lampadaires et plantes au fond du décor (`back`) — le lampadaire contre l'angle, la plante qui partage son côté plus près du mur latéral et un peu en avant ; tables d'appoint à côté de l'assise (`seat`), à mi-profondeur, d'après le masque du mobilier, sans ombre sur le mur. Quand le meuble occupe toute la largeur de la photo, `floors.*.table` fixe l'emplacement : devant l'accoudoir pour le Grey Sofa, à côté de la tête de lit pour le Grey Bed (vue de face, seul le plateau dépasse du matelas). Espace vide : de part et d'autre du centre.

Visuels des plantes et des tables : rendus de synthèse provisoires (formes et dimensions du Space Simulator, légère plongée de 12° comme les photos, lumière de studio douce), à remplacer par les photos des objets réels : déposer le détourage dans `img/decor/` et ajuster `heightCm`, `foot` et `base`. Chaque lampe s'allume, s'éteint ou se retire individuellement, et se règle en hauteur avec son propre curseur (`range` : Black Floor Lamp 118–187 cm, dimensions à confirmer ; Wood Floor Lamp 119–151 cm). Seule la partie réglable du pied (`stretch`) varie : le socle reste au sol, la tête ou l'abat-jour garde ses proportions, et l'effet lumineux suit la hauteur. Dans les cadrages Grey Sofa et Grey Bed, une Black Floor Lamp réglée très haut (au-delà d'environ 156 cm et 177 cm) dépasse le haut du cadre ; le client peut faire glisser l'image verticalement pour la voir.

La Black Floor Lamp a en plus une tête orientable (`head` dans `studio.config.js`) : **Tilt** de −30° à +90° (21° vers le haut tel que photographié ; limites mécaniques à confirmer) et **Direction** : Mur, Centre ou Mobilier. Seule la tête pivote autour de son articulation ; le pied et le socle restent fixes, et le faisceau suit l'orientation. La Wood Floor Lamp n'a que le réglage de hauteur (abat-jour non directionnel).

Accès au Space Simulator : bouton « Space Simulator » dans le Hero de l'accueil (exploration libre, sans réservation, retour « ← Retour au site »), et section « Space Simulator · Personnalisation avancée » à l'étape Setup du configurateur (facultative). Pas de déplacement libre dans le configurateur photographique (il reste libre dans le Space Simulator). Les accessoires suivent le changement de setup ou de fond.

- Emplacement calibré par famille de cadrage (`floors.<famille>.spot` : position au fond, à gauche ; la droite est symétrique), taille réelle selon la profondeur (`sWall`, `depth`).
- Rendu : le détourage est composé dans la photo avant le ré-éclairage (il reçoit les Amaran et le tube RGB), avec une ombre de contact au sol et une ombre douce portée sur le mur du fond ; il masque le tube RGB (canal bleu du masque) ; placé derrière un meuble, le meuble repasse devant. Lampe allumée : lumière indirecte vers le haut (SKURUP), abat-jour diffusant, halo et lumière au sol (LAUTERS).
- Récapitulatif, emails et administration : ligne « Décoration » (nom, au fond à gauche / à droite, allumé / éteint).
- Ajouter une plante ou une table d'appoint : un détourage `decor/<id>.webp`, une vignette, une entrée dans `decor.items` (sans `light`).
- Visuels : photos produit IKEA téléchargées, détourées et hébergées dans `configurator/img/decor/`.

## ROOMCAST Space Simulator

Page `simulateur/` : fichier validé `ROOMCAST_Version_Validee.html`, inchangé à trois points près :
- les visuels validés (canapé, lit, IKEA) sont des fichiers chargés à la demande, au lieu de copies recompressées intégrées au fichier ;
- le bloc « BOOK MY SESSION » propose « Réserver maintenant » : la configuration validée (plan JSON, fond, récapitulatif, points à vérifier) est transmise au site (`localStorage` `roomcast-space-handoff`) ;
- paramètres d'ouverture : `wall=` (fond de départ), `reprendre=1` (aménagement déjà transmis).

Depuis le configurateur (Creator Session, étape Setup, rubrique « Space Simulator »), le simulateur s'ouvre en plein écran. À la validation, la réservation s'ouvre avec l'aménagement à la place du décor photographié (aucun supplément) ; le nombre de micros suit le simulateur. Choisir ensuite un décor photographié retire l'aménagement. Le simulateur propose aussi Taupe Duo, une plante de 1,50 m (1 exemplaire, même dessin que la plante de 1,70 m) et les deux lampadaires (1 de chaque, orientables, allumés ou éteints, réglables en hauteur ; tête de la Black Floor Lamp orientable : Tilt et Direction, où « Mobilier » vise le meuble le plus proche ; l'état, la hauteur et l'orientation sont enregistrés dans le plan et repris à l'import). Le plan complet est enregistré avec la réservation (`layout`) et téléchargeable dans l'administration, puis réimportable dans le simulateur (My Configuration › Importer JSON).

