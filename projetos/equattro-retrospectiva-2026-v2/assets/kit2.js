// Equattro v2 · espaços de imagem, trocas de cena e lettering. Tudo depende só do tempo da timeline.
(() => {
  const $ = (el) => (typeof el === "string" ? document.querySelector(el) : el);
  const lim = (x) => Math.max(0, Math.min(1, x));
  const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const W = 1080;
  const H = 1920;

  // Lettering com máscara: a palavra sobe de dentro da linha. `horas` prende cada palavra à fala.
  EQ.mascara = (tl, alvo, em, { passo = 0.07, horas, y = 145 } = {}) => {
    const ws = EQ.quebra(alvo, "palavra");
    ws.forEach((w, i) => {
      if (!w.parentNode.classList.contains("mask")) {
        const m = document.createElement("span");
        m.className = "mask";
        w.parentNode.insertBefore(m, w);
        m.appendChild(w);
      }
      const t = horas ? (horas[i] ?? horas[horas.length - 1]) : em + i * passo;
      tl.fromTo(
        w,
        { yPercent: y },
        { yPercent: 0, duration: 0.55, ease: "power4.out" },
        Math.max(0, t),
      );
    });
  };
  // Peso variável da Sora: letra fina que engrossa.
  EQ.peso = (tl, alvo, em, { de = 100, para = 800, passo = 0.035, dur = 0.5 } = {}) => {
    const ws = EQ.quebra(alvo, "letra");
    ws.forEach((w, i) => {
      tl.fromTo(
        w,
        { opacity: 0, y: 26 },
        { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" },
        em + i * passo,
      );
      tl.fromTo(
        w,
        { fontWeight: de },
        { fontWeight: para, duration: dur, ease: "power2.inOut" },
        em + i * passo,
      );
    });
  };
  // Datilografia com letras já no lugar.
  EQ.digita = (tl, alvo, em, { passo = 0.032 } = {}) => {
    const ws = EQ.quebra(alvo, "letra");
    ws.forEach((w, i) =>
      tl.fromTo(w, { opacity: 0 }, { opacity: 1, duration: 0.01, ease: "none" }, em + i * passo),
    );
    return em + ws.length * passo;
  };
  // Marca-texto que cresce atrás da palavra.
  EQ.marca = (tl, alvo, em) => {
    const el = $(alvo);
    tl.fromTo(
      el.querySelector("i"),
      { scaleX: 0 },
      { scaleX: 1, duration: 0.4, ease: "power4.out" },
      em,
    );
    tl.fromTo(
      el.querySelector("b"),
      { clipPath: "inset(-10% 100% -20% -5%)" },
      { clipPath: "inset(-10% -5% -20% -5%)", duration: 0.4, ease: "power4.out" },
      em + 0.06,
    );
  };

  // Espaços de imagem: abrem e fecham só por recorte, para a imagem de baixo aparecer inteira.
  const RECORTE = {
    sobe: "inset(100% 0% 0% 0%)",
    desce: "inset(0% 0% 100% 0%)",
    dir: "inset(0% 100% 0% 0%)",
    esq: "inset(0% 0% 0% 100%)",
    porta: "inset(0% 50% 0% 50%)",
    fenda: "inset(50% 0% 50% 0%)",
    centro: "inset(50% 50% 50% 50%)",
  };
  EQ.abre = (tl, el, em, modo = "sobe", dur = 0.6) =>
    tl.fromTo(
      el,
      { clipPath: RECORTE[modo] },
      { clipPath: "inset(0% 0% 0% 0%)", duration: dur, ease: "power4.inOut" },
      em,
    );
  EQ.fecha = (tl, el, em, modo = "desce", dur = 0.45) =>
    tl.to(el, { clipPath: RECORTE[modo], duration: dur, ease: "power4.inOut" }, em);
  // Troca de imagem dentro do mesmo espaço: a barra cobre tudo no instante `em`, que é o ponto do corte.
  EQ.troca = (tl, el, em, n, dir = 1) => {
    const e = $(el);
    const b = e.querySelectorAll(".barra")[n - 1];
    const g = e.querySelectorAll(".g");
    tl.fromTo(
      b,
      { xPercent: -101 * dir },
      { xPercent: 0, duration: 0.22, ease: "power3.in" },
      em - 0.24,
    );
    tl.to(b, { xPercent: 101 * dir, duration: 0.3, ease: "power3.out" }, em + 0.04);
    if (g[n]) {
      tl.set(g[n - 1], { opacity: 0 }, em);
      tl.set(g[n], { opacity: 1 }, em);
    }
  };

  // Trocas de cena pintadas em canvas: cobrem a cena anterior e abrem a nova.
  const formas = {
    barras(g, k) {
      for (let i = 0; i < 6; i++) {
        const q = io(lim(k * 1.45 - i * 0.09));
        g.rect(i * 180, H * (1 - q), 181, H * q + 1);
      }
    },
    linhas(g, k) {
      for (let i = 0; i < 8; i++) {
        const q = io(lim(k * 1.4 - (i % 4) * 0.1));
        g.rect(i % 2 ? W * (1 - q) : 0, i * 240, W * q + 1, 241);
      }
    },
    leque(g, k) {
      const n = 16;
      const a = (6.28319 / n) * io(lim(k)) * 1.004;
      for (let i = 0; i < n && k > 0; i++) {
        const o = (6.28319 / n) * i - 1.5708;
        g.moveTo(540, 1060);
        g.arc(540, 1060, 2300, o, o + a);
        g.closePath();
      }
    },
    mosaico(g, k) {
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 11; j++) {
          const q = io(lim(k * 1.7 - (((i * 7 + j * 5) % 11) / 11) * 0.7));
          const s = 182 * q;
          if (s > 0.5) g.rect(i * 180 + 90 - s / 2, j * 180 + 90 - s / 2 - 30, s, s);
        }
    },
    disco(g, k, o) {
      const r = 2150 * io(lim(k));
      if (r > 0.5) g.arc(o.x ?? 540, o.y ?? 960, r, 0, 6.28319);
    },
    diagonal(g, k) {
      const x = -900 + (W + 1800) * io(lim(k));
      g.moveTo(-2000, 0);
      g.lineTo(x + 700, 0);
      g.lineTo(x, H);
      g.lineTo(-2000, H);
      g.closePath();
    },
    // o 4 da marca cresce a partir da haste até tomar a tela
    quatro(g, k, o) {
      const q = lim(k);
      if (q <= 0) return null;
      const s = 0.55 * Math.pow(150, q * q * 0.6 + q * 0.4) * Math.min(1, q * 7);
      const m = new DOMMatrix()
        .translate(540, 960)
        .scale(s)
        .translate(-575 - (315 - 575) * (1 - q), -330);
      const p = new Path2D();
      p.addPath(new Path2D(o.icone), m);
      return p;
    },
  };
  EQ.capa = (tl, cv, palco, tipo, cores, dur = 1, o = {}) => {
    const c = $(cv);
    const g = c.getContext("2d");
    const f = formas[tipo];
    const pinta = (k, cor) => {
      if (k <= 0) return;
      g.beginPath();
      const p = f(g, k, o);
      if (cor) g.fillStyle = cor;
      else g.globalCompositeOperation = "destination-out";
      if (p) g.fill(p, "evenodd");
      else g.fill();
      g.globalCompositeOperation = "source-over";
    };
    const est = { p: 0 };
    const quadro = () => {
      const p = est.p;
      g.clearRect(0, 0, W, H);
      if (p <= 0 || p >= 1) return;
      pinta(p / 0.4, cores[0]);
      pinta((p - 0.1) / 0.38, cores[1]);
      pinta((p - 0.36) / 0.52); // a cena nova abre logo atrás da segunda cor
    };
    tl.fromTo(est, { p: 0 }, { p: 1, duration: dur, ease: "none", onUpdate: quadro }, 0);
    tl.fromTo(palco, { opacity: 0 }, { opacity: 1, duration: 0.001, ease: "none" }, dur * 0.4);
    tl.fromTo(c, { opacity: 1 }, { opacity: 0, duration: 0.001, ease: "none" }, dur + 0.01);
    quadro();
  };
  EQ.ladoEntrada = (tl, palco) =>
    tl.fromTo(palco, { xPercent: 100 }, { xPercent: 0, duration: 0.6, ease: "power4.out" }, 0);
  EQ.ladoSaida = (tl, palco, em) =>
    tl.to(palco, { xPercent: -38, duration: 0.55, ease: "power3.out" }, em);
})();
