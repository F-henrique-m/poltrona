// IMAGEM DO STORY (1080 x 1920) E MARCA DO APP
// São três estilos: vitrine, cartaz e colagem. As cores saem da capa de cada título.
// Para criar outro, escreva uma função como as três abaixo e inclua na lista do final.
const STORY = (() => {
// ===== Ajudantes =====
// Celular antigo, sem cantos arredondados no canvas: usa cantos retos em vez de dar erro.
CanvasRenderingContext2D.prototype.roundRect ||= function (x, y, w, h) { this.rect(x, y, w, h); };
const L = 1080, A = 1920;
const EST = new Path2D('M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.8l-6.3 3.4L7 14.1 1.8 9.2l7.1-.9z');
const novaTela = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const caixa = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const letra = (peso, t) => `${peso} ${t}px -apple-system, "SF Pro Display", Inter, system-ui, sans-serif`;
const forte = (t) => `800 ${t}px Unbounded, system-ui, sans-serif`;
function cobrir(c, img, x, y, w, h, topo = 0.5) {
  const [iw, ih] = [img.naturalWidth || img.width, img.naturalHeight || img.height];
  const e = Math.max(w / iw, h / ih);
  c.drawImage(img, (iw - w / e) / 2, (ih - h / e) * topo, w / e, h / e, x, y, w, h);
}
const hsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};
const cor = (h, s, l, a = 1) => `hsla(${h.toFixed(0)}, ${(s * 100).toFixed(0)}%, ${(l * 100).toFixed(0)}%, ${a})`;
// Cor mais marcante da capa: soma as cores vivas por família e fica com a que mais aparece.
function corDaCapa(img) {
  const c = novaTela(40, 60).getContext('2d');
  c.drawImage(img, 0, 0, 40, 60);
  const p = c.getImageData(0, 0, 40, 60).data, f = Array.from({ length: 24 }, () => [0, 0, 0]);
  for (let i = 0; i < p.length; i += 4) {
    const [h, s, l] = hsl(p[i], p[i + 1], p[i + 2]);
    if (l < 0.12 || l > 0.93 || s < 0.15) continue;
    const peso = s * s * (1 - Math.abs(l - 0.5));
    const g = f[Math.floor(h / 15) % 24]; g[0] += peso; g[1] += h * peso; g[2] += s * peso;
  }
  const m = f.sort((a, b) => b[0] - a[0])[0];
  return m[0] > 2 ? { h: m[1] / m[0], s: Math.min(0.85, Math.max(0.5, m[2] / m[0])) } : { h: 30, s: 0.12 };
}
// Borrão feito diminuindo e aumentando a imagem (o Safari não tem filtro de desfoque no canvas).
function borrao(img, claro) {
  let t = novaTela(9, 16); let c = t.getContext('2d');
  c.imageSmoothingQuality = 'high'; cobrir(c, img, 0, 0, 9, 16);
  const d = c.getImageData(0, 0, 9, 16);
  for (let i = 0; i < d.data.length; i += 4) {
    let [h, s, l] = hsl(d.data[i], d.data[i + 1], d.data[i + 2]);
    s = Math.min(0.8, s * 1.5); l = Math.min(claro, Math.max(0.07, l * 1.12));
    const k = (n) => { const q = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(q - 3, 9 - q, 1))); };
    d.data[i] = k(0); d.data[i + 1] = k(8); d.data[i + 2] = k(4);
  }
  c.putImageData(d, 0, 0);
  for (const [w, h] of [[18, 32], [36, 64], [72, 128], [270, 480]]) {
    const n = novaTela(w, h); const q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(t, 0, 0, w, h); t = n;
  }
  return t;
}
function estrelas(c, nota, x, y, t, vao, cheia, vazia) {
  for (let i = 0; i < 5; i++) {
    c.save(); c.translate(x + i * (t + vao), y); c.scale(t / 24, t / 24);
    c.fillStyle = vazia; c.fill(EST);
    const q = Math.max(0, Math.min(1, nota - i));
    if (q) { c.beginPath(); c.rect(0, 0, 24 * q, 24); c.clip(); c.fillStyle = cheia; c.fill(EST); }
    c.restore();
  }
}
// Quebra um texto em linhas que cabem na largura, com reticências se passar do limite.
function quebrar(ctx, texto, largura, maximo) {
  const linhas = [];
  let linha = '';
  for (let palavra of texto.split(/\s+/).filter(Boolean)) {
    if (ctx.measureText(`${linha} ${palavra}`.trim()).width <= largura) { linha = `${linha} ${palavra}`.trim(); continue; }
    if (linha) linhas.push(linha);
    while (ctx.measureText(palavra).width > largura) { // palavra gigante
      let corte = palavra.length;
      while (corte > 1 && ctx.measureText(palavra.slice(0, corte)).width > largura) corte--;
      linhas.push(palavra.slice(0, corte));
      palavra = palavra.slice(corte);
    }
    linha = palavra;
  }
  if (linha) linhas.push(linha);
  if (linhas.length <= maximo) return linhas;
  const cortadas = linhas.slice(0, maximo);
  let ultima = cortadas[maximo - 1];
  while (ultima && ctx.measureText(`${ultima}…`).width > largura) ultima = ultima.slice(0, -1);
  cortadas[maximo - 1] = `${ultima.trimEnd()}…`;
  return cortadas;
}

function linhas(c, texto, larg) {
  const r = []; let a = '';
  for (const p of texto.split(/\s+/)) { const t = a ? `${a} ${p}` : p; if (a && c.measureText(t).width > larg) { r.push(a); a = p; } else a = t; }
  return [...r, a];
}
// Maior letra em que o título cabe na largura e no número de linhas.
function encaixar(c, texto, larg, max, min, nl) {
  for (let t = max; t > min; t -= 4) { c.font = forte(t); const r = linhas(c, texto, larg); if (r.length <= nl && r.every((x) => c.measureText(x).width <= larg)) return { t, r }; }
  c.font = forte(min);
  return { t: min, r: quebrar(c, texto, larg, nl) };
}
function espacado(c, texto, x, y, vao) { for (const l of texto) { c.fillText(l, x, y); x += c.measureText(l).width + vao; } }
const dataCurta = (iso) => iso.split('-').reverse().join('/');

// ===== Logo: a estrela sentada na poltrona (desenho em 100 x 100) =====
function logo(c, x, y, t, base, estrela) {
  const k = novaTela(400, 400), q = k.getContext('2d'); q.scale(4, 4);
  desenhoLogo(q, base, estrela);
  c.save(); c.imageSmoothingQuality = 'high'; c.drawImage(k, x, y, t, t); c.restore();
}
const vazar = (q, f) => { q.globalCompositeOperation = 'destination-out'; f(); q.globalCompositeOperation = 'source-over'; };
const estrelaEm = (q, x, y, t, giro = 0) => { q.save(); q.translate(x, y); q.rotate(giro); q.scale(t / 24, t / 24); q.translate(-12, -12.2); q.lineJoin = 'round'; };
function desenhoLogo(q, base, est) {
    q.fillStyle = base; q.beginPath(); q.roundRect(5, 46, 22, 42, 11); q.roundRect(73, 46, 22, 42, 11); q.roundRect(12, 68, 76, 20, [4, 4, 10, 10]); q.roundRect(17, 86, 11, 9, [0, 0, 4, 4]); q.roundRect(72, 86, 11, 9, [0, 0, 4, 4]); q.fill();
    vazar(q, () => { estrelaEm(q, 50, 40, 64); q.lineWidth = 6.2; q.stroke(EST); q.fill(EST); q.restore(); });
    vazar(q, () => q.fillRect(27, 40, 46, 27.5));
    estrelaEm(q, 50, 40, 64); q.fillStyle = q.strokeStyle = est; q.lineWidth = 1.8; q.stroke(EST); q.fill(EST); q.restore();
}
function marca(c, x, y, t, base, estrela, centro) {
  c.font = `700 ${t * 0.56}px Unbounded, system-ui, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle';
  const w = t + t * 0.24 + c.measureText('Poltrona').width;
  if (centro) x -= w / 2;
  logo(c, x, y, t, base, estrela); c.fillStyle = base; c.fillText('Poltrona', x + t * 1.24, y + t * 0.6); c.textBaseline = 'alphabetic';
}

// ===== 1. Vitrine =====
function cartao(img, w, h, capaAlt, nome, sub) {
  const t = novaTela(w, h), c = t.getContext('2d');
  caixa(c, 1, 1, w - 2, h - 2, 46); const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(0.5, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,.3)');
  c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.stroke();
  c.save(); caixa(c, 16, 16, w - 32, capaAlt, 34); c.clip(); if (img) cobrir(c, img, 16, 16, w - 32, capaAlt); c.restore();
  if (nome) {
    c.fillStyle = '#fff'; c.textAlign = 'center';
    const { t: tam, r } = encaixar(c, nome, w - 70, 42, 28, 2);
    let y = 16 + capaAlt + (r.length > 1 ? 58 : 80);
    c.font = forte(tam); for (const l of r) { c.fillText(l, w / 2, y); y += tam * 1.16; }
    c.font = letra(500, 29); c.fillStyle = 'rgba(255,255,255,.88)'; c.fillText(sub, w / 2, y + 2);
  }
  return t;
}
// Desenha o cartão em perspectiva, fatia por fatia. O lado "longe" fica menor.
function inclinado(c, t, x, y, w, h, longeEsq) {
  const f = 0.86, fatias = w;
  for (let i = 0; i < fatias; i++) {
    const p = i / fatias, k = longeEsq ? f + (1 - f) * p : 1 - (1 - f) * p, al = h * k;
    c.drawImage(t, p * t.width, 0, t.width / fatias, t.height, x + i, y + (h - al) / 2, 1.6, al);
  }
}
function vitrine(c, d) {
  c.drawImage(borrao(d.capa, 0.34), 0, 0, L, A);
  let g = c.createRadialGradient(L / 2, 1010, 80, L / 2, 1010, 820); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, L, A);
  g = c.createLinearGradient(0, 1300, 0, A); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = g; c.fillRect(0, 0, L, A);
  marca(c, L / 2, 236, 84, '#fff', '#fff', true);
  const lado = (i, x, w, h, esq, esc) => { const im = d.outras[i] || d.capa; const t = cartao(im, 480, 860, 700, '', ''); const q = t.getContext('2d'); q.globalCompositeOperation = 'source-atop'; q.fillStyle = `rgba(0,0,0,${esc})`; q.fillRect(0, 0, 480, 860); inclinado(c, t, x, 880 - h / 2, w, h, esq); };
  lado(2, 28, 300, 700, false, 0.42); lado(3, L - 328, 300, 700, true, 0.42);
  lado(0, 118, 350, 830, false, 0.2); lado(1, L - 468, 350, 830, true, 0.2);
  const w = 590, h = 1052; c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 70; c.shadowOffsetY = 26; caixa(c, (L - w) / 2, 880 - h / 2, w, h, 46);
  c.fillStyle = cor(d.tom.h, d.tom.s * 0.45, 0.22); c.fill(); c.restore();
  c.drawImage(cartao(d.capa, w, h, 837, d.nome, d.sub), (L - w) / 2, 880 - h / 2);
  // barra de vidro
  const y = 1484; caixa(c, 60, y, 960, 156, 78); g = c.createLinearGradient(60, y, 1020, y + 156); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,.26)'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 2; c.stroke();
  if (temPessoa(d)) { retrato(c, d, 82, y + 22, 112, '#fff'); by(c, d, 212, y + 90, 266, 36, '#fff'); }
  else { c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = letra(600, 36); c.fillText('Minha nota', 116, y + 90); }
  caixa(c, 492, y + 20, 508, 116, 58); c.fillStyle = 'rgba(0,0,0,.5)'; c.fill();
  estrelas(c, d.nota, 526, y + 48, 60, 12, '#fff', 'rgba(255,255,255,.26)');
  c.font = forte(40); c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText(d.notaTexto, 974, y + 93);
  c.font = letra(500, 30); c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText(`Assisti em ${dataCurta(d.data)}`, L / 2, 1700);
}
// Foto redonda do perfil. Sem foto, mostra a primeira letra do nome.
function retrato(c, d, x, y, t, tinta, anel = 0) {
  if (anel) { c.beginPath(); c.arc(x + t / 2, y + t / 2, t / 2 + anel, 0, 7); c.fillStyle = tinta; c.fill(); }
  c.save(); c.beginPath(); c.arc(x + t / 2, y + t / 2, t / 2, 0, 7); c.fillStyle = cor(d.tom.h, d.tom.s * 0.7, 0.36); c.fill(); c.clip();
  if (d.foto) cobrir(c, d.foto, x, y, t, t, 0.1);
  else { c.fillStyle = '#fff'; c.font = forte(t * 0.42); c.textAlign = 'center'; c.fillText(d.usuario[0].toUpperCase(), x + t / 2, y + t * 0.65); }
  c.restore();
}
// Escreve "by nome", diminuindo a letra até caber. Devolve a largura usada.
function by(c, d, x, y, larg, tam, tinta, direita) {
  if (!d.usuario) return 0;
  const medir = () => { c.font = letra(400, tam); const a = c.measureText('by ').width; c.font = letra(700, tam); return [a, c.measureText(d.usuario).width]; };
  let [a, b] = medir(); while (a + b > larg && tam > 26) { tam--; [a, b] = medir(); }
  let nome = d.usuario; if (a + b > larg) { nome = quebrar(c, nome, larg - a, 1)[0]; b = c.measureText(nome).width; }
  if (direita) x -= a + b;
  c.textAlign = 'left'; c.fillStyle = tinta; c.fillText(nome, x + a, y); c.globalAlpha = 0.72; c.font = letra(400, tam); c.fillText('by ', x, y); c.globalAlpha = 1;
  return a + b;
}
const temPessoa = (d) => Boolean(d.foto || d.usuario);

// ===== 2. Cartaz =====
function cartaz(c, d) {
  const viva = cor(d.tom.h, Math.max(0.55, d.tom.s), 0.42), tinta = '#111';
  c.fillStyle = '#F4EFE8'; c.fillRect(0, 0, L, A);
  c.beginPath(); c.arc(690, 1232, 420, 0, 7); c.fillStyle = viva; c.fill();
  c.fillStyle = tinta; c.fillRect(1000, 0, 5, 800);
  marca(c, 78, 232, 84, tinta, viva, false); c.fillStyle = tinta; c.fillRect(80, 352, 62, 6);
  if (temPessoa(d)) { retrato(c, d, 872, 228, 92, tinta); by(c, d, 852, 286, 330, 34, tinta, true); }
  const { t, r } = encaixar(c, d.nome, 850, 150, 60, 3); c.font = forte(t); c.textAlign = 'left'; c.fillStyle = tinta;
  let y = 420 + t * 0.78; for (const [i, l] of r.entries()) { c.fillText(l, 74, y); if (i === r.length - 1) { const w = c.measureText(l).width; c.beginPath(); c.arc(74 + w + t * 0.2, y - t * 0.1, t * 0.115, 0, 7); c.fillStyle = viva; c.fill(); } y += t * 1.04; }
  const w = 520, h = 780, x = 438, py = 850; c.save(); c.shadowColor = 'rgba(0,0,0,.42)'; c.shadowBlur = 60; c.shadowOffsetY = 28; c.fillStyle = '#222'; c.fillRect(x, py, w, h); c.restore(); cobrir(c, d.capa, x, py, w, h);
  c.fillStyle = tinta; c.fillRect(80, 1352, 150, 6); c.font = letra(500, 28);
  [d.categoria.toUpperCase(), d.ano, 'VISTO EM', dataCurta(d.data)].filter(Boolean).forEach((s, i) => espacado(c, s, 80, 1412 + i * 46, i === 3 ? 3 : 7));
  estrelas(c, d.nota, 80, 1680, 92, 10, tinta, 'rgba(0,0,0,.16)');
  c.font = forte(92); c.textAlign = 'right'; c.fillStyle = viva; c.fillText(d.notaTexto, 1004, 1762);
}

// ===== 3. Colagem =====
function papel(c, w, h) {
  c.fillStyle = '#1c1b1b'; c.fillRect(0, 0, w, h);
  let s = 7; const ac = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) { // dobras do papel amassado
    const x = ac() * w, y = ac() * h, a = ac() * 6.3, t = 60 + ac() * 260, k = 20 + ac() * 90;
    c.save(); c.translate(x, y); c.rotate(a); const g = c.createLinearGradient(0, -k, 0, k); const f = 0.012 + ac() * 0.03;
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.49, `rgba(255,255,255,${f})`); g.addColorStop(0.51, `rgba(0,0,0,${f * 2.4})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(-t, 0); c.lineTo(0, -k); c.lineTo(t, 0); c.lineTo(0, k); c.fill(); c.restore();
  }
}
function fios(c, lista) { c.strokeStyle = '#EFECE6'; c.lineWidth = 3.5; for (const p of lista) { c.beginPath(); c.moveTo(p[0], p[1]); c.bezierCurveTo(...p.slice(2)); c.stroke(); } }
function colagem(c, d) {
  const viva = cor(d.tom.h, Math.min(0.75, d.tom.s), 0.72), creme = '#EFECE6';
  papel(c, L, A);
  marca(c, L / 2, 214, 78, creme, viva, true);
  fios(c, [[-20, 440, 300, 300, 760, 290, 1100, 372], [-20, 380, 340, 330, 700, 350, 1100, 500], [-20, 520, 360, 380, 760, 380, 1100, 410]]);
  // faixas curvas
  c.save(); c.beginPath(); c.rect(0, 1330, 560, 600); c.clip(); c.strokeStyle = creme; c.lineWidth = 46; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(-420, 2100, 340 + i * 104, 0, 7); c.stroke(); } c.restore();
  // capa
  c.save(); c.translate(712, 1225); c.rotate(0.075); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 60; c.shadowOffsetY = 24; c.fillStyle = creme; c.fillRect(-268, -394, 536, 788); c.shadowColor = 'transparent'; cobrir(c, d.capa, -252, -378, 504, 756); c.restore();
  // título
  const umaOuDuas = encaixar(c, d.nome.toUpperCase(), 940, 132, 96, 2); // três linhas usam letra menor, para não cobrir a capa
  const { t, r } = umaOuDuas.t > 96 ? umaOuDuas : encaixar(c, d.nome.toUpperCase(), 940, 92, 48, 3);
  c.save(); c.translate(80, 560); c.rotate(-0.06); c.font = '600 58px Unbounded, system-ui, sans-serif'; const pw = c.measureText('assisti').width + 76; caixa(c, 0, -76, pw, 108, 54); c.fillStyle = '#1c1b1b'; c.fill(); c.strokeStyle = creme; c.lineWidth = 3.5; c.stroke(); c.fillStyle = creme; c.textAlign = 'left'; c.fillText('assisti', 38, 0); c.restore();
  c.font = forte(t); c.textAlign = 'left'; c.lineJoin = 'round'; c.strokeStyle = '#1c1b1b'; c.lineWidth = 16;
  let y = 600 + t * 0.8; for (const l of r) { c.strokeText(l, 70, y); c.fillStyle = viva; c.fillText(l, 70, y); y += t * 1.02; }
  if (temPessoa(d)) { retrato(c, d, 78, 1010, 168, creme, 7); by(c, d, 74, 1236, 330, 40, creme); }
  // nota gigante, estreita e inclinada
  c.save(); c.translate(52, 1690); c.transform(0.62, 0, -0.17, 1, 0, 0); c.font = forte(430); const nw = c.measureText(d.notaTexto).width; const e = Math.min(1, 1010 / nw); c.scale(e, 1); c.strokeStyle = '#1c1b1b'; c.lineWidth = 44; c.strokeText(d.notaTexto, 0, 0); c.fillStyle = viva; c.fillText(d.notaTexto, 0, 0); c.restore();
  fios(c, [[-20, 1400, 360, 1520, 760, 1480, 1100, 1270], [-20, 1480, 340, 1620, 720, 1560, 1100, 1330]]);
  c.save(); c.translate(0, 0); caixa(c, 560, 1650, 460, 150, 75); c.fillStyle = '#1c1b1b'; c.fill(); c.strokeStyle = creme; c.lineWidth = 3.5; c.stroke(); estrelas(c, d.nota, 598, 1672, 68, 11, creme, 'rgba(239,236,230,.22)'); c.fillStyle = creme; c.font = letra(500, 27); c.textAlign = 'center'; c.fillText(`${d.sub}  ·  ${dataCurta(d.data)}`, 790, 1777); c.restore();
}
// Título sem capa: um cartão simples na cor do app.
function semCapa() {
  const t = novaTela(600, 900), c = t.getContext('2d'), g = c.createLinearGradient(600, 0, 0, 900);
  g.addColorStop(0, '#8E1B3C'); g.addColorStop(1, '#2C1247'); c.fillStyle = g; c.fillRect(0, 0, 600, 900);
  logo(c, 180, 320, 240, 'rgba(255,255,255,.9)', '#FF7086');
  return t;
}
// Ícone do app, usado também na tela inicial do celular.
function icone(t) {
  const k = novaTela(t, t), c = k.getContext('2d'), g = c.createLinearGradient(t, 0, 0, t);
  g.addColorStop(0, '#8E1B3C'); g.addColorStop(0.55, '#4A1238'); g.addColorStop(1, '#2C1247'); c.fillStyle = g; c.fillRect(0, 0, t, t);
  logo(c, t * 0.17, t * 0.16, t * 0.66, '#fff', '#FF7086');
  return k;
}

return {
  L, A, icone, semCapa, corDaCapa,
  estilos: { vitrine: ['Vitrine', vitrine], cartaz: ['Cartaz', cartaz], colagem: ['Colagem', colagem] },
};
})();
