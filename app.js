// POLTRONA — lançamentos e diário pessoal de filmes, séries e animes.
// O código está dividido em partes, na ordem em que aparecem:
// 1. Ajudantes e capas  2. Banco de dados  3. TMDB  4. Casa (lançamentos)  5. Listas
// 6. Busca  7. Ficha (avaliação)  8. Story  9. Perfil  10. Menu, movimento e início
// As cores ficam em outro arquivo: temas.js

// ============ 1. AJUDANTES ============
const $ = (id) => document.getElementById(id);
const CATEGORIAS = { filme: 'Filme', serie: 'Série', anime: 'Anime' };
const ESTRELA = 'M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.8l-6.3 3.4L7 14.1 1.8 9.2l7.1-.9z';

// Cria um elemento da página. Usa sempre texto puro, nunca HTML vindo de fora.
function criar(tag, props = {}, ...filhos) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...filhos.filter((f) => f !== null && f !== undefined));
  return el;
}

let relogioRecado;
function recado(texto) {
  const caixa = $('recado');
  // Se houver uma janela aberta, o recado precisa ficar dentro dela para aparecer.
  const abertas = document.querySelectorAll('dialog[open]');
  (abertas[abertas.length - 1] || document.body).append(caixa);
  caixa.textContent = texto;
  caixa.hidden = false;
  clearTimeout(relogioRecado);
  relogioRecado = setTimeout(() => { caixa.hidden = true; }, 3500);
}

// Data de hoje no horário do aparelho, no formato AAAA-MM-DD.
function hoje() {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}
const dataBonita = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const notaBonita = (n) => String(n).replace('.', ',');

function desenharEstrelas(nota) {
  const fileira = () => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 120 24');
    for (let i = 0; i < 5; i++) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', ESTRELA);
      p.setAttribute('transform', `translate(${i * 24} 0)`);
      svg.append(p);
    }
    return svg;
  };
  const fundo = fileira();
  fundo.classList.add('fundo');
  const cheias = criar('span', { className: 'cheias' }, fileira());
  cheias.style.width = `${nota * 20}%`;
  cheias.style.setProperty('--largura', nota ? `${500 / nota}%` : '0');
  const caixa = criar('span', { className: 'estrelas-caixa' }, fundo, cheias);
  caixa.setAttribute('role', 'img');
  caixa.setAttribute('aria-label', `${notaBonita(nota)} de 5 estrelas`);
  return caixa;
}

// As capas ficam no TMDB, mas o servidor delas às vezes falha. Por isso há três caminhos:
// dois endereços do próprio TMDB e o wsrv.nl, um serviço gratuito que repassa imagens.
const CAMINHOS_CAPA = [
  (resto) => `https://image.tmdb.org${resto}`,
  (resto) => `https://wsrv.nl/?url=image.tmdb.org${resto}`,
  (resto) => `https://media.themoviedb.org${resto}`,
];
// O último caminho que funcionou é tentado primeiro, inclusive na próxima vez que o app abrir.
let caminhoBom = Number(localStorage.getItem('caminho-capas')) % CAMINHOS_CAPA.length || 0;
function lembrarCaminho(qual) {
  if (qual === caminhoBom) return;
  caminhoBom = qual;
  localStorage.setItem('caminho-capas', qual);
}

function tentarImagem(img, url, limite) {
  return new Promise((ok) => {
    const fim = (deuCerto) => { clearTimeout(alarme); img.onload = img.onerror = null; ok(deuCerto); };
    const alarme = setTimeout(() => fim(false), limite);
    img.onload = () => fim(true);
    img.onerror = () => fim(false);
    img.src = url;
  });
}
// Corrida: começa por um caminho e, se ele demorar ou falhar, chama o próximo sem esperar. Vale o primeiro que chegar.
function buscarImagem(caminho, tamanho, paciencia) {
  return new Promise((ok) => {
    const deDentro = caminho.startsWith('data:');
    const ordem = deDentro ? [0] : [0, 1, 2].map((i) => (caminhoBom + i) % CAMINHOS_CAPA.length);
    const abertas = new Set();
    let acabou = false;
    const terminar = (img) => {
      acabou = true;
      clearInterval(relogio);
      for (const outra of abertas) if (outra !== img) { outra.onload = outra.onerror = null; outra.src = ''; }
      ok(img);
    };
    const lancar = () => {
      if (acabou || !ordem.length) return;
      const qual = ordem.shift();
      const img = new Image();
      img.crossOrigin = 'anonymous'; // sem isto o navegador não deixa usar a capa no story
      abertas.add(img);
      const perdeu = () => {
        if (acabou || !abertas.delete(img)) return;
        if (ordem.length) lancar(); else if (!abertas.size) terminar(null);
      };
      img.onload = () => { if (!acabou) { if (!deDentro) lembrarCaminho(qual); terminar(img); } };
      img.onerror = perdeu;
      setTimeout(perdeu, 15000);
      img.src = deDentro ? caminho : CAMINHOS_CAPA[qual](`/t/p/${tamanho}${caminho}`);
    };
    const relogio = setInterval(lancar, paciencia);
    lancar();
  });
}

// Ao abrir o app, descobre qual caminho está mais rápido, para a primeira busca já sair certa.
const CAPA_EXEMPLO = '/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg';
const escolherCaminho = () => buscarImagem(`${CAPA_EXEMPLO}`, 'w92', 400);

// Só busca a capa quando ela está chegando perto da tela.
const vigia = new IntersectionObserver((itens) => {
  for (const { isIntersecting, target } of itens) {
    if (!isIntersecting) continue;
    vigia.unobserve(target);
    target.buscarCapa();
  }
}, { rootMargin: '300px' });

const imagensProntas = new Map(); // imagens nítidas já baixadas: reaparecem na hora
const telaFina = devicePixelRatio >= 2; // celular precisa de imagem maior que um monitor comum
const TAMANHOS = {
  capa: ['w92', telaFina ? 'w342' : 'w185'],
  deitada: ['w300', telaFina ? 'w780' : 'w300'],
  grande: ['w300', telaFina ? 'w1280' : 'w780'],
  grandeEmPe: ['w185', telaFina ? 'w780' : 'w500'],
};

// O nome aparece na hora. Por cima dele vem uma versão leve e, em seguida, a nítida.
function desenharImagem(caminho, nome, tipo) {
  const caixa = criar('span', { className: `capa ${tipo === 'deitada' ? 'deitada' : ''}` }, criar('span', { textContent: caminho ? nome : `${nome} (sem capa)` }));
  if (!caminho) return caixa;
  const [leve, nitido] = TAMANHOS[tipo];
  const chave = nitido + caminho;
  const por = (img, classe) => { img.alt = ''; img.className = classe; caixa.querySelector('img')?.remove(); caixa.append(img); };
  if (imagensProntas.has(chave)) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imagensProntas.get(chave);
    por(img, '');
    return caixa;
  }
  let falhas = 0;
  caixa.buscarCapa = async () => {
    const previa = await buscarImagem(caminho, leve, 500);
    if (!previa) {
      falhas++;
      if (falhas < 8) setTimeout(() => { if (caixa.isConnected) caixa.buscarCapa(); }, 3000);
      return;
    }
    por(previa, leve === nitido ? '' : 'previa');
    const nitida = leve === nitido ? previa : await buscarImagem(caminho, nitido, 2500);
    if (!nitida) return;
    imagensProntas.set(chave, nitida.src);
    por(nitida, '');
  };
  vigia.observe(caixa);
  return caixa;
}

// Botão do Perfil: diz qual caminho das capas funciona neste aparelho.
async function testarCapas() {
  const aviso = $('aviso-capas');
  aviso.textContent = 'Testando, pode levar uns 20 segundos…';
  const exemplo = `/t/p/w185${CAPA_EXEMPLO}`;
  const nomes = ['TMDB 1', 'Reserva', 'TMDB 2'];
  const partes = [];
  for (let i = 0; i < CAMINHOS_CAPA.length; i++) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const inicio = performance.now();
    const deu = await tentarImagem(img, CAMINHOS_CAPA[i](exemplo) + (nomes[i] === 'Reserva' ? '&' : '?') + `n=${Date.now()}`, 8000);
    partes.push(`${nomes[i]}: ${deu ? 'ok' : 'falhou'} em ${((performance.now() - inicio) / 1000).toFixed(1).replace('.', ',')}s`);
  }
  const navegador = /Edg\//.test(navigator.userAgent) ? 'Edge' : /Chrome\//.test(navigator.userAgent) ? 'Chrome' : /Safari\//.test(navigator.userAgent) ? 'Safari' : 'outro';
  aviso.textContent = `${partes.join('; ')}. Navegador: ${navegador}, ${location.protocol}`;
}

// ============ 2. BANCO DE DADOS (IndexedDB, dentro do próprio aparelho) ============
const banco = new Promise((ok, erro) => {
  const pedido = indexedDB.open('poltrona', 1);
  pedido.onupgradeneeded = () => pedido.result.createObjectStore('titulos', { keyPath: 'id' });
  pedido.onsuccess = () => ok(pedido.result);
  pedido.onerror = () => erro(pedido.error);
});

async function noBanco(modo, acao) {
  const db = await banco;
  return new Promise((ok, erro) => {
    const transacao = db.transaction('titulos', modo);
    const pedido = acao(transacao.objectStore('titulos'));
    transacao.oncomplete = () => ok(pedido?.result);
    transacao.onerror = transacao.onabort = () => erro(transacao.error);
  });
}

let titulos = new Map(); // cópia em memória, para as telas abrirem rápido

async function carregar() {
  const todos = await noBanco('readonly', (t) => t.getAll());
  titulos = new Map(todos.map((t) => [t.id, t]));
}
async function guardar(titulo) {
  await noBanco('readwrite', (t) => t.put(titulo));
  titulos.set(titulo.id, titulo);
  mostrarListas();
}
async function apagar(id) {
  await noBanco('readwrite', (t) => t.delete(id));
  titulos.delete(id);
  mostrarListas();
}

// ============ 3. TMDB (catálogo de filmes e séries) ============
async function tmdb(caminho, parametros = {}, chave = localStorage.getItem('chave-tmdb')) {
  if (!chave) throw new Error('Cole sua chave do TMDB em Perfil para poder buscar.');
  const url = new URL(`https://api.themoviedb.org/3${caminho}`);
  for (const [nome, valor] of Object.entries(parametros)) url.searchParams.set(nome, valor);
  const opcoes = {};
  // O TMDB oferece dois tipos de chave: uma curta e um "token" bem longo. As duas funcionam.
  if (chave.length > 40) opcoes.headers = { Authorization: `Bearer ${chave}` };
  else url.searchParams.set('api_key', chave);

  let resposta;
  for (let tentativa = 1; !resposta; tentativa++) {
    const relogio = new AbortController();
    const alarme = setTimeout(() => relogio.abort(), 12000);
    try { resposta = await fetch(url, { ...opcoes, signal: relogio.signal }); }
    catch (erro) {
      if (self !== top || !['file:', 'http:', 'https:'].includes(location.protocol)) {
        throw new Error('Aqui dentro a conexão é bloqueada. Baixe o arquivo e abra pelo Chrome, na pasta Downloads.');
      }
      if (!navigator.onLine) throw new Error('O aparelho está sem internet.');
      if (tentativa === 3) throw new Error(`O TMDB não respondeu depois de 3 tentativas. Desligue bloqueador de anúncios e VPN e tente de novo. (código: ${location.protocol} ${erro.name})`);
      await new Promise((ok) => setTimeout(ok, 800 * tentativa));
    } finally { clearTimeout(alarme); }
  }
  if (resposta.status === 401) throw new Error('O TMDB não aceitou a chave. Confira em Perfil.');
  if (!resposta.ok) throw new Error('O TMDB não respondeu direito. Tente de novo em instantes.');
  return resposta.json();
}

// Transforma o formato do TMDB no formato deste app.
function converter(item) {
  const ehFilme = item.media_type === 'movie';
  // Palpite: animação feita em japonês é anime. Dá para corrigir na ficha.
  const ehAnime = item.genre_ids?.includes(16) && item.original_language === 'ja';
  return {
    id: `${item.media_type}-${item.id}`,
    nome: item.title || item.name || 'Sem nome',
    ano: (item.release_date || item.first_air_date || '').slice(0, 4),
    capa: item.poster_path || '',
    fundo: item.backdrop_path || '',
    sinopse: item.overview || '',
    categoria: ehAnime ? 'anime' : ehFilme ? 'filme' : 'serie',
  };
}

// Guarda respostas no aparelho por um tempo, para a tela abrir na hora na próxima vez.
function lerGuardado(nome) {
  try { return JSON.parse(localStorage.getItem(nome)); } catch { return null; }
}
function guardarResposta(nome, dados) {
  try { localStorage.setItem(nome, JSON.stringify({ quando: Date.now(), dados })); } catch { /* sem espaço: só não guarda */ }
}

// ============ 4. CASA (lançamentos) ============
function diasAtras(dias) {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

// Cada fileira da casa é um pedido ao TMDB. Para criar outra, copie um bloco e mude os filtros.
const FILEIRAS = [
  { id: 'cinema', nome: 'Nos cinemas', etiqueta: 'No cinema', tipo: 'movie', formato: 'capa',
    caminho: '/movie/now_playing', filtros: () => ({ region: 'BR' }) },
  { id: 'streaming', nome: 'Novos no streaming', etiqueta: 'No streaming', tipo: 'movie', formato: 'deitada',
    caminho: '/discover/movie', filtros: () => ({ watch_region: 'BR', with_watch_monetization_types: 'flatrate', sort_by: 'popularity.desc', 'primary_release_date.gte': diasAtras(240), 'primary_release_date.lte': hoje() }) },
  { id: 'series', nome: 'Séries que estrearam', etiqueta: 'Série nova', tipo: 'tv', formato: 'capa',
    caminho: '/discover/tv', filtros: () => ({ watch_region: 'BR', with_watch_monetization_types: 'flatrate', sort_by: 'popularity.desc', without_genres: '16,10763,10764,10766,10767', 'first_air_date.gte': diasAtras(180), 'first_air_date.lte': hoje() }) },
  { id: 'populares', nome: 'Animes populares para avaliar', etiqueta: 'Anime popular', tipo: 'tv', formato: 'capa', paginas: 2,
    caminho: '/discover/tv', filtros: () => ({ with_genres: '16', with_original_language: 'ja', sort_by: 'vote_count.desc' }) },
  { id: 'animes', nome: 'Animes com episódio novo', etiqueta: 'Anime', tipo: 'tv', formato: 'deitada',
    caminho: '/discover/tv', filtros: () => ({ with_genres: '16', with_original_language: 'ja', sort_by: 'popularity.desc', 'air_date.gte': diasAtras(30), 'air_date.lte': hoje() }) },
];
const VALIDADE_CASA = 3 * 60 * 60 * 1000; // 3 horas
let casa = {}; // { cinema: [títulos], streaming: [...], ... }

async function carregarCasa(forcar = false) {
  let guardada = lerGuardado('casa');
  if (guardada && FILEIRAS.some((f) => !guardada.dados[f.id])) guardada = null; // versão antiga, sem alguma fileira
  if (guardada && !Object.keys(casa).length) { casa = guardada.dados; mostrarCasa(); }
  if (!forcar && guardada && Date.now() - guardada.quando < VALIDADE_CASA) return;
  if (!localStorage.getItem('chave-tmdb')) { mostrarCasa('Falta só a chave do TMDB para os lançamentos aparecerem.', 'Colocar a chave', abrirConexao); return; }
  if (!Object.keys(casa).length) mostrarCasa('Buscando os lançamentos…');

  const respostas = await Promise.allSettled(FILEIRAS.map(async (f) => {
    const paginas = await Promise.all(Array.from({ length: f.paginas || 1 }, (_, i) =>
      tmdb(f.caminho, { language: 'pt-BR', include_adult: 'false', page: i + 1, ...f.filtros() })));
    const unicos = new Map(paginas.flatMap((p) => p.results).map((r) => [r.id, r]));
    return { results: [...unicos.values()] };
  }));
  const nova = {};
  respostas.forEach((r, i) => {
    const f = FILEIRAS[i];
    if (r.status !== 'fulfilled') { if (casa[f.id]) nova[f.id] = casa[f.id]; return; }
    nova[f.id] = r.value.results.filter((x) => x.poster_path).slice(0, 18 * (f.paginas || 1)).map((x) => converter({ ...x, media_type: f.tipo }));
  });
  if (!Object.values(nova).some((lista) => lista.length)) {
    const erro = respostas.find((r) => r.status === 'rejected')?.reason;
    mostrarCasa(erro?.message || 'Não achei lançamentos agora.', 'Tentar de novo', () => carregarCasa(true));
    return;
  }
  casa = nova;
  if (respostas.every((r) => r.status === 'fulfilled')) guardarResposta('casa', casa);
  mostrarCasa();
}

// O que você já avaliou não aparece na casa: fica só na estrela.
const naCasa = (id) => (casa[id] || []).filter((t) => titulos.get(t.id)?.situacao !== 'visto');

function mostrarCasa(aviso, rotulo, acao) {
  const temCasa = Object.values(casa).some((l) => l.length);
  if (!temCasa) {
    $('vitrine').replaceChildren();
    const botao = rotulo ? criar('button', { type: 'button', className: 'botao principal mexe', textContent: rotulo, onclick: acao }) : null;
    $('trilhos').replaceChildren(criar('div', { className: 'falhou' }, criar('h1', { textContent: 'Poltrona' }), criar('p', { textContent: aviso || '' }), botao));
    return;
  }
  mostrarVitrine();
  const posicoes = Object.fromEntries([...document.querySelectorAll('.trilho')].map((t) => [t.dataset.fileira, t.scrollLeft]));
  $('trilhos').replaceChildren(...FILEIRAS.filter((f) => naCasa(f.id).length).map(desenharFileira));
  for (const t of document.querySelectorAll('.trilho')) t.scrollLeft = posicoes[t.dataset.fileira] || 0;
}

let destaqueAtual = 0;
// Destaques do topo: um de cada fileira, e mais um do cinema.
function mostrarVitrine() {
  const vistos = new Set();
  const escolhidos = [];
  for (const f of [0, 1, 2, FILEIRAS.length - 1, 0]) {
    const t = naCasa(FILEIRAS[f].id).filter((x) => x.fundo && !vistos.has(x.id))[0];
    if (t) { vistos.add(t.id); escolhidos.push([t, FILEIRAS[f].etiqueta]); }
  }
  const larga = matchMedia('(min-width: 700px)').matches;
  const passador = criar('div', { className: 'passador' }, ...escolhidos.map(([t, etiqueta]) => {
    const avaliar = criar('button', { type: 'button', className: 'botao principal mexe', textContent: 'Avaliar' });
    avaliar.onclick = () => abrirFicha(t);
    const artigo = criar('article', { className: 'destaque' },
      larga ? desenharImagem(t.fundo, t.nome, 'grande') : desenharImagem(t.capa, t.nome, 'grandeEmPe'),
      criar('div', {},
        criar('span', { className: 'etiqueta', textContent: etiqueta }),
        criar('h2', { textContent: t.nome }),
        criar('p', { textContent: [CATEGORIAS[t.categoria], t.ano].filter(Boolean).join(', ') }),
        criar('div', { className: 'linha-botoes' }, avaliar, botaoGuardar(t))));
    artigo.dataset.id = t.id;
    return artigo;
  }));
  const irPraDestaque = (i) => passador.scrollTo({ left: ((i + escolhidos.length) % escolhidos.length) * passador.clientWidth, behavior: $('movimento').checked ? 'smooth' : 'auto' });
  const qualDestaque = () => Math.round(passador.scrollLeft / (passador.clientWidth || 1));
  const pontos = criar('div', { className: 'pontos' }, ...escolhidos.map(([t], i) => {
    const b = criar('button', { type: 'button', onclick: () => irPraDestaque(i) });
    b.setAttribute('aria-label', `Ver ${t.nome}`);
    return b;
  }));
  const seta = (texto, rotulo, lado) => {
    const b = criar('button', { type: 'button', className: 'mexe', textContent: texto, onclick: () => irPraDestaque(qualDestaque() + lado) });
    b.setAttribute('aria-label', rotulo);
    return b;
  };
  const marcar = () => {
    destaqueAtual = qualDestaque();
    [...pontos.children].forEach((p, i) => p.classList.toggle('aceso', i === destaqueAtual));
    usarCorDoFilme(escolhidos[destaqueAtual]?.[0]);
  };
  passador.onscroll = () => { if (qualDestaque() !== destaqueAtual) marcar(); };
  // No computador também dá para arrastar com o mouse.
  let inicio = null;
  passador.onpointerdown = (e) => { if (e.pointerType === 'mouse' && !e.target.closest('button')) { inicio = e.clientX; e.preventDefault(); } };
  passador.onpointerup = passador.onpointerleave = (e) => {
    if (inicio === null) return;
    const andou = e.clientX - inicio;
    inicio = null;
    if (Math.abs(andou) > 50) irPraDestaque(qualDestaque() + (andou < 0 ? 1 : -1));
  };
  const antes = Math.min(destaqueAtual, escolhidos.length - 1);
  $('vitrine').replaceChildren(passador, pontos, criar('div', { className: 'setas' }, seta('‹', 'Destaque anterior', -1), seta('›', 'Próximo destaque', 1)));
  passador.scrollLeft = antes * passador.clientWidth;
  marcar();
}

const ICONE_MARCADOR = 'M6 4h12v16.5l-6-4.5-6 4.5z';
function botaoGuardar(t) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const desenho = document.createElementNS(ns, 'path');
  desenho.setAttribute('d', ICONE_MARCADOR);
  svg.append(desenho);
  const botao = criar('button', { type: 'button', className: 'botao guardar mexe' }, svg);
  const pintar = () => {
    const guardado = titulos.get(t.id)?.situacao === 'quero';
    botao.setAttribute('aria-pressed', guardado);
    botao.setAttribute('aria-label', guardado ? 'Tirar de Quero ver' : 'Guardar em Quero ver');
  };
  botao.onclick = async () => { await alternarQuero(t); pintar(); };
  pintar();
  return botao;
}

function desenharFileira(f) {
  const trilho = criar('ul', { className: `trilho ${f.formato === 'deitada' ? 'deitado' : ''}` }, ...naCasa(f.id).map((t) => cartao(t, f.formato)));
  trilho.dataset.fileira = f.id;
  const seta = (texto, rotulo, lado) => {
    const b = criar('button', { type: 'button', className: 'mexe', textContent: texto });
    b.setAttribute('aria-label', `${rotulo}: ${f.nome}`);
    b.onclick = () => trilho.scrollBy({ left: lado * trilho.clientWidth * 0.8, behavior: 'smooth' });
    return b;
  };
  return criar('section', { className: 'fileira' },
    criar('header', {}, criar('h2', { textContent: f.nome }), seta('‹', 'Voltar', -1), seta('›', 'Avançar', 1)), trilho);
}

// ============ 5. LISTAS ============
const filtroAtual = { visto: 'todos', quero: 'todos' };

function montarFiltros() {
  for (const area of document.querySelectorAll('.filtros')) {
    const lista = area.dataset.lista;
    for (const [valor, rotulo] of [['todos', 'Tudo'], ['filme', 'Filmes'], ['serie', 'Séries'], ['anime', 'Animes']]) {
      const botao = criar('button', { type: 'button', className: 'mexe' }, rotulo, criar('b'));
      botao.dataset.filtro = valor;
      botao.setAttribute('aria-pressed', valor === 'todos');
      botao.onclick = () => {
        filtroAtual[lista] = valor;
        for (const b of area.children) b.setAttribute('aria-pressed', b === botao);
        mostrarListas();
      };
      area.append(botao);
    }
  }
}

const daLista = (situacao) => [...titulos.values()].filter((t) => t.situacao === situacao);
const filtrar = (lista, filtro) => lista.filter((t) => filtro === 'todos' || t.categoria === filtro);
const resumo = (t) => [CATEGORIAS[t.categoria], t.ano].filter(Boolean).join(', ');
const vazio = (texto) => criar('li', { className: 'vazio', textContent: texto });

// Cartão usado em todas as telas. Se o título já foi avaliado, mostra as estrelas.
function cartao(titulo, formato = 'capa') {
  const minha = titulos.get(titulo.id)?.nota;
  const botao = criar('button', { type: 'button', className: 'carta mexe' },
    formato === 'deitada' && titulo.fundo ? desenharImagem(titulo.fundo, titulo.nome, 'deitada') : desenharImagem(titulo.capa, titulo.nome, formato === 'deitada' ? 'deitada' : 'capa'),
    criar('strong', { textContent: titulo.nome }),
    minha ? desenharEstrelas(minha) : criar('small', { textContent: resumo(titulo) }));
  botao.onclick = () => abrirFicha(titulo);
  const item = criar('li', {}, botao);
  item.dataset.id = titulo.id;
  return item;
}

function mostrarListas() {
  const vistos = daLista('visto').sort((a, b) => b.data.localeCompare(a.data) || b.salvoEm - a.salvoEm);
  const quero = daLista('quero').sort((a, b) => b.salvoEm - a.salvoEm);
  for (const area of document.querySelectorAll('.filtros')) {
    const lista = area.dataset.lista === 'visto' ? vistos : quero;
    area.hidden = !lista.length;
    for (const b of area.children) b.lastChild.textContent = filtrar(lista, b.dataset.filtro).length;
  }
  const encher = (id, lista, filtro, semNada) => {
    const itens = filtrar(lista, filtro);
    $(id).replaceChildren(...(itens.length ? itens.map((t) => cartao(t)) : [vazio(lista.length ? 'Nada nesta categoria ainda.' : semNada)]));
  };
  encher('lista-visto', vistos, filtroAtual.visto, 'Você ainda não avaliou nada. Abra um título na casa ou na lupa e toque nas estrelas.');
  encher('lista-quero', quero, filtroAtual.quero, 'Nada guardado ainda. Toque no marcador de um título para lembrar dele depois.');
}

// Depois de avaliar, atualiza só os cartões daquele título, sem redesenhar a tela.
function atualizarCartoes(id) {
  for (const item of document.querySelectorAll('#resultados li')) {
    if (item.dataset.id !== id) continue;
    const t = ultimosAchados.find((x) => x.id === id);
    const botao = item.firstChild;
    const minha = titulos.get(id)?.nota;
    botao.lastChild.replaceWith(minha ? desenharEstrelas(minha) : criar('small', { textContent: t ? resumo(t) : '' }));
  }
}

// ============ 6. BUSCA ============
let numeroBusca = 0;
let relogioBusca;
let ultimosAchados = [];
const buscasFeitas = new Map(); // repetir uma busca é instantâneo

async function buscar() {
  clearTimeout(relogioBusca);
  const texto = $('campo-busca').value.trim();
  const minha = ++numeroBusca; // se outra busca começar depois, esta é ignorada
  const chave = texto.toLowerCase();
  if (!buscasFeitas.has(chave)) $('aviso-busca').textContent = texto ? 'Buscando…' : '';
  try {
    if (!buscasFeitas.has(chave)) {
      const dados = texto
        ? await tmdb('/search/multi', { query: texto, language: 'pt-BR', include_adult: 'false' })
        : await tmdb('/trending/all/week', { language: 'pt-BR' }); // campo vazio: mostra o que está em alta
      buscasFeitas.set(chave, dados.results.filter((r) => r.media_type === 'movie' || r.media_type === 'tv').map(converter));
    }
    if (minha !== numeroBusca) return;
    ultimosAchados = buscasFeitas.get(chave);
    $('aviso-busca').textContent = !ultimosAchados.length ? 'Não achei nada. Tente o nome original ou só uma parte dele.' : texto ? '' : 'Em alta nesta semana';
    $('resultados').replaceChildren(...ultimosAchados.map((t) => cartao(t)));
  } catch (e) {
    if (minha !== numeroBusca) return;
    $('resultados').replaceChildren();
    $('aviso-busca').textContent = e.message;
  }
}

// ============ 7. FICHA (onde você avalia) ============
let aberto = null; // título que está na ficha
let nota = 0;

function mudarNota(valor) {
  nota = Math.min(5, Math.max(0, valor));
  $('estrelas').replaceChildren(desenharEstrelas(nota));
  $('estrelas').setAttribute('aria-valuenow', nota);
  $('estrelas').setAttribute('aria-valuetext', `${notaBonita(nota)} estrelas`);
  $('nota-texto').textContent = nota ? `Sua nota: ${notaBonita(nota)}` : 'Toque nas estrelas para avaliar';
}

function pintarFicha() {
  const visto = aberto.situacao === 'visto';
  $('abrir-story').hidden = !visto;
  $('salvar-quero').hidden = visto;
  $('salvar-quero').setAttribute('aria-pressed', aberto.situacao === 'quero');
  $('salvar-quero').setAttribute('aria-label', aberto.situacao === 'quero' ? 'Tirar de Quero ver' : 'Guardar em Quero ver');
  $('linha-data').hidden = !visto;
  $('remover').hidden = !visto;
  $('remover').dataset.certeza = '';
  $('remover').textContent = 'Remover minha avaliação';
  $('ficha-categoria').replaceChildren(criar('span', { textContent: 'Categoria' }), ...Object.entries(CATEGORIAS).map(([valor, rotulo]) => {
    const botao = criar('button', { type: 'button', className: 'mexe', textContent: rotulo });
    botao.setAttribute('aria-pressed', aberto.categoria === valor);
    botao.onclick = async () => {
      aberto.categoria = valor;
      if (aberto.situacao) await gravar({ ...aberto });
      pintarFicha();
    };
    return botao;
  }));
}

function abrirFicha(titulo) {
  aberto = { ...titulo, ...titulos.get(titulo.id), fundo: titulo.fundo || titulos.get(titulo.id)?.fundo || '' };
  $('ficha-titulo').textContent = aberto.nome;
  $('ficha-ano').textContent = aberto.ano;
  $('ficha-onde').hidden = true;
  $('ficha-fundo').replaceChildren(...(aberto.fundo ? [desenharImagem(aberto.fundo, aberto.nome, 'grande')] : []));
  $('ficha-capa').replaceChildren(desenharImagem(aberto.capa, aberto.nome, 'capa'));
  $('ficha-sinopse').textContent = aberto.sinopse;
  $('data-visto').value = aberto.data || hoje();
  $('data-visto').max = hoje();
  mudarNota(aberto.nota || 0);
  pintarFicha();
  $('ficha').showModal();
  $('ficha').scrollTop = 0;
  completarFicha(aberto);
}

// Extras que chegam depois: onde assistir e, se faltar, a sinopse em inglês.
async function completarFicha(titulo) {
  const [tipo, numero] = titulo.id.split('-');
  tmdb(`/${tipo}/${numero}/watch/providers`).then((dados) => {
    const nomes = (dados.results?.BR?.flatrate || []).map((p) => p.provider_name).slice(0, 3);
    if (aberto?.id !== titulo.id || !nomes.length) return;
    $('ficha-onde').textContent = nomes.join(', ');
    $('ficha-onde').hidden = false;
  }).catch(() => {});
  if (titulo.sinopse) return;
  tmdb(`/${tipo}/${numero}`, { language: 'en-US' }).then((dados) => {
    if (dados.overview && aberto?.id === titulo.id) $('ficha-sinopse').textContent = `${dados.overview} (sem tradução no TMDB)`;
  }).catch(() => {});
}

async function gravar(novo) {
  try { await guardar(novo); }
  catch { recado('Não consegui salvar neste aparelho.'); return false; }
  if (aberto?.id === novo.id) aberto = novo;
  atualizarCartoes(novo.id);
  navigator.storage?.persist?.(); // pede ao aparelho para não apagar os dados
  return true;
}

// Soltou o dedo das estrelas, está salvo. Não existe botão de salvar.
async function salvarNota() {
  if (!nota) return;
  const nova = !aberto.nota;
  const { comentario, ...resto } = aberto; // versões antigas do app tinham comentário
  if (await gravar({ ...resto, situacao: 'visto', nota, data: $('data-visto').value || hoje(), salvoEm: nova ? Date.now() : aberto.salvoEm })) {
    pintarFicha();
    recado(nova ? 'Avaliação salva' : 'Nota atualizada');
  }
}

async function alternarQuero(t) {
  const atual = titulos.get(t.id);
  if (atual?.situacao === 'visto') { recado('Este você já avaliou.'); return; }
  try {
    if (atual) { await apagar(t.id); recado('Removido'); }
    else { await guardar({ ...t, situacao: 'quero', salvoEm: Date.now() }); recado('Salvo'); }
  } catch { recado('Não consegui salvar neste aparelho.'); }
}

function ligarFicha() {
  const area = $('estrelas');
  const notaDoDedo = (e) => {
    const r = area.getBoundingClientRect();
    mudarNota(Math.max(0.5, Math.ceil(((e.clientX - r.left) / r.width) * 10) / 2));
  };
  area.onpointerdown = (e) => { area.setPointerCapture(e.pointerId); notaDoDedo(e); };
  area.onpointermove = (e) => { if (area.hasPointerCapture(e.pointerId)) notaDoDedo(e); };
  area.onpointerup = salvarNota;
  area.onpointercancel = () => mudarNota(aberto.nota || 0);
  area.onkeydown = (e) => {
    const passo = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key];
    if (passo) { e.preventDefault(); mudarNota(Math.max(0.5, nota + passo)); salvarNota(); }
  };
  $('data-visto').onchange = () => { if (aberto.situacao === 'visto' && $('data-visto').value) gravar({ ...aberto, data: $('data-visto').value }); };
  $('salvar-quero').onclick = async () => {
    await alternarQuero({ ...aberto, situacao: undefined });
    aberto.situacao = titulos.get(aberto.id)?.situacao;
    pintarFicha();
  };
  $('remover').onclick = async () => {
    if ($('remover').dataset.certeza !== 'sim') { // o primeiro toque só pergunta
      $('remover').dataset.certeza = 'sim';
      $('remover').textContent = 'Toque de novo para apagar a nota';
      return;
    }
    const { id } = aberto;
    try { await apagar(id); atualizarCartoes(id); $('ficha').close(); recado('Avaliação removida'); }
    catch { recado('Não consegui remover.'); }
  };
  $('abrir-story').onclick = abrirStory;
  // A nota ou o marcador podem ter mudado: a casa se atualiza quando a ficha fecha.
  $('ficha').onclose = () => { aberto = null; if (Object.keys(casa).length) mostrarCasa(); };
}

// ============ 8. STORY (imagem de 1080 x 1920) ============
let imagemStory = null;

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

async function desenharStory(t) {
  const L = 1080, A = 1920, MEIO = L / 2;
  const tela = criar('canvas', { width: L, height: A });
  const ctx = tela.getContext('2d');
  const cor = coresAtuais; // o story usa as mesmas cores do app
  const fonte = (peso, corpo) => `${peso} ${corpo}px Unbounded, system-ui, sans-serif`;
  await document.fonts.load(fonte(800, 64)).catch(() => {});
  const capa = t.capa ? await buscarImagem(t.capa, 'w780', 3000) : null;
  const bloco = (x, y, w, h, raio) => {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, raio); else ctx.rect(x, y, w, h);
  };

  ctx.fillStyle = cor.fundo;
  ctx.fillRect(0, 0, L, A);
  for (const [lx, ly, tinta] of [[L, 0, cor.luz1], [0, A, cor.luz2]]) { // as mesmas luzes do app
    const degrade = ctx.createRadialGradient(lx, ly, 0, lx, ly, 1500);
    degrade.addColorStop(0, tinta);
    degrade.addColorStop(1, `${tinta}00`);
    ctx.fillStyle = degrade;
    ctx.fillRect(0, 0, L, A);
  }

  // Dois cartões inclinados atrás da capa, um de cada cor.
  const capaL = 700, capaA = 1050, topo = 220, x = MEIO - capaL / 2;
  for (const [giro, tinta] of [[-8, 'rgba(255, 255, 255, 0.22)'], [7, cor.destaque]]) {
    ctx.save();
    ctx.translate(MEIO, topo + capaA / 2);
    ctx.rotate((giro * Math.PI) / 180);
    bloco(-capaL / 2, -capaA / 2, capaL, capaA, 44);
    ctx.fillStyle = tinta;
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  bloco(x, topo, capaL, capaA, 44);
  ctx.fillStyle = cor.painel;
  ctx.fill();
  ctx.clip();
  if (capa) {
    const escala = Math.max(capaL / capa.width, capaA / capa.height);
    const w = capa.width * escala, h = capa.height * escala;
    ctx.drawImage(capa, MEIO - w / 2, topo + (capaA - h) / 2, w, h);
  }
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = cor.texto;
  ctx.font = fonte(800, 62);
  let y = topo + capaA + 110;
  for (const linha of quebrar(ctx, t.nome, 900, 2)) { ctx.fillText(linha, MEIO, y); y += 78; }
  ctx.font = '400 36px system-ui, sans-serif';
  ctx.fillText(resumo(t), MEIO, y + 6);
  y += 84;

  const tamanho = 116, inicio = MEIO - (tamanho * 5) / 2;
  const fileira = (tinta) => {
    ctx.fillStyle = tinta;
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.translate(inicio + i * tamanho, y);
      ctx.scale(tamanho / 24, tamanho / 24);
      ctx.fill(new Path2D(ESTRELA));
      ctx.restore();
    }
  };
  fileira(cor.linha);
  ctx.beginPath();
  ctx.rect(inicio, y, tamanho * t.nota, tamanho);
  ctx.clip();
  fileira(cor.destaque);

  return new Promise((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error('imagem vazia'))), 'image/png'));
}

async function abrirStory() {
  $('compartilhar').disabled = true;
  $('story-previa').removeAttribute('src');
  $('story').showModal();
  try {
    imagemStory = new File([await desenharStory(aberto)], 'minha-avaliacao.png', { type: 'image/png' });
    $('story-previa').src = URL.createObjectURL(imagemStory);
    $('compartilhar').disabled = false;
  } catch { recado('Não consegui criar a imagem. Tente de novo.'); }
}

function baixar(arquivo) {
  const link = criar('a', { href: URL.createObjectURL(arquivo), download: arquivo.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

// Abre a folha de compartilhar do iPhone. No computador, baixa o arquivo.
async function compartilhar(arquivo) {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; } // a pessoa desistiu
  }
  baixar(arquivo);
  return true;
}

// ============ 9. PERFIL: FOTO, NOME, CORES E BACKUP ============
let perfil = { nome: '', foto: '', ...lerGuardado('perfil') };

function guardarPerfil(mudanca) {
  perfil = { ...perfil, ...mudanca };
  try { localStorage.setItem('perfil', JSON.stringify(perfil)); } catch { recado('Não consegui salvar o perfil neste aparelho.'); }
  mostrarPerfil();
}
function mostrarPerfil() {
  if (document.activeElement !== $('campo-nome')) $('campo-nome').value = perfil.nome;
  const foto = (classe) => criar('img', { src: perfil.foto, alt: '', className: classe });
  $('foto-perfil').replaceChildren(perfil.foto ? foto('') : (perfil.nome.trim()[0] || '?').toUpperCase());
  const aba = document.querySelector('#menu [data-tela=perfil]');
  aba.querySelector('.mini-foto')?.remove();
  aba.querySelector('svg').style.display = perfil.foto ? 'none' : '';
  if (perfil.foto) aba.append(foto('mini-foto'));
  marcarPersonagem();
}

function abrirConexao() {
  irPara('perfil');
  $('conexao').open = true;
  $('conexao').scrollIntoView({ block: 'start' });
}

// ---- Recorte: a pessoa arrasta e aproxima a imagem dentro do círculo ----
let recorte = null; // { img, x, y, zoom }

function posicionarRecorte() {
  const lado = $('moldura').clientWidth;
  const { img, zoom } = recorte;
  const escala = (lado / Math.min(img.naturalWidth, img.naturalHeight)) * zoom;
  const [w, h] = [img.naturalWidth * escala, img.naturalHeight * escala];
  const limite = (v, tamanho) => Math.max(-(tamanho - lado) / 2, Math.min((tamanho - lado) / 2, v));
  recorte.x = limite(recorte.x, w);
  recorte.y = limite(recorte.y, h);
  Object.assign(img.style, { width: `${w}px`, height: `${h}px`, transform: `translate(calc(-50% + ${recorte.x}px), calc(-50% + ${recorte.y}px))` });
  return { lado, w, h };
}
function abrirRecorte(img) {
  $('opcoes-foto').hidden = true;
  $('recorte').hidden = false;
  img.className = '';
  $('moldura').replaceChildren(img);
  $('zoom').value = 1;
  // Imagem em pé costuma ter o rosto na parte de cima.
  recorte = { img, x: 0, y: img.naturalHeight > img.naturalWidth ? 9999 : 0, zoom: 1 };
  posicionarRecorte();
  $('escolher-foto').scrollTop = 0;
}
function voltarAsOpcoes() {
  recorte = null;
  $('moldura').replaceChildren();
  $('recorte').hidden = true;
  $('opcoes-foto').hidden = false;
}
function salvarRecorte() {
  const { lado, w, h } = posicionarRecorte();
  const tela = criar('canvas', { width: 320, height: 320 });
  const k = 320 / lado;
  tela.getContext('2d').drawImage(recorte.img, ((lado - w) / 2 + recorte.x) * k, ((lado - h) / 2 + recorte.y) * k, w * k, h * k);
  guardarPerfil({ foto: tela.toDataURL('image/jpeg', 0.86), personagem: '' });
  $('escolher-foto').close();
  recado('Foto do perfil salva');
}

// ---- Personagens prontos, separados por título ----
// As imagens não ficam no app: vêm de bancos gratuitos na hora. Para mudar a lista, edite as linhas abaixo.
// Animes: número do título no anilist.co. Séries: número no tvmaze.com. Filmes: nomes na coleção superhero-api.
const PERSONAGENS = [
  ['filme', 'Vingadores', '346-iron-man 149-captain-america 659-thor 107-black-widow 332-hulk 106-black-panther 226-doctor-strange 414-loki 655-thanos 579-scarlet-witch 313-hawkeye 30-ant-man 714-winter-soldier 697-vision 157-captain-marvel'],
  ['serie', 'Stranger Things', 2993],
  ['anime', 'Naruto', 20],
  ['filme', 'Homem-Aranha', '620-spider-man 687-venom 619-spider-gwen 299-green-goblin 225-doctor-octopus'],
  ['serie', 'Wandinha', 53647],
  ['anime', 'One Piece', 21],
  ['filme', 'Batman', '70-batman 370-joker 309-harley-quinn 165-catwoman 561-robin 678-two-face 514-penguin 558-riddler 522-poison-ivy 60-bane'],
  ['serie', 'Breaking Bad', 169],
  ['anime', 'Dragon Ball Z', 813],
  ['filme', 'Star Wars', '208-darth-vader 418-luke-skywalker 729-yoda 307-han-solo 127-boba-fett 207-darth-maul'],
  ['serie', 'Arcane', 55138],
  ['anime', 'Demon Slayer', 101922],
  ['filme', 'X-Men', '717-wolverine 213-deadpool 527-professor-x 423-magneto 196-cyclops 480-mystique 356-jean-grey 638-storm 567-rogue 75-beast'],
  ['serie', 'Game of Thrones', 82],
  ['anime', 'Jujutsu Kaisen', 113415],
  ['filme', 'Liga da Justiça', '644-superman 720-wonder-woman 263-flash 38-aquaman 194-cyborg 204-darkseid'],
  ['serie', 'The Walking Dead', 73],
  ['anime', 'Attack on Titan', 16498],
  ['filme', 'Guardiões da Galáxia', '630-star-lord 275-gamora 303-groot 566-rocket-raccoon 487-nebula'],
  ['serie', 'La Casa de Papel', 27436],
  ['anime', 'Death Note', 1535],
  ['filme', 'Clássicos do cinema', '310-harry-potter 381-katniss-everdeen 341-indiana-jones 352-james-bond 540-rambo 650-t-800 526-predator 18-alien 287-godzilla 389-king-kong 322-hellboy'],
  ['serie', 'Round 6', 43687],
  ['anime', 'Solo Leveling', 151807],
  ['serie', 'Peaky Blinders', 269],
  ['anime', 'Os Cavaleiros do Zodíaco', 1254],
  ['serie', 'The Boys', 15299],
  ['anime', 'Hunter x Hunter', 11061],
  ['serie', 'Todo Mundo Odeia o Chris', 692],
  ['anime', 'Chainsaw Man', 127230],
  ['serie', 'The Vampire Diaries', 63],
  ['anime', 'My Hero Academia', 21459],
  ['serie', 'Supernatural', 19],
  ['anime', 'Spy x Family', 140960],
].map(([tipo, nome, fonte]) => ({ tipo, nome, fonte }));

async function pedirJson(url, opcoes) {
  const resposta = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(12000) });
  if (!resposta.ok) throw new Error('sem resposta');
  return resposta.json();
}
// Guarda a lista por uma semana, para não pedir de novo cada vez que o Perfil abre.
async function comMemoria(nome, buscar) {
  const guardado = lerGuardado(nome);
  if (guardado && Date.now() - guardado.quando < 7 * 86400000) return guardado.dados;
  const dados = await buscar();
  try { localStorage.setItem(nome, JSON.stringify({ quando: Date.now(), dados })); } catch { /* sem espaço: segue sem guardar */ }
  return dados;
}

// Os animes vêm todos em um pedido só.
let pedidoAnimes = null;
function pedirAnimes() {
  const buscar = async () => {
    const campos = PERSONAGENS.filter((t) => t.tipo === 'anime').map((t) =>
      `a${t.fonte}: Media(id: ${t.fonte}) { characters(sort: [ROLE, FAVOURITES_DESC], perPage: 14) { nodes { name { userPreferred } image { large } } } }`);
    const { data } = await pedirJson('https://graphql.anilist.co', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: `{ ${campos.join(' ')} }` }),
    });
    return Object.fromEntries(Object.entries(data).map(([id, m]) => [id, m.characters.nodes
      .filter((p) => p.image.large && !p.image.large.includes('default') && p.name.userPreferred !== 'Narrator')
      .map((p) => [p.name.userPreferred, p.image.large])]));
  };
  pedidoAnimes ||= comMemoria('personagens-animes', buscar).catch((erro) => { pedidoAnimes = null; throw erro; });
  return pedidoAnimes;
}
// Devolve uma lista de [nome do personagem, endereço da imagem].
async function buscarPersonagens({ tipo, fonte }) {
  if (tipo === 'anime') return (await pedirAnimes())[`a${fonte}`] || [];
  if (tipo === 'serie') {
    return comMemoria(`personagens-${fonte}`, async () => {
      const elenco = await pedirJson(`https://api.tvmaze.com/shows/${fonte}/cast`);
      const unicos = new Map(elenco.filter((e) => e.character.image).map((e) => [e.character.id, [e.character.name, e.character.image.medium]]));
      return [...unicos.values()].slice(0, 14);
    });
  }
  return fonte.split(' ').map((arquivo) => [
    arquivo.split('-').slice(1).map((p) => p[0].toUpperCase() + p.slice(1)).join(' '),
    `https://cdn.jsdelivr.net/gh/akabab/superhero-api@0.3.0/api/images/md/${arquivo}.jpg`,
  ]);
}

const PARTE_DO_ROSTO = 0.08; // quase no topo da imagem, onde fica o rosto
function usarPersonagem(img, nome, endereco) {
  const lado = Math.min(img.naturalWidth, img.naturalHeight);
  const tela = criar('canvas', { width: 320, height: 320 });
  tela.getContext('2d').drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) * PARTE_DO_ROSTO, lado, lado, 0, 0, 320, 320);
  guardarPerfil({ foto: tela.toDataURL('image/jpeg', 0.88), personagem: endereco });
  recado(`${nome} agora é a sua foto`);
}
function marcarPersonagem() {
  for (const b of document.querySelectorAll('#personagens li button')) b.setAttribute('aria-pressed', b.dataset.endereco === perfil.personagem);
}

function desenharPersonagens(titulo) {
  const trilho = criar('ul', { className: 'trilho' }, ...Array.from({ length: 6 }, () => criar('li', {}, criar('span', { className: 'vaga' }))));
  const seta = (texto, rotulo, lado) => {
    const b = criar('button', { type: 'button', className: 'mexe', textContent: texto });
    b.setAttribute('aria-label', `${rotulo} em ${titulo.nome}`);
    b.onclick = () => trilho.scrollBy({ left: lado * trilho.clientWidth * 0.8, behavior: $('movimento').checked ? 'smooth' : 'auto' });
    return b;
  };
  const setas = [seta('‹', 'Voltar', -1), seta('›', 'Avançar', 1)];
  const fileira = criar('section', { className: 'fileira' }, criar('header', {}, criar('h3', { textContent: titulo.nome }), ...setas), trilho);
  const carregar = async () => {
    try {
      const lista = await buscarPersonagens(titulo);
      if (!lista.length) { fileira.remove(); return; }
      trilho.replaceChildren(...lista.map(([nome, endereco]) => {
        const img = criar('img', { alt: '', crossOrigin: 'anonymous', loading: 'lazy', draggable: false });
        const botao = criar('button', { type: 'button', className: 'mexe', title: nome }, img);
        botao.setAttribute('aria-label', nome);
        botao.dataset.endereco = endereco;
        botao.onclick = () => { if (img.naturalWidth) usarPersonagem(img, nome, endereco); };
        const item = criar('li', {}, botao);
        img.onerror = () => item.remove();
        img.src = endereco;
        return item;
      }));
      marcarPersonagem();
      for (const s of setas) s.hidden = trilho.scrollWidth <= trilho.clientWidth + 4;
    } catch {
      const denovo = criar('button', { type: 'button', className: 'botao mexe', textContent: 'Não carregou. Tentar de novo', onclick: carregar });
      trilho.replaceChildren(criar('li', { className: 'aviso' }, denovo));
    }
  };
  fileira.buscarCapa = carregar; // só busca quando a fileira chega perto da tela
  vigia.observe(fileira);
  return fileira;
}

let tipoPersonagem = 'tudo';
let quantosTitulos = 3;
function mostrarPersonagens() {
  const lista = PERSONAGENS.filter((t) => tipoPersonagem === 'tudo' || t.tipo === tipoPersonagem);
  const area = $('personagens');
  while (area.children.length > quantosTitulos) area.lastChild.remove();
  area.append(...lista.slice(area.children.length, quantosTitulos).map(desenharPersonagens));
  $('mais-personagens').hidden = lista.length <= 3;
  $('mais-personagens').textContent = quantosTitulos < lista.length ? 'Mostrar mais' : 'Mostrar menos';
}
function ligarPersonagens() {
  $('tipos-personagem').append(...[['tudo', 'Tudo'], ['filme', 'Filmes'], ['serie', 'Séries'], ['anime', 'Animes']].map(([tipo, nome]) => {
    const b = criar('button', { type: 'button', textContent: nome });
    b.setAttribute('aria-pressed', tipo === tipoPersonagem);
    b.onclick = () => {
      tipoPersonagem = tipo;
      quantosTitulos = 3;
      for (const outro of b.parentNode.children) outro.setAttribute('aria-pressed', outro === b);
      $('personagens').replaceChildren();
      mostrarPersonagens();
    };
    return b;
  }));
  $('mais-personagens').onclick = () => {
    const menos = $('mais-personagens').textContent === 'Mostrar menos';
    quantosTitulos = menos ? 3 : quantosTitulos + 5;
    mostrarPersonagens();
    if (menos) $('tipos-personagem').scrollIntoView({ block: 'center' });
  };
  mostrarPersonagens();
}

// ---- Imagens de filmes, séries e animes para usar como foto ----
let numeroFoto = 0;
async function buscarFotos() {
  const texto = $('busca-foto').value.trim();
  const minha = ++numeroFoto;
  if (!texto) { $('fotos').replaceChildren(); $('aviso-foto').textContent = ''; return; }
  $('aviso-foto').textContent = 'Buscando…';
  try {
    const dados = await tmdb('/search/multi', { query: texto, language: 'pt-BR', include_adult: 'false' });
    if (minha !== numeroFoto) return;
    const achados = dados.results.filter((r) => ['movie', 'tv'].includes(r.media_type) && r.poster_path).map(converter);
    $('aviso-foto').textContent = achados.length ? 'Toque em um título para ver as imagens dele' : 'Não achei nada com esse nome.';
    $('fotos').replaceChildren(...achados.map((t) => {
      const botao = criar('button', { type: 'button', className: 'carta mexe' }, desenharImagem(t.capa, t.nome, 'capa'), criar('strong', { textContent: t.nome }));
      botao.onclick = () => mostrarImagensDe(t);
      return criar('li', {}, botao);
    }));
  } catch (e) { if (minha === numeroFoto) $('aviso-foto').textContent = e.message; }
}
async function mostrarImagensDe(t) {
  const minha = ++numeroFoto;
  $('aviso-foto').textContent = 'Buscando imagens…';
  const [tipo, numero] = t.id.split('-');
  let imagens = [];
  try {
    const dados = await tmdb(`/${tipo}/${numero}/images`, { include_image_language: 'null' }); // só imagens sem texto
    imagens = [...(dados.posters || []).slice(0, 12), ...(dados.backdrops || []).slice(0, 24)].map((i) => i.file_path);
  } catch { /* usa pelo menos a capa e o fundo */ }
  if (minha !== numeroFoto) return;
  imagens = [...new Set([...imagens, t.capa, t.fundo].filter(Boolean))];
  $('aviso-foto').textContent = `Escolha uma imagem de ${t.nome}`;
  $('fotos').replaceChildren(...imagens.map((caminho, i) => {
    const botao = criar('button', { type: 'button', className: 'carta mexe' }, desenharImagem(caminho, '', 'capa'));
    botao.setAttribute('aria-label', `Imagem ${i + 1} de ${t.nome}`);
    botao.onclick = async () => {
      $('aviso-foto').textContent = 'Abrindo…';
      const img = await buscarImagem(caminho, 'w780', 2500);
      if (img) abrirRecorte(img); else $('aviso-foto').textContent = 'Essa imagem não abriu. Tente outra.';
    };
    return criar('li', { className: 'quadrada' }, botao);
  }));
}

function ligarFoto() {
  $('campo-nome').oninput = () => guardarPerfil({ nome: $('campo-nome').value });
  $('campo-nome').onkeydown = (e) => { if (e.key === 'Enter') $('campo-nome').blur(); };
  $('foto-perfil').onclick = () => { voltarAsOpcoes(); $('tirar-foto').hidden = !perfil.foto; $('escolher-foto').showModal(); };
  $('foto-minha').onclick = () => $('arquivo-foto').click();
  $('arquivo-foto').onchange = async (e) => {
    const arquivo = e.target.files[0];
    e.target.value = '';
    if (!arquivo) return;
    const img = new Image();
    if (await tentarImagem(img, URL.createObjectURL(arquivo), 15000)) abrirRecorte(img);
    else $('aviso-foto').textContent = 'Não consegui abrir essa foto. Tente uma em JPG ou PNG.';
  };
  let relogio;
  $('busca-foto').oninput = () => { clearTimeout(relogio); relogio = setTimeout(buscarFotos, 250); };
  $('form-foto').onsubmit = (e) => { e.preventDefault(); $('busca-foto').blur(); buscarFotos(); };
  $('zoom').oninput = () => { recorte.zoom = Number($('zoom').value); posicionarRecorte(); };
  $('usar-foto').onclick = salvarRecorte;
  $('outra-foto').onclick = voltarAsOpcoes;
  $('tirar-foto').onclick = () => { guardarPerfil({ foto: '', personagem: '' }); $('escolher-foto').close(); };
  const moldura = $('moldura');
  let dedo = null;
  moldura.onpointerdown = (e) => { moldura.setPointerCapture(e.pointerId); dedo = { x: e.clientX - recorte.x, y: e.clientY - recorte.y }; };
  moldura.onpointermove = (e) => { if (dedo) { recorte.x = e.clientX - dedo.x; recorte.y = e.clientY - dedo.y; posicionarRecorte(); } };
  moldura.onpointerup = moldura.onpointercancel = () => { dedo = null; };
  mostrarPerfil();
}

// ---- Cores ----
let ambiente = lerAmbiente();

function marcarAmbiente() {
  for (const b of $('ambientes').children) b.setAttribute('aria-pressed', b.dataset.id === ambiente);
}
function montarAmbientes() {
  $('ambientes').append(...[...AMBIENTES, lerAmbienteDoFilme()].map((a) => {
    const amostra = criar('span');
    amostra.style.background = `radial-gradient(95% 90% at 100% 0, ${a.luzes[0]}, transparent), radial-gradient(90% 90% at 0 100%, ${a.luzes[1]}, transparent), ${a.base}`;
    amostra.style.setProperty('--ponto', a.destaque);
    const botao = criar('button', { type: 'button', className: 'mexe' }, amostra, a.nome);
    botao.dataset.id = a.id;
    botao.onclick = () => {
      ambiente = a.id;
      localStorage.setItem('ambiente', a.id);
      pintarAmbiente(acharAmbiente(a.id));
      marcarAmbiente();
    };
    return botao;
  }));
  marcarAmbiente();
}

// Tira da imagem as duas cores mais marcantes. É usado no ambiente "Cor do filme".
async function usarCorDoFilme(t) {
  if (!t?.capa) return;
  const img = await buscarImagem(t.fundo || t.capa, 'w300', 1500);
  if (!img || t.id !== idDoDestaque()) return;
  const lado = 24;
  const ctx = criar('canvas', { width: lado, height: lado }).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, lado, lado);
  const p = ctx.getImageData(0, 0, lado, lado).data;
  const grupos = new Map(); // junta os pontos parecidos e dá mais peso às cores vivas
  for (let i = 0; i < p.length; i += 4) {
    const [r, g, b] = [p[i], p[i + 1], p[i + 2]];
    const maior = Math.max(r, g, b), viva = maior - Math.min(r, g, b);
    if (maior < 34) continue;
    const chave = [r, g, b].map((v) => v >> 6).join();
    const grupo = grupos.get(chave) || { peso: 0, soma: [0, 0, 0], n: 0 };
    grupo.peso += 12 + viva;
    grupo.n++;
    [r, g, b].forEach((v, k) => { grupo.soma[k] += v; });
    grupos.set(chave, grupo);
  }
  const cores = [...grupos.values()].sort((x, y) => y.peso - x.peso).map((x) => x.soma.map((v) => v / x.n));
  if (!cores.length) return;
  const longe = (x, y) => Math.hypot(...x.map((v, k) => v - y[k]));
  const segunda = cores.slice(1).find((c) => longe(c, cores[0]) > 70) || cores[1] || cores[0];
  localStorage.setItem('cores-do-filme', JSON.stringify([paraHex(cores[0]), paraHex(segunda)]));
  if (ambiente === DO_FILME.id) pintarAmbiente(lerAmbienteDoFilme());
}
const idDoDestaque = () => document.querySelectorAll('.destaque')[destaqueAtual]?.dataset.id;

function mostrarUltimoBackup() {
  const quando = localStorage.getItem('ultimo-backup');
  $('ultimo-backup').textContent = quando ? `Último backup: ${dataBonita(quando)}` : 'Você ainda não fez nenhum backup.';
}

async function exportar() {
  const conteudo = JSON.stringify({ app: 'poltrona', versao: 2, perfil, titulos: [...titulos.values()] }, null, 2);
  // A chave do TMDB fica de fora de propósito.
  const nome = `poltrona-backup-${hoje()}.json`;
  if (await compartilhar(new File([conteudo], nome, { type: 'application/json' }))) {
    localStorage.setItem('ultimo-backup', hoje());
    mostrarUltimoBackup();
  }
}

// Confere cada item do arquivo antes de aceitar, porque ele pode estar estragado.
function conferir(t) {
  const ehTexto = (v, modelo) => typeof v === 'string' && modelo.test(v);
  const texto = (v, limite) => (typeof v === 'string' ? v.slice(0, limite) : '');
  if (!t || !ehTexto(t.id, /^(movie|tv)-\d{1,12}$/) || typeof t.nome !== 'string') return null;
  if (typeof t.categoria !== 'string' || !Object.hasOwn(CATEGORIAS, t.categoria) || !['visto', 'quero'].includes(t.situacao)) return null;
  const imagem = (v) => (ehTexto(v, /^\/[\w.-]{1,120}$/) ? v : '');
  const quando = typeof t.salvoEm === 'number' && t.salvoEm > 0 ? t.salvoEm : 0;
  const limpo = {
    id: t.id, nome: texto(t.nome, 300), categoria: t.categoria, situacao: t.situacao,
    ano: ehTexto(t.ano, /^\d{4}$/) ? t.ano : '', sinopse: texto(t.sinopse, 4000),
    capa: imagem(t.capa), fundo: imagem(t.fundo),
    salvoEm: Math.min(quando, Date.now()), // uma data no futuro impediria atualizações
  };
  if (t.situacao === 'visto') {
    if (typeof t.nota !== 'number' || !(t.nota >= 0.5 && t.nota <= 5 && Number.isInteger(t.nota * 2))) return null;
    limpo.nota = t.nota;
    limpo.data = ehTexto(t.data, /^\d{4}-\d{2}-\d{2}$/) ? t.data : hoje();
  }
  return limpo;
}

const MAIOR_BACKUP = 30 * 1024 * 1024; // 30 MB: muito mais do que milhares de títulos ocupam
async function importar(arquivo) {
  let lidos;
  try {
    if (arquivo.size > MAIOR_BACKUP) throw new Error();
    const dados = JSON.parse(await arquivo.text());
    if (dados.app !== 'poltrona' || !Array.isArray(dados.titulos)) throw new Error();
    lidos = dados.titulos;
    const { nome, foto } = dados.perfil || {};
    if (!perfil.nome && !perfil.foto) {
      guardarPerfil({ nome: typeof nome === 'string' ? nome.slice(0, 30) : '', foto: typeof foto === 'string' && /^data:image\/jpeg;base64,[\w+/=]{1,200000}$/.test(foto) ? foto : '' });
    }
  } catch { recado('Este arquivo não é um backup do Poltrona.'); return; }

  // Nada é apagado: entra o que falta, e em caso de repetido vale o mais recente.
  const bons = lidos.map(conferir).filter(Boolean);
  const novos = bons.filter((t) => !(titulos.get(t.id)?.salvoEm >= t.salvoEm));
  try {
    await noBanco('readwrite', (loja) => { for (const t of novos) loja.put(t); });
    await carregar();
    mostrarListas();
    const ruins = lidos.length - bons.length;
    recado(`Backup lido: ${novos.length} restaurados${ruins ? `, ${ruins} com defeito ignorados` : ''}.`);
  } catch { recado('Não consegui restaurar o backup.'); }
}

function ligarPerfil() {
  $('campo-chave').value = localStorage.getItem('chave-tmdb') || '';
  $('form-chave').onsubmit = async (e) => {
    e.preventDefault();
    const chave = $('campo-chave').value.trim();
    if (!chave) { $('aviso-chave').textContent = 'Cole a chave primeiro.'; return; }
    $('aviso-chave').textContent = 'Testando…';
    try {
      await tmdb('/configuration', {}, chave);
      localStorage.setItem('chave-tmdb', chave);
      $('aviso-chave').textContent = 'Funcionou! Os lançamentos já estão na casa.';
      buscasFeitas.clear();
      carregarCasa(true);
    } catch (erro) { $('aviso-chave').textContent = erro.message; }
  };
  // Um toque só: lê a chave copiada e já testa. Se o aparelho não deixar, a pessoa cola no campo.
  $('colar').onclick = async () => {
    try {
      const copiado = (await navigator.clipboard.readText()).trim();
      if (!/^[\w.-]{30,400}$/.test(copiado)) { $('aviso-chave').textContent = 'O que você copiou não parece a chave. Copie de novo no site do TMDB.'; return; }
      $('campo-chave').value = copiado;
      $('form-chave').requestSubmit();
    } catch {
      $('campo-chave').focus();
      $('aviso-chave').textContent = 'Não consegui colar sozinho. Cole no campo acima e toque em Testar.';
    }
  };
  $('testar-capas').onclick = testarCapas;
  $('exportar').onclick = exportar;
  $('importar').onclick = () => $('arquivo-backup').click();
  $('arquivo-backup').onchange = async (e) => {
    if (e.target.files[0]) await importar(e.target.files[0]);
    e.target.value = '';
  };
  
  // O logo oficial só aparece se o arquivo logo-tmdb.svg existir.
  $('logo-tmdb').onload = () => { $('logo-tmdb').hidden = false; };
  $('logo-tmdb').src = 'logo-tmdb.svg';
  mostrarUltimoBackup();
}

// ============ 10. MENU, MOVIMENTO E INÍCIO ============
const abas = [...document.querySelectorAll('#menu button')];

function moverMarca() { // funciona com o menu deitado (celular) e em pé (notebook)
  const aba = abas.find((b) => b.hasAttribute('aria-current'));
  $('marca').style.transform = `translate(${aba.offsetLeft}px, ${aba.offsetTop}px)`;
}
function irPara(tela) {
  for (const s of document.querySelectorAll('.tela')) s.hidden = s.id !== `tela-${tela}`;
  for (const b of abas) {
    if (b.dataset.tela === tela) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  moverMarca();
  scrollTo(0, 0);
  if (tela === 'buscar' && !$('resultados').children.length) buscar();
}

// A capa inclina para o lado em que o dedo ou o mouse está.
function ligarMovimento() {
  const chave = $('movimento');
  chave.checked = localStorage.getItem('movimento') !== 'nao';
  const aplicar = () => document.documentElement.classList.toggle('parado', !chave.checked);
  chave.onchange = () => { localStorage.setItem('movimento', chave.checked ? 'sim' : 'nao'); aplicar(); };
  aplicar();

  let atual = null;
  const passar = (el, x, y) => {
    if (el !== atual) {
      atual?.classList.remove('toque');
      el?.classList.add('toque');
      atual = el;
    }
    if (!el?.classList.contains('carta')) return;
    const r = el.firstChild.getBoundingClientRect();
    const dentro = (v) => Math.max(-0.5, Math.min(0.5, v)).toFixed(2);
    el.style.setProperty('--x', dentro((x - r.left) / r.width - 0.5));
    el.style.setProperty('--y', dentro((y - r.top) / r.height - 0.5));
  };
  document.addEventListener('mousemove', (e) => passar(e.target.closest?.('.mexe, nav button') || null, e.clientX, e.clientY));
  document.documentElement.addEventListener('mouseleave', () => passar(null));
  for (const tipo of ['touchstart', 'touchmove']) {
    document.addEventListener(tipo, (e) => {
      const { clientX: x, clientY: y } = e.touches[0];
      passar(document.elementFromPoint(x, y)?.closest('.mexe, nav button') || null, x, y);
    }, { passive: true });
  }
  for (const tipo of ['touchend', 'touchcancel']) document.addEventListener(tipo, () => setTimeout(passar, 180, null));
}

for (const b of abas) b.onclick = () => irPara(b.dataset.tela);
for (const b of document.querySelectorAll('[data-fechar]')) b.onclick = () => b.closest('dialog').close();
$('form-busca').onsubmit = (e) => { e.preventDefault(); $('campo-busca').blur(); buscar(); };
$('campo-busca').oninput = () => { clearTimeout(relogioBusca); relogioBusca = setTimeout(buscar, 220); };
$('compartilhar').onclick = () => { if (imagemStory) compartilhar(imagemStory); };
addEventListener('resize', moverMarca);
matchMedia('(min-width: 700px)').addEventListener('change', () => { if (Object.keys(casa).length) mostrarVitrine(); });

montarFiltros();
montarAmbientes();
ligarFoto();
ligarPersonagens();
ligarFicha();
ligarPerfil();
ligarMovimento();
moverMarca();
escolherCaminho();
addEventListener('online', escolherCaminho);
try { await carregar(); mostrarListas(); }
catch { recado('Não consegui abrir seus dados. Feche o app e abra de novo.'); }
carregarCasa();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
