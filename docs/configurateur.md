# Configurateur studio — mode d'emploi (version 2)

Le configurateur remplace la grande photo de la page d'accueil. Il n'utilise que des photos réelles et validées du studio : aucun mobilier n'est inventé, superposé ou dessiné.

La version 1 est sauvegardée dans git (étiquette `configurateur-v1`).

## Fichiers

| Fichier | Rôle | Publié |
|---|---|---|
| `roomcast-site/configurator/studio.config.js` | Catalogue : parcours, sessions, audio, caméras, fonds, mobilier, lumières, angles, durées, tarifs, photos | oui |
| `roomcast-site/configurator/configurator.js` | Moteur (rendu WebGL, lumière, cadrage, interface, décors, lien avec la réservation) | oui |
| `roomcast-site/configurator/configurator.css` | Styles, basés sur les variables de la charte (`--bg`, `--ink`…) | oui |
| `roomcast-site/configurator/img/` | Photos optimisées (AVIF + JPEG de secours, 1280 et 1600 px) | oui |
| `tools/prepare-image.sh` | Prépare une photo (recadrage 16:9, redimensionnement, compression) | non |
| `studio-sources/` | Photos originales (ignorées par git) | non |

Dans `index.html`, seuls quatre points touchent le configurateur : la feuille de style, le bloc `#studio-configurator`, le champ caché `configuration-studio` du formulaire de réservation et les deux scripts.

## Parcours

Défini par `steps` dans le catalogue ; la numérotation suit l'ordre et le type de session :

| Étape | Audio Only | Audio & Video | Propre à chaque décor |
|---|---|---|---|
| Session | oui | oui | non |
| Audio (micros, supports, casques, support d'enregistrement) | oui | oui | oui, sauf le support d'enregistrement |
| Camera (+ carte microSD si DJI Osmo Pocket 3) | — | oui | non |
| Setup (fond + mobilier) | oui | oui | oui |
| Lights | — | oui | oui |
| Framing (angle, format, zoom, cadrage) | — | oui | oui |
| Time | oui | oui | non |

En Audio Only, l'aperçu montre la photo sans éclairage vidéo ni cadrage ; les réglages vidéo sont conservés si le client revient en Audio & Video.

## Audio et stocks

Le client choisit seulement des quantités. Les modèles sont attribués automatiquement, dans l'ordre de la liste et selon les stocks (`stock`, jamais affichés) :

- Micros (1, 2 ou 3) : Shure SM7B d'abord, puis RØDE PodMic. Le modèle attribué s'affiche en petit sous le choix.
- Casques (0 à 3) : Audio-Technica ATH-M40x d'abord, puis Beyerdynamic DT 770 Pro.
- Par défaut, le nombre de micros suit le nombre de places du mobilier (`places`) : 1 pour un fauteuil ou une chaise, 2 avec « Add a seat », 1 pour l'espace libre. Dès que le client choisit lui-même, son choix est conservé.
- Par défaut : pied de sol, aucun casque.
- Supports : le bras RØDE PSA1+ n'est proposé qu'avec la table blanche (`requires.setups`). Ailleurs, le pied de sol s'impose. Le choix du bras est mémorisé si le client revient à la table. Les stocks de supports sont à renseigner (`stock: null` = sans limite).
- La console RØDECaster Pro II est mentionnée discrètement, sans être une option.

## Mobilier

Uniquement des configurations photographiées (`setups`) : Espace libre, Fauteuil blanc, Fauteuil capitonné (+ Add a seat), Table blanche (Choose my seat : sans chaise, chaise grise, chaise transparente + Add a seat). Aucune marque de mobilier n'apparaît, ni dans l'interface ni dans les noms de fichiers.

Mobilier de référence, quel que soit le fond : table blanche **à pieds argentés**, chaise grise **avec coussin gris foncé**. Les variantes écartées (pieds blancs, chaise sans coussin) restent dans `studio-sources/` et ne sont pas publiées.

Un visuel manquant (par exemple deux fauteuils capitonnés) affiche la version solo assombrie avec la mention « Visuel à venir ». Avant la mise en ligne, mettre `hideMissing: true` pour ne proposer que les options photographiées.

## Ajouter une photo

1. Copier l'original dans `studio-sources/<angle>/<fond>__<visuel>.png`.
2. `tools/prepare-image.sh studio-sources/face/black__fauteuil-taupe-2.png face/black__fauteuil-taupe-2`
3. Déclarer la photo dans `photos` : `'face/black/fauteuil-taupe-2': {}` (clé = `angle/fond/visuel`).

Un angle (gauche, droite) n'apparaît dans l'étape Framing qu'à partir du moment où au moins une photo existe pour lui. Penser à ajuster sa zone d'éclairage dans `lights.geometry`.

## Règle de prise de vue (indispensable)

Pour un même angle, **toutes les photos doivent être prises depuis exactement la même position** (trépied fixe, même focale, même cadrage, même exposition et même balance des blancs à 5600 K). Sinon, changer de fond ou de mobilier fait « sauter » l'image.

## Lumière

- **Mode actuel (photo unique)** : la photo représente l'éclairage de référence (projecteurs à 70 %, 5600 K, blanc). Les réglages modifient la lumière relativement à cette référence, dans la zone éclairée par chaque projecteur (`lights.geometry`). Rendu indicatif.
- **Mode réaliste (trois prises de vue, recommandé)** : pour chaque combinaison, trois photos depuis le même trépied : projecteurs éteints (`__off`), gauche seul à 100 % / 5600 K (`__L`), droite seul à 100 % / 5600 K (`__R`). Préparer les trois fichiers avec ces suffixes, puis déclarer `passes: true`.
- Les ambiances en un clic sont dans `lights.presets`.

## Cadrage

Glisser (souris ou doigt), molette sur ordinateur (dans l'étape Framing, ou ⌘/Ctrl + molette ailleurs), pincement sur smartphone, double-clic. L'image ne sort jamais de la photo. « Reset framing » (sur l'aperçu et dans le panneau) remet le zoom à 1 et recentre l'image, sans changer le format, le décor ni l'éclairage.

Correction du bug « Reset framing » : le bouton était posé sur l'aperçu, qui capturait le pointeur pour le glisser ; le clic n'atteignait donc jamais le bouton. Les boutons de l'aperçu sont désormais exclus du cadrage.

## Plusieurs décors (Add another setup)

Nombre de décors limité par `maxSetups` (`null` = sans limite, à définir selon les contraintes opérationnelles). Un nouveau décor part d'une copie du décor en cours ; chacun garde son fond, son mobilier, son audio, son éclairage et son cadrage. Les miniatures sous l'aperçu permettent de passer de l'un à l'autre ou d'en supprimer un.

- **Add a seat** : ajoute une assise au décor en cours, sans supplément.
- **Add another setup** : prépare un décor supplémentaire pendant la session, avec supplément (montant à définir).

## Durée

1 h, 2 h, 4 h ou 8 h. La durée choisie est reprise telle quelle par le formulaire de réservation (plus de sélecteur d'heures supplémentaires).

## Tarifs (à définir)

Tant qu'une grille reste à `null`, **aucun montant n'est affiché** : le tarif est « communiqué avec la confirmation ». Les anciens tarifs du formulaire (Session mobile, 4 500 DH, 2 000 DH / heure) ne sont plus utilisés dans le parcours.

- `pricing.grids.audio` / `pricing.grids.av` : prix total en DH par durée, sous la forme `{ 1: …, 2: …, 4: …, 8: … }`, à définir pour chaque type de session.
- `pricing.extraSetup` : supplément par décor supplémentaire. Tant qu'il n'est pas défini, un plateau à plusieurs décors n'affiche pas de total.
- `price` sur une caméra, une carte microSD ou une carte mémoire : supplément éventuel.

## Lien avec la réservation

Le formulaire est la suite directe du configurateur :

- « Réserver ce plateau » (dernière étape) ou « Réserver maintenant » (pied du panneau, à toute étape) ouvre le formulaire directement sur la date.
- Les boutons « Réserver » du reste du site ouvrent le formulaire sur l'étape 1 « Votre plateau » : récapitulatif du plateau et bouton « Modifier mon plateau ». Les anciennes formules (Session mobile, Abonnement, Série corporate, Post-production seule) ne sont plus proposées.
- Étape 2 : date et créneau ; la durée est rappelée avec un lien « Modifier ».
- Récapitulatif final et confirmation : plateau, date, durée, tarif (« communiqué avec la confirmation » tant que les grilles ne sont pas validées).
- Champs envoyés au formulaire Netlify : `formule` (« Studio Roomcast — session — durée »), `configuration-studio` (détail complet, réglages de lumière compris), `heures-supplementaires` (« sans objet », avec la durée totale).

Ces changements sont faits par le configurateur ; le HTML du formulaire n'est pas modifié. Les réglages sont mémorisés dans le navigateur du visiteur (clé `roomcast.studio.v3`).

## Aperçu

L'aperçu reste au centre : une fiche « plateau » posée sur l'image résume les choix en direct (fond, mobilier, micros, ambiance) et fait briller l'élément qui vient de changer. Les étapes franchies sont cochées. Sur smartphone, l'aperçu reste épinglé sous le menu pendant les réglages.
