// Equattro · peças de movimento. Tudo é função do tempo da timeline (sem relógio, sem acaso).
window.EQ = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const $ = (el) => (typeof el === "string" ? document.querySelector(el) : el);

  // Quebra em palavras (ou letras) preservando as .linha já escritas no HTML.
  const quebra = (alvo, modo) => {
    const el = $(alvo);
    if (el.dataset.quebra) return [...el.querySelectorAll(".w")];
    el.dataset.quebra = modo;
    const nos = [...el.querySelectorAll(".linha")];
    for (const no of nos.length ? nos : [el]) {
      const partes =
        modo === "letra" ? [...no.textContent.trim()] : no.textContent.trim().split(/\s+/);
      no.textContent = "";
      partes.forEach((p, i) => {
        const s = document.createElement("span");
        s.className = "w";
        s.textContent = modo === "letra" || i === partes.length - 1 ? p : p + " ";
        no.appendChild(s);
      });
    }
    return [...el.querySelectorAll(".w")];
  };

  // Entradas de lettering. `em` em segundos da cena; `horas` prende cada palavra à fala.
  const entra = (tl, alvo, em, { tipo = "sobe", passo = 0.07, horas } = {}) => {
    const modo = tipo === "letras" ? "letra" : "palavra";
    const ws = quebra(alvo, modo);
    const de = {
      sobe: { opacity: 0, y: 90, rotation: 4, filter: "blur(8px)" },
      foco: { opacity: 0, filter: "blur(14px)", scale: 1.12 },
      letras: { opacity: 0, x: 46, scaleX: 0.4 },
      lado: { opacity: 0, x: -160, filter: "blur(12px)" },
    }[tipo];
    const para = { opacity: 1, x: 0, y: 0, rotation: 0, scale: 1, scaleX: 1, filter: "blur(0px)" };
    const alvoFinal = Object.fromEntries(Object.keys(de).map((k) => [k, para[k]]));
    ws.forEach((w, i) => {
      const t = horas
        ? (horas[i] ?? horas[horas.length - 1])
        : em + i * (tipo === "letras" ? 0.026 : passo);
      tl.fromTo(
        w,
        { ...de, transformOrigin: "0% 100%" },
        { ...alvoFinal, duration: tipo === "letras" ? 0.4 : 0.5, ease: "power4.out" },
        Math.max(0, t),
      );
    });
  };
  const sai = (tl, alvo, em, y = -60) =>
    tl.to(alvo, { opacity: 0, y, filter: "blur(10px)", duration: 0.24, ease: "power2.in" }, em);

  const etiqueta = (tl, alvo, em) =>
    tl.fromTo(
      alvo,
      { clipPath: "inset(0% 100% 0% 0%)", x: -60 },
      { clipPath: "inset(0% 0% 0% 0%)", x: 0, duration: 0.45, ease: "power4.out" },
      em,
    );

  // Troca de cena por empurrão vertical: a que sai acelera, a que entra freia.
  const empurraEntrada = (tl, palco) =>
    tl.fromTo(palco, { yPercent: 100 }, { yPercent: 0, duration: 0.55, ease: "power4.out" }, 0);
  const empurraSaida = (tl, palco, em) =>
    tl.to(palco, { yPercent: -38, duration: 0.5, ease: "power3.out" }, em);

  // Desenho por quadro: canvas pintado a partir do tempo da timeline.
  const pinta = (tl, dur, fn) => {
    const p = { t: 0 };
    tl.fromTo(p, { t: 0 }, { t: dur, duration: dur, ease: "none", onUpdate: () => fn(p.t) }, 0);
    fn(0);
  };

  // Onda de pontos do manual (malha em perspectiva).
  const onda = (
    cv,
    { cor = "#1ed61e", amp = 70, fase = 0, vel = 0.5, col = 64, lin = 30, luz = false } = {},
  ) => {
    const c = $(cv);
    const g = c.getContext("2d");
    const { width: W, height: H } = c;
    return (t) => {
      g.clearRect(0, 0, W, H);
      g.fillStyle = cor;
      for (let j = 0; j < lin; j++) {
        const z = j / (lin - 1);
        const p = 0.35 + z * z * 1.25;
        // faixa de luz que percorre a malha do fundo para a frente
        const l = luz
          ? Math.exp(-Math.pow((z - (((t * 0.22 + fase * 0.3) % 1.5) - 0.25)) * 9, 2))
          : 0;
        for (let i = 0; i < col; i++) {
          const u = i / (col - 1) - 0.5;
          const h =
            Math.sin(u * 7 + z * 3.2 + t * vel * 2 + fase) * amp +
            Math.sin(u * 13 - z * 5 + t * vel * 1.3) * amp * 0.45;
          const x = W / 2 + u * W * 1.5 * p;
          const y = H * (0.2 + 0.72 * z * z) + h * p * 0.8;
          if (x < -10 || x > W + 10) continue;
          const crista = 0.5 + h / (amp * 2.9);
          g.globalAlpha = Math.min(1, (0.12 + crista * 0.9) * (0.35 + 0.65 * z) * (1 + l * 0.9));
          const r = (1.6 + 4.2 * p * (0.35 + crista * 0.65)) * (1 + l * 0.35);
          g.beginPath();
          g.arc(x, y, r, 0, 6.2832);
          g.fill();
        }
      }
      g.globalAlpha = 1;
    };
  };

  // Globo de pontos em projeção ortográfica.
  const globo = (cv, { cor = "#1ed61e", raio = 600, cx, cy } = {}) => {
    const c = $(cv);
    const g = c.getContext("2d");
    const R = Math.PI / 180;
    const T = window.EQ_TERRA;
    const proj = (lo, la, lon0, lat0, k = 1) => {
      const a = (lo - lon0) * R;
      const f = la * R;
      const f0 = lat0 * R;
      const z = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(a);
      return [
        cx + raio * k * Math.cos(f) * Math.sin(a),
        cy - raio * k * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(a)),
        z,
      ];
    };
    // caminho em círculo máximo entre dois pontos [lon, lat]
    const meio = (a, b, k) => {
      const v = ([lo, la]) => [
        Math.cos(la * R) * Math.cos(lo * R),
        Math.cos(la * R) * Math.sin(lo * R),
        Math.sin(la * R),
      ];
      const A = v(a);
      const B = v(b);
      const w = Math.acos(A[0] * B[0] + A[1] * B[1] + A[2] * B[2]);
      const p = [0, 1, 2].map(
        (i) => (Math.sin((1 - k) * w) * A[i] + Math.sin(k * w) * B[i]) / Math.sin(w),
      );
      return [Math.atan2(p[1], p[0]) / R, Math.asin(p[2]) / R];
    };
    const desenha = (lon0, lat0, rota) => {
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = "#0f2a0c";
      g.beginPath();
      g.arc(cx, cy, raio, 0, 6.2832);
      g.fill();
      g.fillStyle = cor;
      for (let i = 0; i < T.length; i += 2) {
        const [x, y, z] = proj(T[i] / 10, T[i + 1] / 10, lon0, lat0);
        if (z < 0.02 || y > c.height + 8) continue;
        g.globalAlpha = 0.25 + 0.75 * z;
        g.beginPath();
        g.arc(x, y, 2 + 5.6 * z, 0, 6.2832);
        g.fill();
      }
      g.globalAlpha = 1;
      if (!rota || rota.ate <= 0) return;
      g.strokeStyle = "#ffffff";
      g.lineWidth = 9;
      g.lineCap = "round";
      g.beginPath();
      let solto = true;
      let ponta;
      for (let i = 0; i <= 90 * rota.ate; i++) {
        const k = i / 90;
        const [lo, la] = meio(rota.de, rota.para, k);
        const [x, y, z] = proj(lo, la, lon0, lat0, 1 + 0.16 * Math.sin(k * Math.PI));
        if (z < -0.08) {
          solto = true;
          continue;
        }
        if (solto) g.moveTo(x, y);
        else g.lineTo(x, y);
        solto = false;
        ponta = [x, y];
      }
      g.stroke();
      g.fillStyle = "#ffffff";
      const [bx, by, bz] = proj(...rota.de, lon0, lat0);
      if (bz > 0) {
        g.beginPath();
        g.arc(bx, by, 17, 0, 6.2832);
        g.fill();
      }
      if (ponta) {
        g.beginPath();
        g.arc(ponta[0], ponta[1], 20, 0, 6.2832);
        g.fill();
      }
    };
    return { desenha, meio };
  };

  // Raios da marca (peças da loja Equattro): barras retas a partir de um centro.
  const raios = (
    svg,
    { n = 16, r0 = 0, r1 = 500, esp = 44, cor = "#1ed61e", contorno = false } = {},
  ) => {
    const el = $(svg);
    const out = [];
    for (let i = 0; i < n; i++) {
      const g = document.createElementNS(NS, "g");
      g.setAttribute("transform", `rotate(${(360 / n) * i})`);
      const r = document.createElementNS(NS, "rect");
      r.setAttribute("x", r0);
      r.setAttribute("y", -esp / 2);
      r.setAttribute("width", r1 - r0);
      r.setAttribute("height", esp);
      r.setAttribute("fill", contorno ? "none" : cor);
      if (contorno) {
        r.setAttribute("stroke", cor);
        r.setAttribute("stroke-width", 4);
      }
      g.appendChild(r);
      el.appendChild(g);
      out.push(r);
    }
    return out;
  };

  return {
    rng,
    quebra,
    entra,
    sai,
    etiqueta,
    empurraEntrada,
    empurraSaida,
    pinta,
    onda,
    globo,
    raios,
  };
})();
