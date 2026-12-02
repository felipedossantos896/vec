"use strict";
// ══════ ÁREA EM TELA CHEIA (Spec 016) ══════
// O mapa ocupa o espaço livre da tela; o conteúdo de baixo vive numa gaveta suspensa por
// cima do mapa. Aqui ficam as medidas (CSSOM, por causa do CSP), a gaveta (toque, arrasto,
// teclado) e a troca de lugar do painel e da ferramenta no celular. No computador (Spec 031)
// a gaveta vira a lista lateral à direita, recolhível, e o mapa deixa o espaço dela.
const palco = $('areaPalco');
const gaveta = $('gaveta');
const gvAlca = $('gvAlca');
const gvCorpo = $('gvCorpo');
const NAV_EMBAIXO = '(max-width: 1023px)'; // menu no topo e abas embaixo (ADR-0010)
const CELULAR = '(max-width: 720px), (max-height: 500px)'; // painel e ferramenta na gaveta (celular ou tela baixa)
const LATERAL = '(min-width: 1024px) and (min-height: 501px)'; // igual ao CSS de area-lateral.css
let estadoGaveta = 'recolhida';
let eraLateral = null;
const ehLateral = () => matchMedia(LATERAL).matches;
// Altura do topo e das abas de baixo, para o palco ocupar o resto da tela
function medirTela() {
    const embaixo = matchMedia(NAV_EMBAIXO).matches;
    const topo = embaixo ? (document.querySelector('.topbar')?.getBoundingClientRect().height || 0) : 0;
    const abas = embaixo ? ($('tabs').getBoundingClientRect().height || 0) : 0;
    document.documentElement.style.setProperty('--topo', `${Math.round(topo)}px`);
    document.documentElement.style.setProperty('--abas', `${Math.round(abas)}px`);
}
// Posição da gaveta: --gv-aberta (altura total) e --gv-h (quanto aparece). O Leaflet usa --gv-h
// para manter o zoom e a atribuição do OpenStreetMap sempre acima da gaveta.
function posicionarGaveta(h) {
    const alto = palco.clientHeight;
    const visivel = h ?? regrasGaveta.altura(estadoGaveta, alto);
    palco.style.setProperty('--gv-aberta', `${regrasGaveta.aberta(alto)}px`);
    palco.style.setProperty('--gv-h', `${regrasGaveta.reservaInferior(ehLateral(), visivel, alto)}px`);
}
function definirGaveta(estado, focarAlca = false) {
    estadoGaveta = estado;
    const aberta = estado === 'aberta';
    gaveta.dataset.estado = estado;
    gvAlca.setAttribute('aria-expanded', String(aberta));
    gvAlca.setAttribute('aria-label', regrasGaveta.rotuloAlca(ehLateral(), aberta));
    gvCorpo.inert = !aberta; // recolhida, o conteúdo sai da ordem de Tab
    if (aberta && !ehLateral())
        mapaLeaflet?.closePopup(); // a gaveta cobre o mapa: o cartão fecha (a lista lateral não cobre)
    posicionarGaveta();
    if (focarAlca)
        gvAlca.focus({ preventScroll: true });
}
function abrirGaveta() { if (estadoGaveta !== 'aberta')
    definirGaveta('aberta'); }
// No celular, painel e ferramenta ficam dentro da gaveta.
function arrumarPaineis() {
    const cel = matchMedia(CELULAR).matches;
    const painel = $('areaPainel'), ferr = $('areaFerrPainel');
    if (cel && painel.parentElement !== $('gvSlotPainel'))
        $('gvSlotPainel').appendChild(painel);
    if (!cel && painel.parentElement !== palco)
        palco.insertBefore(painel, $('mapaVazio'));
    if (cel && ferr.parentElement !== $('gvSlotFerr'))
        $('gvSlotFerr').appendChild(ferr);
    if (!cel && ferr.parentElement !== palco)
        palco.insertBefore(ferr, gaveta);
}
// Lista lateral: a lista de pessoas vem antes do resto do conteúdo e fica toda à mostra; os
// nomes são o que se aponta para destacar o marcador. Ao voltar para a gaveta, tudo como antes.
function arrumarLateral(lateral) {
    const lista = $('areaLista'), conteudo = $('aConteudo');
    if (lateral) {
        if (lista.nextElementSibling !== conteudo)
            lista.after(conteudo);
        lista.open = true;
        abrirAreasDaLista();
    }
    else if (conteudo.nextElementSibling !== lista)
        lista.before(conteudo);
}
function abrirAreasDaLista() {
    if (ehLateral())
        $('mapaLista').querySelectorAll('details').forEach(d => { d.open = true; });
}
// A lista é refeita a cada filtro: as áreas novas também já nascem abertas
new MutationObserver(abrirAreasDaLista).observe($('mapaLista'), { childList: true });
// Passar o mouse ou focar um nome da lista destaca o marcador no mapa
const linhaDoNome = (alvo) => {
    const b = alvo instanceof Element ? alvo.closest('.mapa-nomes li')?.querySelector('[data-mapa-pessoa]') : null;
    return b ? Number(b.dataset.mapaPessoa) : null;
};
const aoApontarNome = (e) => { const l = linhaDoNome(e.target); if (l !== null && ehLateral())
    destacarNoMapa(l); };
const aoSairDoNome = (e) => { if (linhaDoNome(e.target) !== null)
    destacarNoMapa(null); };
$('mapaLista').addEventListener('mouseover', aoApontarNome);
$('mapaLista').addEventListener('focusin', aoApontarNome);
$('mapaLista').addEventListener('mouseout', aoSairDoNome);
$('mapaLista').addEventListener('focusout', aoSairDoNome);
// Recuos do mapa para o enquadramento (Spec 016): barra de filtros, painel, ferramenta e gaveta
// (embaixo) ou lista lateral (à direita, Spec 031)
function folgasMapa() {
    const p = $('mapaCanvas').getBoundingClientRect();
    const filtros = document.querySelector('.area-filtros')?.getBoundingClientRect();
    const topo = Math.max(24, filtros ? filtros.bottom - p.top + 16 : 24);
    const painel = $('areaPainel');
    const esq = painel.parentElement === palco ? painel.getBoundingClientRect().right - p.left + 24 : 24;
    const ferr = $('areaFerrPainel');
    const lateral = ehLateral();
    const esqFerr = !ferr.hidden && ferr.parentElement === palco ? ferr.getBoundingClientRect().left : null;
    const esqLista = lateral && gaveta.getClientRects().length ? gaveta.getBoundingClientRect().left : null; // escondida com a ferramenta aberta
    return { paddingTopLeft: [esq, topo], paddingBottomRight: [regrasGaveta.folgaDireita(p.right, esqFerr, esqLista), regrasGaveta.folgaBaixo(lateral)] };
}
// ── Arrasto da alça: acompanha o dedo ou o mouse; ao soltar, vai para o estado mais próximo ──
let arrasto = null;
let ignorarClique = false;
gvAlca.addEventListener('pointerdown', e => {
    if (e.button !== 0 || ehLateral())
        return; // a lista lateral só abre e fecha, não se arrasta
    const h0 = regrasGaveta.altura(estadoGaveta, palco.clientHeight);
    arrasto = { y0: e.clientY, h0, y: e.clientY, t: performance.now(), v: 0, moveu: false };
    gvAlca.setPointerCapture(e.pointerId);
});
gvAlca.addEventListener('pointermove', e => {
    if (!arrasto)
        return;
    const agora = performance.now();
    if (!arrasto.moveu && Math.abs(e.clientY - arrasto.y0) < 6)
        return; // ainda é um toque
    arrasto.moveu = true;
    gaveta.classList.add('arrastando');
    arrasto.v = (arrasto.y - e.clientY) / Math.max(agora - arrasto.t, 1); // > 0 subindo
    arrasto.y = e.clientY;
    arrasto.t = agora;
    posicionarGaveta(arrasto.h0 + (arrasto.y0 - e.clientY));
});
const soltarAlca = (e) => {
    const a = arrasto;
    arrasto = null;
    if (!a)
        return;
    if (gvAlca.hasPointerCapture(e.pointerId))
        gvAlca.releasePointerCapture(e.pointerId);
    gaveta.classList.remove('arrastando');
    if (!a.moveu)
        return; // o clique cuida do toque
    ignorarClique = true;
    const h = a.h0 + (a.y0 - e.clientY);
    definirGaveta(regrasGaveta.soltar(h, a.v, palco.clientHeight));
};
gvAlca.addEventListener('pointerup', soltarAlca);
gvAlca.addEventListener('pointercancel', soltarAlca);
// Toque, clique, Enter e Espaço alternam
gvAlca.addEventListener('click', () => {
    if (ignorarClique) {
        ignorarClique = false;
        return;
    }
    definirGaveta(estadoGaveta === 'aberta' ? 'recolhida' : 'aberta');
});
// Esc recolhe a gaveta (depois do cartão do mapa, que fecha primeiro)
document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || estado.aba !== 'acompanhar' || estadoGaveta !== 'aberta')
        return;
    if (ehLateral() && !gaveta.contains(document.activeElement))
        return; // a lista lateral não atrapalha o Esc do mapa
    if (document.querySelector('dialog[open]'))
        return;
    definirGaveta('recolhida', true);
});
// Tamanho: tela, giro do celular e barra do navegador (dvh) mudam o palco
function aoMudarTamanho() {
    medirTela();
    arrumarPaineis();
    const lateral = ehLateral();
    if (lateral !== eraLateral) { // cruzou os 1024 px (ou é a primeira vez): cada modo tem seu estado inicial
        eraLateral = lateral;
        arrumarLateral(lateral);
        definirGaveta(regrasGaveta.estadoInicial(lateral));
    }
    posicionarGaveta();
    mapaLeaflet?.invalidateSize();
}
// O painel aparece depois do login: medir quando o topo, as abas ou o palco mudam de tamanho
const observador = new ResizeObserver(() => { if (!arrasto)
    aoMudarTamanho(); });
[palco, $('tabs'), document.querySelector('.topbar')].forEach(el => { if (el)
    observador.observe(el); });
addEventListener('resize', aoMudarTamanho);
matchMedia(CELULAR).addEventListener('change', aoMudarTamanho);
document.body.classList.toggle('na-area', estado.aba === 'acompanhar'); // a Área é a tela inicial
matchMedia(LATERAL).addEventListener('change', aoMudarTamanho);
aoMudarTamanho();
