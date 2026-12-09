# Réservations : enregistrement, emails et interface admin

Fonctions Netlify gratuites (`netlify/functions/` à la racine du dépôt, hors du dossier publié `roomcast-site/`), stockage Netlify Blobs, emails par le SMTP de contact@roomcast.ma (Nindohost).

| Fonction | Rôle |
|---|---|
| `reservation` (POST) | Valide la demande, recalcule le tarif depuis `tarifs.js`, refuse un créneau déjà pris, enregistre la demande avec une référence `RC-AAMMJJ-XXXXX`, puis envoie l'email à l'équipe et l'accusé de réception au client. Le site n'affiche le succès que si la demande est enregistrée. |
| `creneaux` (GET `?date=`) | Plages déjà demandées ou confirmées (sans données personnelles) : grisées dans le formulaire. |
| `relance-emails` (toutes les 15 min) | Renvoie les emails qui n'ont pas pu partir (20 tentatives au plus). |
| `admin` + page `/admin/` | Liste des demandes ; actions : confirmer (acompte reçu), annuler et libérer le créneau, renvoyer les emails. |

Règles : créneaux de début 09:00, 11:00, 14:00, 16:00 ; une demande bloque son créneau (et ceux qui le chevauchent pour la durée choisie) pendant **24 h** ; sans confirmation dans l'admin, le créneau est libéré automatiquement. Audio Only : aucun paramètre vidéo, décor, éclairage ou cadrage n'est enregistré. Une demande dont le nom commence par « TEST » est marquée comme test (objet des emails préfixé `[TEST]`).

## Variables Netlify (Site configuration → Environment variables)

| Variable | Valeur |
|---|---|
| `SMTP_PASS` | mot de passe de la boîte contact@roomcast.ma — **à saisir uniquement dans Netlify** |
| `ADMIN_PASSWORD` | mot de passe de l'interface `/admin/` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `MAIL_TO` | facultatives (par défaut smtp.nindomail.com, 465, contact@roomcast.ma, contact@roomcast.ma) |

Après toute modification de ces variables, relancer un déploiement.
