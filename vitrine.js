// Vitrine do cliente: lê a cópia pública que o app do viveiro grava e mostra espécies, tamanhos e preços.
// Só LÊ. Não tem login, não grava nada na nuvem. O pedido vai pelo WhatsApp.
import { CONFIG } from './config.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const num = (n) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const reais = (n) => 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const embTxt = (e) => (e && e.length ? e.map(num).join('–') + ' L' : 'Tamanho a confirmar');
function altTxt(i) {
  if (i.altMin == null && i.altMax == null) return '';
  if (i.altMax == null) return `${num(i.altMin)} m ou mais`;
  if (i.altMin == null || i.altMin === i.altMax) return `muda de ${num(i.altMax)} m`;
  return `${num(i.altMin)} a ${num(i.altMax)} m`;
}
const chave = (i) => i.especie + '|' + (i.embalagens || []).join('|');

$('nome').textContent = CONFIG.nome;
$('sub').textContent = CONFIG.subtitulo;
document.title = CONFIG.nome + ' · Mudas';

// ---------- dados ----------
let itens = [], atualizado = 0;
const GUARDA = 'vitrine-catalogo';
// confere o formato: só usa campos conhecidos, com o tipo certo
function aceitar(dados) {
  const lista = Array.isArray(dados?.itens) ? dados.itens : [];
  return lista.filter((i) => i && typeof i.especie === 'string' && i.especie.trim()).map((i) => ({
    especie: i.especie.trim().slice(0, 80),
    cientifico: typeof i.cientifico === 'string' ? i.cientifico.slice(0, 80) : '',
    embalagens: Array.isArray(i.embalagens) ? i.embalagens.filter((n) => typeof n === 'number' && n > 0).slice(0, 4) : [],
    altMin: typeof i.altMin === 'number' ? i.altMin : null,
    altMax: typeof i.altMax === 'number' ? i.altMax : null,
    preco: typeof i.preco === 'number' && i.preco > 0 ? i.preco : null,
    ultimas: i.ultimas === true,
  }));
}
async function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(GUARDA) || 'null');
    if (salvo) { itens = aceitar(salvo.dados); atualizado = salvo.atualizado || 0; desenhar(); }
  } catch {}
  try {
    const r = await fetch(CONFIG.catalogo, { cache: 'no-store', credentials: 'omit' });
    if (!r.ok) throw new Error(r.status);
    const doc = await r.json();
    const dados = JSON.parse(doc.fields?.dados?.stringValue || '{}');
    atualizado = Number(doc.fields?.atualizado?.integerValue || doc.fields?.atualizado?.doubleValue || 0);
    itens = aceitar(dados);
    try { localStorage.setItem(GUARDA, JSON.stringify({ dados, atualizado })); } catch {}
  } catch {
    if (!itens.length) {
      $('conta').textContent = '';
      $('lista').innerHTML = '<div class="vazio">Não consegui carregar as mudas agora.<br>Confira a internet e tente de novo.</div>';
      return;
    }
  }
  desenhar();
}

// ---------- lista ----------
let busca = '', tamanho = null;
let pedido;
try { pedido = new Map(JSON.parse(sessionStorage.getItem('pedido') || '[]')); } catch { pedido = new Map(); }
const guardarPedido = () => { try { sessionStorage.setItem('pedido', JSON.stringify([...pedido])); } catch {} };

function desenharChips() {
  const tams = [...new Set(itens.flatMap((i) => i.embalagens))].sort((a, b) => a - b);
  $('chips').innerHTML = `<button data-t="" class="${tamanho == null ? 'on' : ''}">Todos os tamanhos</button>`
    + tams.map((t) => `<button data-t="${t}" class="${tamanho === t ? 'on' : ''}">${num(t)} L</button>`).join('');
}
function desenhar() {
  desenharChips();
  const p = norm(busca).split(/\s+/).filter(Boolean);
  const achados = itens.filter((i) => (tamanho == null || i.embalagens.includes(tamanho))
    && p.every((x) => norm(i.especie + ' ' + i.cientifico).includes(x)));
  const esp = new Map();
  for (const i of achados) { if (!esp.has(i.especie)) esp.set(i.especie, []); esp.get(i.especie).push(i); }
  const quando = atualizado ? new Date(atualizado).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '';
  $('conta').textContent = `${esp.size} ${esp.size === 1 ? 'espécie' : 'espécies'}${busca || tamanho != null ? ' encontradas' : ' disponíveis'}${quando ? ' · atualizado em ' + quando : ''}`;
  $('lista').innerHTML = esp.size ? [...esp.values()].map((ts) => `
    <article class="card"><div class="t"><div class="foto" aria-hidden="true">🌳</div><div>
      <h2>${esc(ts[0].especie)}</h2>${ts[0].cientifico ? `<div class="c">${esc(ts[0].cientifico)}</div>` : ''}</div></div>
      ${ts.map((i) => {
        const n = pedido.get(chave(i)) || 0;
        return `<div class="tam">
        <div class="q">${esc(embTxt(i.embalagens))}<small>${esc(altTxt(i)) || '&nbsp;'}</small></div>
        <div class="p">${i.preco ? reais(i.preco) : 'Consulte'}<small class="${i.ultimas ? 'ult' : ''}">${i.ultimas ? 'Últimas unidades' : 'Disponível'}</small></div>
        <button class="mais${n ? ' n' : ''}" data-k="${esc(chave(i))}" aria-label="Adicionar ${esc(i.especie)} ${esc(embTxt(i.embalagens))} ao pedido">${n || '+'}</button></div>`;
      }).join('')}
    </article>`).join('')
    : `<div class="vazio">${itens.length ? 'Nenhuma muda encontrada.' : 'Nenhuma muda à venda no momento.'}</div>`;
  barraPedido();
}
$('q').oninput = (e) => { busca = e.target.value; desenhar(); };
$('chips').onclick = (e) => {
  const b = e.target.closest('[data-t]');
  if (!b) return;
  tamanho = b.dataset.t ? Number(b.dataset.t) : null;
  desenhar();
};
$('lista').onclick = (e) => {
  const b = e.target.closest('[data-k]');
  if (!b) return;
  pedido.set(b.dataset.k, (pedido.get(b.dataset.k) || 0) + 1);
  guardarPedido(); desenhar();
};

// ---------- pedido pelo WhatsApp ----------
const doPedido = () => [...pedido].map(([k, n]) => ({ i: itens.find((x) => chave(x) === k), n })).filter((x) => x.i && x.n > 0);
function barraPedido() {
  const lst = doPedido(), mudas = lst.reduce((s, x) => s + x.n, 0);
  $('pedido').hidden = !lst.length;
  $('pedido').innerHTML = `<span>Ver pedido<small>${lst.length} ${lst.length === 1 ? 'item' : 'itens'} · ${mudas} ${mudas === 1 ? 'muda' : 'mudas'}</small></span><span aria-hidden="true">→</span>`;
}
function mensagem(lst) {
  const linhas = lst.map(({ i, n }) => `• ${n} ${i.especie} ${embTxt(i.embalagens)}${i.preco ? ` (${reais(i.preco)} cada)` : ''}`);
  return `Olá! Vi as mudas no site e quero:\n${linhas.join('\n')}\n\nPodem confirmar disponibilidade e valor?`;
}
function abrirPedido() {
  const lst = doPedido();
  if (!lst.length) { fecharPedido(); return; }
  let f = document.querySelector('.fundo');
  if (!f) { f = document.createElement('div'); f.className = 'fundo'; document.body.appendChild(f); }
  const total = lst.every((x) => x.i.preco) ? lst.reduce((s, x) => s + x.n * x.i.preco, 0) : null;
  f.innerHTML = `<div class="folha" role="dialog" aria-label="Seu pedido"><h3>Seu pedido</h3>
    ${lst.map(({ i, n }) => `<div class="item"><div><b>${esc(i.especie)}</b><small>${esc(embTxt(i.embalagens))} · ${i.preco ? reais(i.preco) : 'Consulte'}</small></div>
      <div class="passo"><button data-d="-1" data-k="${esc(chave(i))}" aria-label="Menos">−</button><b>${n}</b><button data-d="1" data-k="${esc(chave(i))}" aria-label="Mais">+</button></div></div>`).join('')}
    ${total != null ? `<p><b>Total estimado: ${reais(total)}</b></p>` : ''}
    <div class="acoes"><button data-a="voltar">Voltar</button><button class="zap" data-a="zap" ${CONFIG.whatsapp ? '' : 'disabled'}>${CONFIG.whatsapp ? 'Pedir pelo WhatsApp' : 'WhatsApp em breve'}</button></div>
    <p class="nota">O pedido só é confirmado pelo viveiro. Preços e disponibilidade podem mudar.</p></div>`;
  f.onclick = (e) => {
    if (e.target === f || e.target.closest('[data-a="voltar"]')) { fecharPedido(); return; }
    const d = e.target.closest('[data-d]');
    if (d) {
      const n = (pedido.get(d.dataset.k) || 0) + Number(d.dataset.d);
      if (n > 0) pedido.set(d.dataset.k, n); else pedido.delete(d.dataset.k);
      guardarPedido(); desenhar(); abrirPedido();
      return;
    }
    if (e.target.closest('[data-a="zap"]') && CONFIG.whatsapp) {
      window.open(`https://wa.me/${CONFIG.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(mensagem(lst))}`, '_blank', 'noopener');
    }
  };
}
function fecharPedido() { document.querySelector('.fundo')?.remove(); }
$('pedido').onclick = abrirPedido;

carregar();
