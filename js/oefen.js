/* OEFENVERSIE: zet ?oefenen achter het adres. Eigen vragen en een eigen kamer, dus de echte show blijft onaangeroerd. */
(function () {
  const aan = new URLSearchParams(location.search).has('oefenen'); window.OEFEN = aan; if (!aan) return;
  const C = (window.SHOW_CONFIG = window.SHOW_CONFIG || {}); C.kamer = (C.kamer || 'kerst2026') + '-oefenen';
  document.title = 'OEFENEN – ' + document.title; document.documentElement.classList.add('oefen');
})();
