# Configurateur studio — mode d'emploi

Le configurateur remplace la grande photo de la page d'accueil. Il n'utilise que des photos réelles du studio : rien n'est inventé ni dessiné.

## Fichiers

| Fichier | Rôle | Publié |
|---|---|---|
| `roomcast-site/configurator/studio.config.js` | Catalogue : fonds, assises, angles, projecteurs, liste des photos | oui |
| `roomcast-site/configurator/configurator.js` | Moteur (rendu WebGL, lumière, cadrage, interface, lien avec la réservation) | oui |
| `roomcast-site/configurator/configurator.css` | Styles, basés sur les variables de la charte (`--bg`, `--ink`…) | oui |
| `roomcast-site/configurator/img/` | Photos optimisées (AVIF + JPEG de secours, 1280 et 1600 px) | oui |
| `tools/prepare-image.sh` | Prépare une photo (recadrage 16:9, redimensionnement, compression) | non |
| `studio-sources/` | Photos originales (ignorées par git) | non |

Dans `index.html`, seuls quatre points touchent le configurateur : la feuille de style, le bloc `#studio-configurator`, le champ caché `configuration-studio` du formulaire de réservation et les deux scripts.

## Ajouter une photo

1. Copier l'original dans `studio-sources/<angle>/…`.
2. `tools/prepare-image.sh studio-sources/face/grey__table.png face/grey__table`
3. Déclarer la photo dans `photos` de `studio.config.js` :
   `'face/grey/table': { file: 'face/grey__table' }` (clé = `angle/fond/assise`).

La photo apparaît alors dans le configurateur. Une combinaison sans photo affiche « Visuel à venir ». Avant la mise en ligne, mettre `hideMissing: true` pour ne proposer que les options photographiées.

## Ajouter un fond, une assise ou un angle

Ajouter une entrée dans `walls`, `seats` ou `angles` (un `id` sans espace et un `label`), puis les photos correspondantes. Pour un nouvel angle, ajouter aussi sa zone d'éclairage dans `lights.geometry`.

## Mobilier de référence

Quel que soit le fond : table blanche **à pieds argentés**, chaise grise IKEA **avec coussin gris foncé**. Les variantes écartées (pieds blancs, chaise sans coussin) restent dans `studio-sources/` et ne sont pas publiées.

## Règle de prise de vue (indispensable)

Pour un même angle, **toutes les photos doivent être prises depuis exactement la même position** (trépied fixe, même focale, même cadrage, même exposition et même balance des blancs à 5600 K). Sinon, changer de fond ou de mobilier fait « sauter » l'image.

## Lumière

- **Mode actuel (photo unique)** : la photo représente l'éclairage de référence (projecteurs allumés à 70 %, 5600 K, blanc). Les réglages modifient la lumière relativement à cette référence, dans la zone éclairée par chaque projecteur (`lights.geometry`). Rendu indicatif.
- **Mode réaliste (passes lumière, recommandé)** : pour chaque combinaison, trois photos depuis le même trépied : projecteurs éteints (`__off`), gauche seul à 100 % / 5600 K (`__L`), droite seul à 100 % / 5600 K (`__R`). La lumière s'additionnant physiquement, le configurateur reproduit alors fidèlement ombres, reflets et couleurs. Préparer les trois fichiers avec les suffixes `__off`, `__L`, `__R`, puis déclarer `passes: true`.

## Onglets

L'ordre des onglets est défini par `modules` dans le catalogue ; la numérotation (01, 02…) suit automatiquement cet ordre. Actuellement : Session, Camera, Wall, Seat, Lights, Angle.

## Choix de prestation (session, caméra, supports)

Déclarés dans `choices` du catalogue. Chaque choix indique son onglet (`pane`), ses options, sa valeur par défaut et, si besoin, une condition d'affichage (`showIf`) :

- **Session** : Audio Only / Audio & Video.
- **Support audio du RØDECaster Pro II** : Yes (carte microSD fournie) / No (le client apporte son support). Toujours proposé, l'audio étant enregistré dans les deux types de session.
- **Caméra** : Bring Your Own Camera / DJI Osmo Pocket 3 / No Camera. Masquée en session Audio Only (un message l'explique).
- **Carte microSD de la DJI Osmo Pocket 3** : Yes / No. Proposée seulement si la DJI Osmo Pocket 3 est choisie.

Pour ajouter un choix (par exemple un futur équipement), ajouter une entrée dans `choices` : l'interface et le récapitulatif de réservation se mettent à jour automatiquement.

## Tarifs (à définir)

Rien ne modifie les prix actuels tant que ces valeurs restent à `null` :

- `price` sur une option : supplément en DH, ajouté au total estimé et affiché dans le récapitulatif.
- `pricing.bySession` : prix d'une formule selon le type de session, par exemple `'audio': { 'Session mobile': 3500 }`. Les noms de formule sont ceux du formulaire de réservation.

## Micro

Prévu, non activé : `micro: { enabled: false }`. L'onglet apparaîtra quand le module sera activé et ses visuels fournis.

## Lien avec la réservation

Le bouton « Réserver avec cette configuration » ouvre le formulaire existant. La configuration s'affiche dans le récapitulatif (« Configuration studio : incluse ») et part avec la demande dans le champ `configuration-studio` du formulaire Netlify. Les réglages sont aussi mémorisés dans le navigateur du visiteur.
