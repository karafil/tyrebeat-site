// Animations au défilement, communes aux trois variantes (sans bibliothèque).
// - [data-scene] : une scène « collante » ; reçoit --p de 0 à 1 pendant qu'on la traverse, lissé.
// - [data-vue] : un élément qui traverse l'écran ; reçoit --v de 0 (il entre en bas) à 1 (il sort en haut).
// - [data-etapes] dans une scène : ses enfants [data-etape] deviennent .actif tour à tour.
// - video[data-scrub] dans une scène : la vidéo avance avec le défilement.
// - [data-surligne] : les mots s'allument au fil du défilement.
// - [data-reveal] : apparaît une fois (fondu, glissé) ; [data-compte] : compte jusqu'à sa valeur.
(() => {
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

  // Les mots à surligner : un <span> par mot.
  document.querySelectorAll('[data-surligne]').forEach(el => {
    el.innerHTML = el.textContent.trim().split(/\s+/).map(m => `<span class="mot">${m}</span>`).join(' ');
  });

  const scenes = [...document.querySelectorAll('[data-scene]')].map(el => ({
    el, p: 0, cible: 0,
    videos: [...el.querySelectorAll('video[data-scrub]')],
    // Les étapes par groupe (les écrans d'un côté, les légendes de l'autre) : chaque groupe avance au même rythme.
    groupes: [...el.querySelectorAll('[data-etape]')].reduce((m, e) => m.set(e.parentElement, [...(m.get(e.parentElement) ?? []), e]), new Map()),
  }));
  const vues = [...document.querySelectorAll('[data-vue], [data-surligne]')].map(el => ({
    el, v: 0, cible: 0, mots: [...el.querySelectorAll('.mot')],
  }));
  const nav = document.querySelector('.nav');

  function mesurer() {
    const h = innerHeight;
    for (const s of scenes) {
      const r = s.el.getBoundingClientRect();
      s.cible = borne(-r.top / Math.max(1, r.height - h));
    }
    for (const o of vues) {
      const r = o.el.getBoundingClientRect();
      o.cible = borne((h - r.top) / (h + r.height));
    }
    nav?.classList.toggle('pleine', scrollY > 40);
  }

  function image() {
    mesurer();
    const k = calme ? 1 : 0.14;
    for (const s of scenes) {
      s.p += (s.cible - s.p) * k;
      if (Math.abs(s.cible - s.p) < 0.0004) s.p = s.cible;
      s.el.style.setProperty('--p', s.p.toFixed(4));
      for (const v of s.videos) {
        if (!v.duration) continue;
        const t = s.p * (v.duration - 0.05);
        if (Math.abs(v.currentTime - t) > 1 / 48) v.currentTime = t;
      }
      for (const etapes of s.groupes.values()) {
        const i = Math.min(etapes.length - 1, Math.floor(s.p * etapes.length));
        etapes.forEach((e, j) => e.classList.toggle('actif', j === i));
        s.el.dataset.etape = i;
      }
    }
    for (const o of vues) {
      o.v += (o.cible - o.v) * k;
      o.el.style.setProperty('--v', o.v.toFixed(4));
      if (o.mots.length) {
        // Les mots s'allument entre 25 % et 60 % de la traversée.
        const n = borne((o.v - 0.25) / 0.35) * o.mots.length;
        o.mots.forEach((m, j) => m.classList.toggle('on', j < n));
      }
    }
    requestAnimationFrame(image);
  }
  requestAnimationFrame(image);

  // Apparitions et compteurs.
  const io = new IntersectionObserver(entrees => {
    for (const e of entrees) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('vu');
      io.unobserve(e.target);
      const fin = Number(e.target.dataset.compte);
      if (!Number.isNaN(fin) && e.target.dataset.compte !== undefined) {
        const debut = performance.now(), duree = calme ? 1 : 1400;
        const pas = t => {
          const x = borne((t - debut) / duree), f = 1 - Math.pow(1 - x, 3);
          e.target.textContent = Math.round(fin * f).toLocaleString('fr-CH');
          if (x < 1) requestAnimationFrame(pas);
        };
        requestAnimationFrame(pas);
      }
    }
  }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('[data-reveal], [data-compte]').forEach((el, i) => io.observe(el));

  // Les vidéos de scrub : chargées entières, jamais jouées seules.
  document.querySelectorAll('video[data-scrub]').forEach(v => { v.pause(); v.load(); });
})();
