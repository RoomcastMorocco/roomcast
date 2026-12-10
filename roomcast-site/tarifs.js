/* ─────────────────────────────────────────────────────────────
   ROOMCAST — Grille tarifaire (source unique pour tout le site)
   Lue par : les cartes « Tarifs » de la page, le configurateur,
   le formulaire de réservation et le récapitulatif final.
   Pour changer un prix, modifier uniquement ce fichier.
   ───────────────────────────────────────────────────────────── */
window.ROOMCAST_TARIFS = {
  devise: 'DH',
  durees: [
    { heures: 1, label: 'Session express — 1 h' },
    { heures: 2, label: 'Session standard — 2 h' },
    { heures: 4, label: 'Demi-journée — 4 h' },
    { heures: 8, label: 'Journée complète — 8 h' }
  ],
  formules: {
    audio: { label: 'Audio Session', prix: { 1: 200, 2: 400, 4: 600,  8: 1000 } },
    av:    { label: 'Creator Session', prix: { 1: 300, 2: 600, 4: 1000, 8: 1500 } }
  }
};

(function () {
  var T = window.ROOMCAST_TARIFS;
  // 1000 → « 1 000 DH » (espace insécable fine, comme sur le reste du site)
  T.format = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + T.devise; };
  T.prix = function (formule, heures) {
    var f = T.formules[formule];
    return f && typeof f.prix[heures] === 'number' ? f.prix[heures] : null;
  };
  T.depuis = function (formule) {
    var f = T.formules[formule], min = null;
    for (var h in f.prix) if (min === null || f.prix[h] < min) min = f.prix[h];
    return min;
  };

  // Remplit les éléments de la page marqués data-tarif
  //   data-tarif="audio|av"        → liste des durées et prix
  //   data-tarif-depuis="audio|av" → prix de départ
  //   data-tarif-prix="audio:2"   → prix d'une formule pour une durée
  function fill() {
    [].forEach.call(document.querySelectorAll('[data-tarif-prix]'), function (el) {
      var v = el.getAttribute('data-tarif-prix').split(':');
      el.textContent = T.format(T.prix(v[0], +v[1]));
    });
    [].forEach.call(document.querySelectorAll('[data-tarif-depuis]'), function (el) {
      el.textContent = T.format(T.depuis(el.getAttribute('data-tarif-depuis')));
    });
    [].forEach.call(document.querySelectorAll('[data-tarif]'), function (ul) {
      var f = ul.getAttribute('data-tarif');
      ul.innerHTML = '';
      T.durees.forEach(function (d) {
        var li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span');
        li.className = 'pc-rate';
        a.textContent = d.label;
        b.textContent = T.format(T.prix(f, d.heures));
        li.appendChild(a); li.appendChild(b); ul.appendChild(li);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill);
  else fill();
})();
