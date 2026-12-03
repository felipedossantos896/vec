// ══════ ÁREA (Spec 009, ADR-0010) ══════
function naLente(lente: string, r: Registro): boolean {
  if (lente === 'semDisc') return SITUACOES.semDiscipulador.f(r);
  if (lente === 'servir') return algum(POTENCIAL)(r);
  return true;
}

const ICONE_LENTE: Record<string, string> = { todos: 'pessoas', semDisc: 'aviso', servir: 'feito' };

function renderPainelArea(base: Registro[]) {
  const celulas = [...new Set(base.map(r => r.celula).filter(Boolean))] as string[];
  const contagens = Object.fromEntries(regrasArea.LENTES.map(([k]) => [k, k === 'todos' ? base.length : base.filter(r => naLente(k, r)).length]));
  const cartoes = regrasArea.cartoes(contagens, estado.lente);
  // Os números do topo são os filtros do mapa (Spec 031 R2); a gaveta do celular repete o resumo em chips.
  const cards = cartoes.map(c =>
    `<li><button type="button" class="ap-card${c.alerta ? ' alerta' : ''}" data-lente="${c.lente}" aria-pressed="${c.ativo}">${icone(ICONE_LENTE[c.lente] || '')}<span>${c.rotulo}</span><b>${c.n}</b></button></li>`).join('');
  renderChipsGaveta(cartoes);
  // Cada célula da lista filtra o mapa; um segundo clique volta para todas.
  const legenda = celulas.sort((a, b) => a.localeCompare(b, 'pt-BR')).map(c =>
    `<li><button type="button" class="ap-cel" data-cel="${esc(c)}" aria-pressed="${estado.celula === c}"><span class="ap-anel" data-cor="${corDaCelula(c)}" aria-hidden="true"></span><span class="ap-nome">${esc(c)}</span><b>${base.filter(r => r.celula === c).length}</b></button></li>`).join('');
  const semCelula = regrasArea.linhaSemCelula(base.filter(SITUACOES.semCelula.f).length);
  const lista = legenda + (semCelula ? `<li class="ap-sem"><span class="ap-anel ap-anel-sem" aria-hidden="true"></span><span class="ap-nome">${semCelula.rotulo}</span><b>${semCelula.n}</b></li>` : '');
  // "Nova pessoa" mora na faixa de filtros acima do mapa (data-nova-pessoa), não mais aqui.
  $('areaPainel').innerHTML = `<h2>Visão geral</h2><ul class="ap-cards">${cards}</ul>
    ${lista ? `<p class="ap-kick">${regrasArea.tituloCelulas(!!estado.celula)}</p><ul class="ap-leg">${lista}</ul>` : ''}`;
  $('areaSub').textContent = `${plural(base.length, 'pessoa', 'pessoas')} em ${plural(celulas.length, 'célula', 'células')}. Selecione um rosto para ver a pessoa e agir.`;
}

// Celular: a gaveta recolhida mostra os mesmos números como chips. Ficam num elemento próprio
// logo após a alça, porque a alça é um botão e botão dentro de botão não é válido.
function renderChipsGaveta(cartoes: CartaoLente[]) {
  let chips = document.getElementById('gvChips');
  if (!chips) {
    chips = document.createElement('div');
    chips.id = 'gvChips';
    chips.className = 'gv-chips';
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', 'Filtrar o mapa');
    $('gvAlca').insertAdjacentElement('afterend', chips);
    chips.addEventListener('click', e => {
      const lente = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-lente]') : null;
      if (lente) trocarLente(lente.dataset.lente || 'todos', '#gvChips');
    });
  }
  chips.innerHTML = cartoes.map(c =>
    `<button type="button" class="gv-chip${c.alerta ? ' alerta' : ''}" data-lente="${c.lente}" aria-pressed="${c.ativo}">${c.alerta ? icone('aviso') : ''}<span class="gv-chip-txt">${c.chip}</span></button>`).join('');
}

function trocarLente(clicada: string, raiz: string) {
  estado.lente = regrasArea.proximaLente(estado.lente, clicada);
  renderArea(); renderMapa();
  document.querySelector<HTMLButtonElement>(`${raiz} [data-lente="${clicada}"]`)?.focus();
}

function renderArea() {
  if (estado.aba !== 'acompanhar') return;
  const base = baseIndicadores();
  renderPainelArea(base);
  const onde = estado.celula || estado.setor;
  $('gvResumo').textContent = `${plural(base.length, 'pessoa', 'pessoas')} ${onde ? `em ${onde}` : 'na área'}`;
}

$('areaPainel').addEventListener('click', e => {
  const alvo = e.target instanceof Element ? e.target : null;
  const lente = alvo?.closest<HTMLElement>('[data-lente]');
  if (lente) { trocarLente(lente.dataset.lente || 'todos', '#areaPainel'); return; }
  const cel = alvo?.closest<HTMLElement>('[data-cel]');
  if (cel) {
    const nome = cel.dataset.cel || '';
    estado.celula = estado.celula === nome ? '' : nome;
    renderTudo();
    $('areaPainel').querySelector<HTMLButtonElement>(`[data-cel="${CSS.escape(nome)}"]`)?.focus();
  }
});

$('areaModos').addEventListener('click', e => {
  const modo = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('[data-modo]') : null;
  if (modo && modo.dataset.modo !== estado.ferramenta) abrirFerramenta(modo.dataset.modo || '');
});

// Ferramenta no mapa (Spec 009): o painel abre ao lado do mapa e o mapa desenha as casas
// (anfitrião) ou os grupos (multiplicação). Uma de cada vez.
function abrirFerramenta(id: string) {
  estado.ferramenta = id;
  $('areaModos').querySelectorAll<HTMLButtonElement>('[data-modo]').forEach(botao => {
    botao.setAttribute('aria-pressed', String(botao.dataset.modo === id));
  });
  const aberta = id === 'anfPainel' || id === 'multPainel';
  ['anfPainel', 'multPainel'].forEach(k => { const d = $<HTMLDetailsElement>(k); d.open = k === id; d.hidden = !!aberta && k !== id; });
  $('areaFerrPainel').hidden = !aberta;
  document.querySelector('.area-palco')?.classList.toggle('modo-ferr', aberta);
  // No celular a ferramenta fica no topo da gaveta (Spec 016): abre a gaveta e mostra
  if (aberta && matchMedia(CELULAR).matches) { abrirGaveta(); $('gvCorpo').scrollTop = 0; }
  renderMapa();
  if (aberta) $<HTMLDetailsElement>(id).querySelector<HTMLElement>('summary')?.focus({ preventScroll: true });
  else $('areaModos').querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
}
$('areaFerrPainel').addEventListener('click', e => {
  if (e.target instanceof Element && e.target.closest('[data-ferr-sair]')) abrirFerramenta('');
});
// O resumo do painel não fecha a ferramenta: quem sai é o "Voltar ao mapa".
['anfPainel', 'multPainel'].forEach(k => $(k).querySelector('summary')?.addEventListener('click', e => { if (estado.ferramenta === k) e.preventDefault(); }));
