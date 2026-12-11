/* ─────────────────────────────────────────────────────────────
   ROOMCAST — Grille tarifaire (source unique pour tout le site)
   Lue par : les cartes « Tarifs » de la page, le configurateur,
   le formulaire de réservation et le récapitulatif final.
   Pour changer un prix, modifier uniquement ce fichier.
   ───────────────────────────────────────────────────────────── */
window.ROOMCAST_TARIFS = {
  devise: 'DH',
  // Une seule offre : le prix dépend uniquement de la durée.
  // carte = mise en avant sur la page d'accueil ; les autres durées ne figurent que dans le choix de la durée.
  durees: [
    { heures: 1, prix: 300,  nom: 'Hourly Session',   label: '1 heure',  carte: true },
    { heures: 2, prix: 600,  label: '2 heures' },
    { heures: 3, prix: 900,  label: '3 heures' },
    { heures: 4, prix: 1000, nom: 'Half-Day Session', label: '4 heures', carte: true },
    { heures: 8, prix: 1500, nom: 'Full-Day Session', label: '8 heures', carte: true }
  ],
  // identifiant interne de l'offre unique (conservé pour les réservations déjà enregistrées)
  formules: {
    av: { label: 'Session' }
  }
};

(function () {
  var T = window.ROOMCAST_TARIFS;
  // 1000 → « 1 000 DH » (espace insécable fine, comme sur le reste du site)
  T.format = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + T.devise; };
  T.duree = function (heures) {
    for (var i = 0; i < T.durees.length; i++) if (T.durees[i].heures === +heures) return T.durees[i];
    return null;
  };
  // T.prix(heures) ; l'ancienne forme T.prix(formule, heures) reste acceptée pour l'offre unique
  T.prix = function (formule, heures) {
    if (arguments.length < 2) { heures = formule; formule = 'av'; }
    var d = T.duree(heures);
    return T.formules[formule] && d ? d.prix : null;
  };
  // « Hourly Session · 1 heure », « 2 heures »…
  T.libelle = function (heures) {
    var d = T.duree(heures);
    return d ? (d.nom ? d.nom + ' · ' : '') + d.label : heures + ' h';
  };

  // Remplit les éléments de la page marqués data-tarif-prix="2" (prix d'une durée, en heures), data-tarif-nom, data-tarif-label
  function fill() {
    [].forEach.call(document.querySelectorAll('[data-tarif-prix]'), function (el) {
      var v = el.getAttribute('data-tarif-prix').split(':');
      var n = T.prix(+v[v.length - 1]);
      if (n != null) el.textContent = T.format(n); // sinon, le prix écrit dans la page reste affiché
    });
    // data-tarif-nom="4" → « Half-Day Session » ; data-tarif-label="4" → « 4 heures »
    [].forEach.call(document.querySelectorAll('[data-tarif-nom], [data-tarif-label]'), function (el) {
      var nom = el.hasAttribute('data-tarif-nom'), d = T.duree(+el.getAttribute(nom ? 'data-tarif-nom' : 'data-tarif-label'));
      if (d && (nom ? d.nom : d.label)) el.textContent = nom ? d.nom : d.label;
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill);
  else fill();
})();
