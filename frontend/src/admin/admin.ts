// O servidor Go atende /api no mesmo endereço desta página.
const ADMIN_API_URL: string = '/api';

const CHAVE_SESSAO = 'vec_admin_sessao';

// ── Medidas dinâmicas sem style= no HTML (CSP estrito, Spec 008) ──
// O HTML gerado traz os números em data-w (largura em %), data-t (tom em %) e
// data-h (altura de 0 a 1); aqui eles viram estilo pelo CSSOM, que o CSP permite.
// O observador roda antes da pintura, então a tela não pisca.
const limitar = (v: string | undefined, max: number): number | null => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : null;
};
function aplicarMedidas(el: HTMLElement) {
  const w = limitar(el.dataset.w, 100);
  if (w !== null) el.style.width = `${w}%`;
  const t = limitar(el.dataset.t, 100);
  if (t !== null) el.style.setProperty('--t', `${t}%`);
  const h = limitar(el.dataset.h, 1);
  if (h !== null) el.style.setProperty('--h', String(h));
  if (regrasCelula.corValida(el.dataset.cor)) el.style.setProperty('--cel', el.dataset.cor); // cor da célula (Spec 009)
}
function aplicarMedidasEm(raiz: Element) {
  if (raiz instanceof HTMLElement && (raiz.dataset.w || raiz.dataset.t || raiz.dataset.h || raiz.dataset.cor)) aplicarMedidas(raiz);
  raiz.querySelectorAll<HTMLElement>('[data-w],[data-t],[data-h],[data-cor]').forEach(aplicarMedidas);
}
new MutationObserver(mudancas => {
  for (const m of mudancas) m.addedNodes.forEach(n => { if (n instanceof Element) aplicarMedidasEm(n); });
}).observe(document.documentElement, { childList: true, subtree: true });

type Escopo = { todos: boolean; setores: string[]; celulas: string[]; perfil?: string };
type Pessoa = { id: number; nome: string; celula: string; papel?: string; setor?: string };
type Registro = {
  [key: string]: string | number | Date | null | undefined | Record<string, string>;
  nome: string;
  nascimento: string;
  dataHora: string;
  linha: number;
  _nasc: Date | null;
  _idade: number | null;
  _jornada: number;
  _busca: string;
  _dup: number; // quantos cadastros têm o mesmo nome e nascimento (1 = só este)
  recebeuJesus?: string;
  cafePastor?: string;
  estacaoDNA?: string;
  acompInicial?: string;
  novaCriatura?: string;
  batismo?: string;
  batismoEspirito?: string;
  frequentaCultos?: string;
  serveMinisterio?: string;
  expresso01?: string;
  expresso02?: string;
  tlc?: string;
  encontroDeus?: string;
  tadel?: string;
  interesseDiscipulado?: string;
  interesseCuidar?: string;
  interesseLider?: string;
  interesseAnfitrao?: string;
  setor?: string;
  celula?: string;
  ministerioNome?: string;
  discipulador?: string;
  discipuladorId?: number; // cadastro do discipulador (0 = só o nome digitado)
  sugestao?: string;
  telefone?: string;
  consentimentoEm?: string;
  ultimoContato?: string;
  proximoContato?: string; // AAAA-MM-DD do lembrete do contato mais recente (Spec 009)
  fotoUrl?: string; // endereço assinado da foto de perfil ("" = sem foto)
  jornadaDatas?: Record<string, string>; // etapa -> quando foi marcada como concluída
};
type UsuarioPainel = {
  usuario: string;
  acessoEm?: string;
  nome: string;
  ativo: boolean;
  perfil: string;
  setores: string[];
  celulas: string[];
  gerencia: boolean;
  cadastro: number; // cadastro da própria pessoa (0 = login não ligado)
  acesso?: string;
};
type EstadoPainel = {
  nomeUsuario: string; // nome de quem entrou, para a saudação
  lente: string; // todos, semDisc, servir
  ferramenta: string; // ferramenta aberta no mapa: '', 'anfPainel' ou 'multPainel' (Spec 009)
  regs: Registro[];
  busca: string;
  setor: string;
  celula: string;
  situacao: string;
  escopo: Escopo;
  meuCadastro: number;
  discipuladorDe: number; // discipulador escolhido nos Indicadores, para a situação discipulosDe
  pessoas: Pessoa[];
  gerencia: boolean;
  aba: string;
  usuarios: UsuarioPainel[];
  usuariosCarregados: boolean;
};
type ApiResult = { ok: boolean; erro?: string };
type LoginResult = ApiResult & { token: string; nome: string; usuario: string; expiraEm: number };
type ListaResult = ApiResult & { nome: string; gerencia: boolean; escopo: Escopo; registros: Registro[]; meuCadastro?: number; pessoas?: Pessoa[]; estrutura?: Estrutura };
type UsuariosResult = ApiResult & { usuarios: UsuarioPainel[] };
type SalvarUsuarioResult = ApiResult & { token?: string; expiraEm?: number };
type Sessao = { token: string; nome: string; usuario: string; expira: number };

const JORNADA: [string, string][] = [['cafePastor', 'Café com Pastor'], ['estacaoDNA', 'Estação DNA'], ['acompInicial', 'Acompanhamento Inicial'], ['novaCriatura', 'Nova Criatura'], ['batismo', 'Batismo'], ['batismoEspirito', 'Batismo no Espírito']];
const TREINOS: [string, string][] = [['expresso01', 'Expresso 01 · Discipuladores'], ['expresso02', 'Expresso 02 · Líderes de Célula'], ['tlc', 'TLC'], ['encontroDeus', 'Encontro com Deus'], ['tadel', 'Participa do TADEL']];
const INTERESSES: [string, string][] = [['interesseDiscipulado', 'Ser discipulado(a)'], ['interesseCuidar', 'Cuidar de pessoas'], ['interesseLider', 'Ser líder de célula'], ['interesseAnfitrao', 'Ser anfitrião']];
// Listas iniciais; o servidor manda as atuais a cada carga (estrutura.ts)
const SETORES = ['Fogo no Altar', 'Tabernáculo de Deus'];
const CELULAS = ['Hope', 'Ramos da Videira', 'Ashrei', 'Betânia', 'Vencedores em Cristo', 'Despertar', 'Pi-Hairote'];
// A que setor cada célula pertence
const SETOR_DA_CELULA: Record<string, string> = { 'Hope': SETORES[0], 'Ramos da Videira': SETORES[0], 'Ashrei': SETORES[0], 'Betânia': SETORES[1], 'Despertar': SETORES[1], 'Pi-Hairote': SETORES[1], 'Vencedores em Cristo': SETORES[1] };


const SITUACOES: Record<string, { label: string; f: (r: Registro) => boolean }> = {
  todos:          { label: 'Todas as situações', f: () => true },
  naoBatizados:   { label: 'Ainda não batizados', f: r => r.batismo !== 'S' },
  naoRecebeu:     { label: 'Ainda não receberam Jesus', f: r => r.recebeuJesus === 'N' },
  naoFrequenta:   { label: 'Não congregam com frequência', f: r => r.frequentaCultos === 'N' },
  semDiscipulador:{ label: 'Sem discipulador', f: r => metricasIndicadores.semDiscipulador(r) },
  jornadaIncompleta:{ label: 'Jornada incompleta', f: r => metricasIndicadores.jornadaIncompleta(r) },
  querDiscipulado:{ label: 'Querem ser discipulados', f: r => r.interesseDiscipulado === 'S' },
  querCuidar:     { label: 'Querem cuidar de pessoas', f: r => r.interesseCuidar === 'S' },
  querLiderar:    { label: 'Querem liderar célula', f: r => r.interesseLider === 'S' },
  querAnfitriao:  { label: 'Querem ser anfitriões', f: r => r.interesseAnfitrao === 'S' },
  servem:         { label: 'Servem em ministério', f: r => r.serveMinisterio === 'S' },
  batizar:        { label: 'Receberam Jesus, ainda sem batismo', f: r => r.recebeuJesus === 'S' && r.batismo !== 'S' },
  quaseLa:        { label: 'Falta uma etapa da jornada', f: r => r._jornada === JORNADA.length - 1 },
  semCelula:      { label: 'Sem célula', f: r => !r.celula },
  duplicados:     { label: 'Possíveis duplicados', f: r => r._dup > 1 },
  semVinculo:     { label: 'Discipulador ainda não vinculado', f: r => !!r.discipulador && !r.discipuladorId },
  podeDiscipular: { label: 'Fizeram o Expresso 01 e ainda não discipulam', f: r => r.expresso01 === 'S' && !discipula(r) },
  discipulosDe:   { label: 'Discípulos de…', f: r => !!estado.discipuladorDe && r.discipuladorId === estado.discipuladorDe },
  meusDiscipulos: { label: 'Meus discípulos', f: r => !!estado.meuCadastro && r.discipuladorId === estado.meuCadastro },
};
// Uma situação por etapa da jornada, usada pelo mapa da aba Indicadores (o batismo já tem a sua)
JORNADA.forEach(([k, etapa]) => { if (k !== 'batismo') SITUACOES['sem_' + k] = { label: 'Ainda sem ' + etapa, f: r => r[k] !== 'S' }; });

// Liderança sem célula (Spec 013): filtro próprio; sem célula só vale para membros; o líder
// de área fica fora da trilha (jornada e discipulador)
SITUACOES.lideranca = { label: 'Liderança (área e setor)', f: r => regrasLideranca.ehLider(r) };
{
  const semCelula = SITUACOES.semCelula.f;
  SITUACOES.semCelula.f = r => regrasLideranca.ehMembro(r) && semCelula(r);
  ['naoBatizados', 'naoRecebeu', 'naoFrequenta', 'semDiscipulador', 'jornadaIncompleta', 'batizar', 'quaseLa', 'podeDiscipular', ...JORNADA.map(([k]) => 'sem_' + k)]
    .filter(k => SITUACOES[k]).forEach(k => { const f = SITUACOES[k].f; SITUACOES[k].f = r => regrasLideranca.temTrilha(r) && f(r); });
}

// Grupos do filtro de situação; uma situação fora da lista cai em "Outras"
const GRUPOS_SITUACAO: [string, string[]][] = [
  ['Situação cadastral', ['naoFrequenta', 'semCelula', 'naoRecebeu']],
  ['Jornada', ['jornadaIncompleta', 'naoBatizados', 'batizar', 'quaseLa', ...JORNADA.filter(([k]) => k !== 'batismo').map(([k]) => 'sem_' + k)]],
  ['Discipulado', ['semDiscipulador', 'meusDiscipulos', 'discipulosDe', 'semVinculo', 'querDiscipulado', 'podeDiscipular']],
  ['Interesses e serviço', ['querLiderar', 'querCuidar', 'querAnfitriao', 'servem']],
  ['Cadastro', ['lideranca', 'duplicados']]
];

const CSV_COLS: [string, string][] = [
  ['dataHora', 'Enviado em'], ['nome', 'Nome'], ['nascimento', 'Nascimento'], ['telefone', 'WhatsApp'], ['recebeuJesus', 'Recebeu Jesus'],
  ...JORNADA, ['setor', 'Setor'], ['celula', 'Célula'], ['frequentaCultos', 'Frequenta cultos'],
  ['serveMinisterio', 'Serve ministério'], ['ministerioNome', 'Qual ministério'], ...TREINOS,
  ['discipulador', 'Discipulador'], ...INTERESSES, ['sugestao', 'Sugestão']
];

function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Elemento não encontrado: #${id}`);
  return element as T;
}

const estado: EstadoPainel = {
  regs: [], busca: '', setor: '', celula: '', situacao: 'todos',
  escopo: { todos: true, setores: [], celulas: [] }, meuCadastro: 0, discipuladorDe: 0, pessoas: [],
  gerencia: false, aba: 'acompanhar', usuarios: [], usuariosCarregados: false, lente: 'todos', ferramenta: '', nomeUsuario: ''
};

// Um papel só no cabeçalho (Spec 031): o mais amplo de quem entrou.
function rotulo(e: Escopo | null | undefined): string {
  if (!e || e.todos) return 'Líder de área';
  if (e.perfil === 'DISCIPULADOR') return 'Discipulador';
  if (e.setores.length) return (e.setores.length > 1 ? 'Setores ' : 'Setor ') + e.setores.join(', ');
  if (e.celulas.length) return (e.celulas.length > 1 ? 'Células ' : 'Célula ') + e.celulas.join(', ');
  return '';
}
// Líder de área vê a lista fixa; os demais só veem o que existe nos dados deles
const baseSetores = () => estado.escopo.todos ? SETORES : [];
const baseCelulas = () => estado.escopo.todos ? CELULAS : [];

// ── Utilidades ──
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]);
const norm = (s: unknown): string => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function parseData(s: unknown): Date | null {
  const value = String(s || '').trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(value);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  return null;
}
function idade(d: Date | null): number | null {
  if (!d) return null;
  const h = new Date();
  let a = h.getFullYear() - d.getFullYear();
  if (h.getMonth() < d.getMonth() || (h.getMonth() === d.getMonth() && h.getDate() < d.getDate())) a--;
  return a >= 0 && a < 130 ? a : null;
}
const fmtData = (d: Date | null): string => d ? d.toLocaleDateString('pt-BR') : '';
const pill = (v: unknown): string => v === 'S' ? '<span class="pill s">Sim</span>' : v === 'N' ? '<span class="pill n">Não</span>' : '<span class="pill x">—</span>';

// ── Sessão ──
function lerSessao(): Sessao | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO) || 'null');
    return s && s.expira > Date.now() ? s : null;
  } catch (e) { return null; }
}
function salvarSessao(s: Sessao) { try { sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(s)); } catch (e) {} }
function limparSessao() { try { sessionStorage.removeItem(CHAVE_SESSAO); } catch (e) {} }

async function api<T extends ApiResult>(payload: object): Promise<T> {
  const r = await fetch(ADMIN_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!r.ok) throw new Error('http ' + r.status);
  return r.json() as Promise<T>;
}

// ── Erros do painel ──
// Um erro de JavaScript vai para o log do servidor (acao erro_cliente) com o tipo, o
// arquivo:linha e a mensagem técnica, para a equipe corrigir sem pedir nada ao líder.
// Nada da tela nem do cadastro é enviado; cada erro vai uma vez, até 10 por página.
const errosEnviados = new Set<string>();
function reportarErro(erro: unknown, onde = '') {
  const e = erro instanceof Error ? erro : null;
  const texto = e ? e.message : String(erro);
  const linhaPilha = (e?.stack || '').split('\n').filter(l => /\.js:\d+/.test(l)).slice(0, 3).map(l => l.trim()).join(' < ');
  const local = (onde || linhaPilha).replace(/https?:\/\/[^/\s]+/g, '').trim();
  const chave = `${texto}|${local}`;
  if (errosEnviados.has(chave) || errosEnviados.size >= 10) return;
  errosEnviados.add(chave);
  const s = lerSessao();
  if (!s) return;
  api({ acao: 'erro_cliente', token: s.token, tipo: e?.name || 'Erro', onde: local, texto }).catch(() => {});
}
window.addEventListener('error', ev => reportarErro(ev.error || ev.message, ev.filename ? `${ev.filename.split('/').pop()}:${ev.lineno}:${ev.colno}` : ''));
window.addEventListener('unhandledrejection', ev => reportarErro(ev.reason));

// ── Login ──
$('passToggle').addEventListener('click', () => {
  const inp = $<HTMLInputElement>('senha');
  const mostrar = inp.type === 'password';
  inp.type = mostrar ? 'text' : 'password';
  $('passToggle').textContent = mostrar ? 'Ocultar' : 'Mostrar';
  $('passToggle').setAttribute('aria-pressed', String(mostrar));
});

$<HTMLInputElement>('usuario').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $<HTMLInputElement>('senha').focus(); } });

$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const msg = $('loginMsg');
  const usuario = $<HTMLInputElement>('usuario').value.trim();
  const senha = $<HTMLInputElement>('senha').value;
  msg.className = 'msg';
  if (!usuario || !senha) { msg.textContent = 'Informe usuário e senha.'; return; }

  const btn = $<HTMLButtonElement>('btnLogin');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Entrando...';
  msg.textContent = '';
  try {
    const r = await api<LoginResult>({ acao: 'login', usuario, senha });
    if (r.ok) {
      salvarSessao({ token: r.token, nome: r.nome, usuario: r.usuario || usuario.toLowerCase(), expira: Date.now() + (r.expiraEm - 60) * 1000 });
      $<HTMLInputElement>('senha').value = '';
      if (new URLSearchParams(location.search).get('studio') === '1') {
        location.assign('/design-system/');
        return;
      }
      entrar();
    } else if (r.erro === 'sem_escopo') {
      msg.textContent = 'Seu acesso ainda não foi configurado. Fale com a liderança da área.';
    } else if (r.erro === 'bloqueado') {
      msg.textContent = 'Muitas tentativas. Aguarde 15 minutos e tente de novo.';
    } else if (r.erro === 'login_limitado') {
      msg.textContent = 'Muitas tentativas no painel. Aguarde um minuto e tente de novo.';
    } else {
      msg.textContent = 'Usuário ou senha incorretos.';
    }
  } catch (err) {
    msg.textContent = 'Não foi possível conectar. Verifique a internet.';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Entrar';
  }
});

function mostrarLogin(aviso = '') {
  $('appView').classList.add('hidden');
  $('loginView').classList.remove('hidden');
  const msg = $('loginMsg');
  msg.className = aviso ? 'msg info' : 'msg';
  msg.textContent = aviso || '';
  setTimeout(() => $<HTMLInputElement>('usuario').focus(), 50);
}

function entrar() {
  const s = lerSessao();
  if (!s) return mostrarLogin();
  $('loginView').classList.add('hidden');
  $('appView').classList.remove('hidden');
  const nome = document.createElement('span'); // o nome nunca some quando falta espaço (Spec 031)
  nome.className = 'who-nome';
  nome.textContent = s.nome;
  $('whoami').replaceChildren(nome);
  carregar();
}

// Spec 031: no celular, setor e célula ficam numa folha atrás do botão "Filtros", com o número de filtros ativos.
function atualizarContadorFiltros() {
  const n = ['aSetor', 'aCelula'].filter(id => $<HTMLSelectElement>(id).value !== '').length;
  const c = $('aFiltrosN');
  c.textContent = String(n);
  c.hidden = n === 0;
  $('aFiltrosBtn').setAttribute('aria-label', n ? `Filtros, ${n} ${n === 1 ? 'ativo' : 'ativos'}` : 'Filtros');
}
function alternarFiltros(abrir?: boolean) {
  const aberta = $('aFiltrosFolha').classList.toggle('aberta', abrir);
  $('aFiltrosBtn').setAttribute('aria-expanded', String(aberta));
}
$('aFiltrosBtn').addEventListener('click', () => alternarFiltros());
$('aFiltrosFolha').addEventListener('keydown', e => { if (e.key === 'Escape') { alternarFiltros(false); $('aFiltrosBtn').focus(); } });
['fSetor', 'fCelula', 'gSetor', 'gCelula', 'aSetor', 'aCelula'].forEach(id => $(id).addEventListener('change', () => setTimeout(atualizarContadorFiltros)));
$('btnClear').addEventListener('click', () => setTimeout(atualizarContadorFiltros));
// montarFiltros refaz as opções ao entrar e ao limpar; os valores voltam logo depois, no mesmo ciclo.
const refazContador = new MutationObserver(atualizarContadorFiltros);
['aSetor', 'aCelula'].forEach(id => refazContador.observe($(id), { childList: true }));

$('btnLogout').addEventListener('click', () => {
  const s = lerSessao();
  if (s) {
    api({ acao: 'logout', token: s.token }).catch(() => {});
    fetch('/design-system/session', {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + s.token }, keepalive: true
    }).catch(() => {});
  }
  limparSessao();
  estado.regs = [];
  estado.usuarios = [];
  estado.usuariosCarregados = false;
  mostrarAba('acompanhar');
  mostrarLogin('Você saiu do painel.');
});
