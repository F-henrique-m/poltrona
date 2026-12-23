// CORES DO APP
// Cada ambiente é um degradê: duas luzes sobre uma base escura, e uma cor de destaque para estrelas e etiquetas.
// Para criar um ambiente, copie uma linha e troque o id, o nome e as cores.
const AMBIENTES = [
  { id: 'vinho', nome: 'Vinho', luzes: ['#7A1530', '#4A1D5C'], base: '#1B0714', destaque: '#FF7086' },
  { id: 'ambar', nome: 'Âmbar', luzes: ['#8F6430', '#6B3A24'], base: '#1C0D08', destaque: '#FFC56B' },
  { id: 'grafite', nome: 'Grafite', luzes: ['#6A6765', '#474341'], base: '#1D1B1A', destaque: '#FFD9B0' },
  { id: 'oceano', nome: 'Oceano', luzes: ['#0E4EB2', '#0B5C78'], base: '#000521', destaque: '#7CC4FF' },
  { id: 'esmeralda', nome: 'Esmeralda', luzes: ['#22694B', '#0F4F5C'], base: '#04140F', destaque: '#8CE8BE' },
  { id: 'ameixa', nome: 'Ameixa', luzes: ['#854F6C', '#2B124C'], base: '#190019', destaque: '#FBC9BE' },
  { id: 'indigo', nome: 'Índigo', luzes: ['#3A43D6', '#6A2C8C'], base: '#0A0B24', destaque: '#B9BBFF' },
  { id: 'entardecer', nome: 'Entardecer', luzes: ['#A6502E', '#264653'], base: '#12161F', destaque: '#F4C06A' },
];
// Ambiente especial: as luzes saem da imagem do filme que está em destaque na casa.
const DO_FILME = { id: 'filme', nome: 'Cor do filme' };

const numeros = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const paraHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const misturar = (a, b, quanto) => {
  const [x, y] = [numeros(a), numeros(b)];
  return paraHex(x.map((v, i) => v * quanto + y[i] * (1 - quanto)));
};
const luz = (hex) => numeros(hex).map((v) => v / 255)
  .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((soma, v, i) => soma + v * [0.2126, 0.7152, 0.0722][i], 0);
// Contraste entre duas cores: 4,5 ou mais é confortável para ler.
const contraste = (a, b) => (Math.max(luz(a), luz(b)) + 0.05) / (Math.min(luz(a), luz(b)) + 0.05);

// Escurece uma luz até o texto branco ficar confortável, mesmo em cima de um painel claro.
const TINTA_PAINEL = 0.1;
function acalmar(cor) {
  let c = cor;
  while (contraste('#FFFFFF', misturar('#FFFFFF', c, TINTA_PAINEL)) < 5.6) c = misturar(c, '#000000', 0.97);
  return c;
}
for (const a of AMBIENTES) a.luzes = a.luzes.map(acalmar);

// Monta um ambiente a partir de duas cores tiradas da imagem de um filme.
function ambienteDaImagem(cores) {
  const luzes = cores.map(acalmar);
  let destaque = cores[0];
  while (contraste(destaque, misturar('#FFFFFF', luzes[0], TINTA_PAINEL)) < 3.6 && luz(destaque) < 0.95) destaque = misturar(destaque, '#FFFFFF', 0.9);
  return { ...DO_FILME, luzes, base: misturar(luzes[1], '#000000', 0.28), destaque };
}

let coresAtuais;
function pintarAmbiente(a) {
  coresAtuais = {
    luz1: a.luzes[0], luz2: a.luzes[1], fundo: a.base, destaque: a.destaque, noDestaque: misturar(a.base, '#000000', 0.6),
    texto: '#FFFFFF', principal: '#FFFFFF', noPrincipal: misturar(a.base, '#000000', 0.7),
    apoio: 'rgba(255, 255, 255, 0.86)', painel: 'rgba(255, 255, 255, 0.1)', linha: 'rgba(255, 255, 255, 0.2)', perigo: '#FFC2BB',
  };
  const raiz = document.documentElement;
  for (const [nome, valor] of Object.entries(coresAtuais)) raiz.style.setProperty(`--${nome}`, valor);
  document.querySelector('meta[name=theme-color]').content = a.base;
}

function lerAmbiente() {
  try { return localStorage.getItem('ambiente') || AMBIENTES[0].id; } catch { return AMBIENTES[0].id; }
}
function lerAmbienteDoFilme() {
  try {
    const cores = JSON.parse(localStorage.getItem('cores-do-filme'));
    if (cores?.length === 2 && cores.every((c) => /^#[0-9a-f]{6}$/i.test(c))) return ambienteDaImagem(cores);
  } catch { /* ainda não tem */ }
  return { ...AMBIENTES[1], ...DO_FILME };
}
const acharAmbiente = (id) => (id === DO_FILME.id ? lerAmbienteDoFilme() : AMBIENTES.find((a) => a.id === id) || AMBIENTES[0]);

// Roda antes de a tela aparecer, para não piscar em outra cor.
pintarAmbiente(acharAmbiente(lerAmbiente()));
