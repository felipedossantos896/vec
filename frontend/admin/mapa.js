"use strict";
// ══════ MAPA DE MEMBROS (Spec 003) ══════
// Leaflet (versionado em admin/vendor/leaflet) com o fundo Positron do OpenFreeMap,
// vetorial via MapLibre (Spec 028); o OpenStreetMap fica como alternativa. Cada
// marcador é uma área de ~300 m com a contagem de pessoas; o endereço exato fica só
// na ficha. A lista abaixo do mapa tem o mesmo conteúdo e funciona sem ele.
// Política de tiles do OSM: atribuição sempre visível, sem pré-carga nem uso offline.
const TILES_OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATRIBUICAO_OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Reportar erro no mapa</a>';
// Positron do OpenFreeMap: gratuito, sem chave e sem conta (Spec 028).
const ESTILO_VETORIAL = 'https://tiles.openfreemap.org/styles/positron';
const ATRIBUICAO_VETORIAL = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
const ZOOM_MAX = 18; // aproxima o mapa-base; só o ponto confirmado é exato (Spec 030)
const ZOOM_ENQUADRAMENTO = 14;
const ZOOM_TILES = ZOOM_MAX + 1; // detectRetina reduz em um o teto efetivo da camada no Leaflet 1.9.4
const RECARREGAR_APOS_MS = 60000;
let dadosMapa = null;
let mapaCarregadoEm = 0;
let mapaLeaflet = null;
let camadaGrupos = null;
let camadaFerr = null; // casas e linhas da ferramenta aberta (Spec 009)
let camadaOSM = null;
let camadaVetorial = null;
const regDe = (id) => estado.regs.find(r => r.linha === id);
function nomesMapa(ids) {
    const regs = ids.map(regDe).filter((r) => Boolean(r)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    return `<ul class="mapa-nomes">${regs.map(r => `<li><button type="button" class="btn-link" data-mapa-pessoa="${r.linha}" title="${esc(regrasNomes.completo(r.nome))}">${esc(nomeCurto(r))}</button> <span class="nota-fraca">${celulaOuPapel(r)}</span></li>`).join('')}</ul>`;
}
// ── Lista das pessoas (Spec 031): plana, sem discipulador primeiro, com busca por nome ──
// Cada linha é um botão: rosto com o anel da célula, nome, célula e, se faltar, o chip de aviso.
let filtroDaLista = null;
const rotuloCelulaLista = (r) => regrasLideranca.ehLider(r) ? esc(regrasLideranca.rotuloCurto(r)) : esc(String(r.celula || 'Sem célula'));
function linhaPessoa(r, semDisc) {
    const semCelula = anelDoRosto(r) === 'sem-celula';
    return `<li${semDisc ? ' class="sem-disc"' : ''}><button type="button" class="li-btn${semCelula ? ' li-sem-celula' : ''}" data-mapa-pessoa="${r.linha}" data-cor="${corDoRosto(r)}" title="${esc(regrasNomes.completo(r.nome))}">${avatar(r, 'av-lista')}<span class="li-texto"><b class="li-nome">${esc(nomeCurto(r))}</b><span class="li-cel">${rotuloCelulaLista(r)}</span></span>${semDisc ? '<span class="li-chip">Sem discipulador</span>' : ''}</button></li>`;
}
function renderListaMapa(f = filtroDaLista) {
    filtroDaLista = f;
    if (!f)
        return;
    const busca = $('listaBusca').value;
    const achar = (ids) => ids.map(regDe).filter((r) => !!r && regrasLista.casa(r.nome, busca));
    const noMapa = regrasLista.ordenar(f.grupos.flatMap(g => achar(g.linhas)).map(r => ({ r, nome: r.nome, semDisc: naLente('semDisc', r) })));
    const secao = (titulo, ids, nota = '') => {
        const achadas = achar(ids).map(r => r.linha);
        return achadas.length
            ? `<details class="mapa-sec"><summary>${titulo} · ${regrasMapa.pessoas(achadas.length)}</summary>${nota ? `<p class="field-hint">${nota}</p>` : ''}${nomesMapa(achadas)}</details>` : '';
    };
    const semPosicao = secao('Localizadas só pela cidade', f.soCidade, 'O endereço foi encontrado só no nível da cidade; confira a rua na ficha.') +
        secao('Endereço não localizado', f.naoLocalizados, 'Confira o endereço na ficha.') +
        secao('Aguardando localização', f.pendentes, 'A posição é calculada logo depois de salvar o endereço.') +
        secao('Sem endereço cadastrado', f.semEndereco);
    $('mapaLista').innerHTML =
        (noMapa.length ? `<ul class="lista-pessoas">${noMapa.map(i => linhaPessoa(i.r, i.semDisc)).join('')}</ul>` : '') +
            (semPosicao ? `<h2 class="mapa-h">Sem posição no mapa</h2>${semPosicao}` : '') +
            (!noMapa.length && !semPosicao && busca.trim() ? '<p class="field-hint lista-vazia">Ninguém com esse nome.</p>' : '');
}
$('listaBusca').addEventListener('input', () => renderListaMapa());
// Casas do ranking aberto (até 4), na posição aproximada da área de quem recebe.
function casasNoMapa() {
    if (estado.ferramenta !== 'anfPainel' || !dadosMapa)
        return [];
    const d = rankingCache.get(celulaDoRanking())?.dados;
    if (!d)
        return [];
    return (d.casas || []).slice(0, 4).map(c => {
        const g = dadosMapa.grupos.find(x => x.linhas.includes(c.linha));
        return g ? { lat: g.lat, lng: g.lng, linha: c.linha, nome: regDe(c.linha)?.nome || `Cadastro nº ${c.linha}` } : null;
    }).filter((x) => Boolean(x));
}
// Grupo (A ou B) de quem está no ponto, quando a multiplicação está aberta.
function grupoMult(linha) {
    if (estado.ferramenta !== 'multPainel' || !multAtual || linha === undefined)
        return '';
    const i = multAtual.grupos.findIndex(g => g.linhas.includes(linha));
    return i < 0 ? '' : i === 0 ? 'A' : 'B';
}
// Papel e destaques da pessoa no mapa (Spec 014): líder de célula e casa vêm do servidor
const pessoaNoMapa = (r) => ({
    papel: r.papel, setor: r.setor,
    destaque: dadosMapa?.destaques?.[String(r.linha)]
});
// Selos no canto do rosto: liderança em cima, casa da célula embaixo
function selosHtml(r) {
    const s = regrasMapa.selos(pessoaNoMapa(r));
    return ['cima', 'baixo'].map(k => {
        const selo = s[k];
        return selo ? `<span class="selo selo-${k}" data-selo="${selo}">${icone(selo, { rotulo: regrasMapa.NOME_SELO[selo] })}</span>` : '';
    }).join('');
}
// Anel do rosto (Spec 031): cor da célula; neutro para líder de área ou setor; cinza tracejado
// sem célula. Na multiplicação, o anel é o do grupo A ou B.
const anelDoRosto = (r) => grupoMult(r.linha) ? 'celula'
    : regrasMapa.anel({ lider: regrasLideranca.ehLider(r), celula: String(r.celula || '') });
// Rosto do pino: anel, anel grosso na casa da célula e os selos. Num grupo, o "!" de cada
// rosto dá lugar ao selo único do grupo (comAviso: false).
function rostoPin(r, cor, comAviso = true) {
    const casa = regrasMapa.selos(pessoaNoMapa(r)).baixo === 'casa';
    const anel = anelDoRosto(r);
    return `<span class="rp${casa ? ' rp-casa' : ''}${anel === 'sem-celula' ? ' rp-sem-celula' : ''}" data-cor="${cor}">${avatar(r, 'av-pin')}${selosHtml(r)}${comAviso ? seloCuidado(r) : ''}</span>`;
}
// "Ana Souza, líder de setor" para os rótulos acessíveis
function nomeComPapel(r) {
    const papeis = regrasMapa.papeisDoCard(pessoaNoMapa(r)).map(p => p.texto.charAt(0).toLowerCase() + p.texto.slice(1));
    return [nomeCurto(r), ...papeis].join(', ');
}
const avisoNoMapa = (r) => r && naLente('semDisc', r) ? 'Sem discipulador' : '';
const nomeDoMarcador = (r) => [nomeComPapel(r), avisoNoMapa(r)].filter(Boolean).join(', ');
const seloCuidado = (r) => avisoNoMapa(r)
    ? ' <span class="rp-cuidado" aria-hidden="true" title="Sem discipulador">!</span>' : '';
// Cor do anel do rosto: a da célula; neutra para líder de área ou de setor
const corDoRosto = (r) => regrasLideranca.ehLider(r) ? regrasCelula.SEM_COR : corDaCelula(r.celula);
// Cartão (Spec 017, sobre a 014; redesign na Spec 031): rosto grande, nome curto, "● célula · papel",
// chips (discipulador, pronto para servir, outros papéis), "Último contato: …" numa linha, ação de
// contato (WhatsApp) e "Ver perfil", e a posição por último. O "x" tem 44 px.
function cartaoPessoa(r) {
    const p = pessoaNoMapa(r);
    const celula = regrasLideranca.ehMembro(r) ? String(r.celula || '') : '';
    const sub = regrasMapa.subtituloCartao(p, celula);
    const url = regrasArea.whatsapp(r.telefone);
    const nome = nomeCurto(r);
    const contato = url ? `<a class="b-contato" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="Entrar em contato com ${esc(nome)} pelo WhatsApp">${icone('whatsapp', { classe: 'ic-18' })}WhatsApp</a>` : '';
    const ponto = celula ? `<i class="cs-ponto" data-cor="${corDoRosto(r)}"></i>` : '';
    const chips = regrasMapa.chipsDoCartao(sub.extras, { discipulador: r.discipulador, semDisc: naLente('semDisc', r), servir: naLente('servir', r) });
    const chipHtml = (c) => {
        if (c.tipo === 'disc')
            return `<li class="cc cc-disc"><span class="cc-ic">${icone('feito')}</span>${esc(c.texto)}</li>`;
        if (c.tipo === 'sem-disc')
            return `<li class="cc cc-sem-disc"><span class="cc-ic">${icone('aviso')}</span>${esc(c.texto)}</li>`;
        if (c.tipo === 'servir')
            return `<li class="cc cc-servir">${esc(c.texto)}</li>`;
        return `<li class="cc cc-papel" data-selo="${c.selo}"${c.selo === 'celula' ? ` data-cor="${corDaCelula(p.destaque.liderCelula[0])}"` : ''}><span class="cp-ic">${icone(c.selo)}</span>${esc(c.texto)}</li>`;
    };
    const agora = new Date();
    const ultimoContato = parseData(r.ultimoContato);
    const proximoContato = parseData(r.proximoContato);
    const alerta = regrasPessoas.situacaoContato(ultimoContato, proximoContato, agora).alerta;
    const quando = ultimoContato ? regrasPessoas.haQuanto(ultimoContato, agora) : 'nenhum';
    const exato = exatoNoMapa(r);
    return `<div class="cartao">
    <button type="button" class="cartao-x" data-cartao-fechar aria-label="Fechar o cartão" title="Fechar">${icone('fecharFino')}</button>
    <div class="cartao-topo"><span class="cartao-rosto" data-cor="${corDoRosto(r)}">${avatar(r, 'av-c')}</span>
      <div><b class="cartao-nome" title="${esc(regrasNomes.completo(r.nome))}">${esc(nome)}</b><span class="cartao-sub">${ponto}${esc(sub.texto)}</span></div></div>
    ${chips.length ? `<ul class="cartao-chips">${chips.map(chipHtml).join('')}</ul>` : ''}
    <div class="cartao-contato" data-alerta="${alerta ? 'sim' : 'nao'}"><span class="cc-relogio">${icone('relogio')}</span><span class="cc-rot">Último contato:</span><strong class="cc-val">${esc(quando)}</strong>${proximoContato ? `<span class="cc-prox">· Próximo: ${esc(proximoContato.toLocaleDateString('pt-BR'))}</span>` : ''}</div>
    <div class="cartao-a">${contato}<button type="button" class="b-perfil" data-mapa-pessoa="${r.linha}" aria-label="Ver o perfil de ${esc(nome)}">Ver perfil ${icone('seguir', { classe: 'ic-16' })}</button></div>
    <p class="cartao-pos${exato ? ' exato' : ''}">${exato ? 'Ponto confirmado na ficha' : 'Posição aproximada · raio de ~300 m'}</p>
  </div>`;
}
// Ponto confirmado e autorizado para o mapa (Spec 030); o resto fica na área aproximada.
const exatoNoMapa = (r) => !!dadosMapa?.grupos.some(g => g.exato && g.linhas.includes(r.linha));
let mapaPedindo = false; // evita pedir o mapa de novo enquanto um pedido está no ar
async function carregarMapa() {
    const s = lerSessao();
    if (!s || mapaPedindo)
        return;
    mapaPedindo = true;
    $('mapaStatus').textContent = 'Carregando mapa…';
    try {
        const res = await api({ acao: 'mapa', token: s.token });
        if (!res.ok) {
            if (res.erro === 'sessao') {
                limparSessao();
                mostrarLogin('Sua sessão expirou. Entre novamente.');
                return;
            }
            $('mapaStatus').textContent = 'Não foi possível carregar o mapa. Atualize o painel e tente de novo.';
            return;
        }
        dadosMapa = { grupos: res.grupos, soCidade: res.soCidade, naoLocalizados: res.naoLocalizados, pendentes: res.pendentes, destaques: res.destaques || {} };
        mapaCarregadoEm = Date.now();
        renderMapa();
    }
    catch (err) {
        $('mapaStatus').textContent = 'Não foi possível conectar. Verifique a internet.';
    }
    finally {
        mapaPedindo = false;
    }
}
// Chamado ao abrir a aba: recarrega se os dados estiverem velhos.
function abrirMapa() {
    renderPainelAnfitriao();
    renderPainelMultiplicacao();
    if (!dadosMapa || Date.now() - mapaCarregadoEm > RECARREGAR_APOS_MS)
        carregarMapa();
    else
        renderMapa();
}
function iniciarLeaflet() {
    if (mapaLeaflet) {
        mapaLeaflet.invalidateSize();
        return true;
    }
    if (typeof L === 'undefined') {
        $('mapaCanvas').classList.add('hidden');
        $('mapaAviso').textContent = 'O mapa não pôde ser carregado. A lista abaixo mostra as mesmas áreas.';
        return false;
    }
    const animar = !matchMedia('(prefers-reduced-motion: reduce)').matches; // o Leaflet não respeita sozinho
    mapaLeaflet = L.map('mapaCanvas', { maxZoom: ZOOM_MAX, minZoom: 4, zoomAnimation: animar, fadeAnimation: animar, markerZoomAnimation: animar, zoomControl: false });
    const noComputador = matchMedia('(min-width: 721px) and (min-height: 501px)');
    const zoom = new (ZoomEnquadrar())({ position: noComputador.matches ? 'topright' : 'bottomright' }).addTo(mapaLeaflet);
    mapaLeaflet.attributionControl.setPrefix(false);
    adicionarControlesDoMapa(); // antes da escala: o "i" fica ao lado dela
    const escala = L.control.scale({ position: 'bottomleft', imperial: false, maxWidth: 70 }).addTo(mapaLeaflet);
    // Computador: "i" e escala embaixo à direita (a legenda ocupa a esquerda); celular: à esquerda
    const posicionar = (computador) => {
        zoom.setPosition(computador ? 'topright' : 'bottomright');
        for (const c of [escala, infoCreditos, mapaLeaflet.attributionControl])
            c.setPosition(computador ? 'bottomright' : 'bottomleft');
    };
    posicionar(noComputador.matches);
    noComputador.addEventListener('change', e => posicionar(e.matches));
    // O adaptador do MapLibre precisa de centro e zoom: entra quando o mapa já foi enquadrado.
    if (typeof maplibregl !== 'undefined' && typeof L.maplibreGL === 'function')
        mapaLeaflet.whenReady(() => { if (!iniciarFundoVetorial())
            usarFundoOSM(); });
    else
        usarFundoOSM();
    camadaGrupos = L.layerGroup().addTo(mapaLeaflet);
    matchMedia(ALVOS_MAPA).addEventListener('change', () => { if (estado.aba === 'acompanhar' && ultimoFiltro)
        desenharGrupos(ultimoFiltro); });
    ligarCartaoMapa();
    camadaFerr = L.layerGroup().addTo(mapaLeaflet);
    return true;
}
// Spec 031 (rodada 2): no computador, + e − ganham um terceiro botão, "Mostrar todas as
// pessoas" (enquadrar), numa só coluna de 44 px.
const ZoomEnquadrar = () => L.Control.Zoom.extend({
    onAdd(mapa) {
        const caixa = L.Control.Zoom.prototype.onAdd.call(this, mapa);
        const b = this._createButton('', 'Mostrar todas as pessoas', 'mapa-enquadrar', caixa, recentralizarMapa);
        b.innerHTML = icone('enquadrar');
        b.setAttribute('aria-label', 'Mostrar todas as pessoas');
        return caixa;
    }
});
// Spec 031 (R4, rodada 2): créditos recolhidos num "i" (continuam a um toque), junto da escala,
// e, no celular, só um botão de recentralizar, à direita, acima da gaveta.
let infoCreditos = null;
function adicionarControlesDoMapa() {
    mapaLeaflet.attributionControl.setPosition('bottomleft');
    const creditos = mapaLeaflet.attributionControl.getContainer();
    creditos.id = 'mapaCreditos';
    const Info = L.Control.extend({
        options: { position: 'bottomleft' },
        onAdd() {
            const caixa = L.DomUtil.create('div', 'leaflet-bar mapa-ctl mapa-info');
            const b = L.DomUtil.create('button', '', caixa);
            b.type = 'button';
            b.textContent = 'i';
            b.setAttribute('aria-label', 'Créditos do mapa');
            b.setAttribute('aria-expanded', 'false');
            b.setAttribute('aria-controls', 'mapaCreditos');
            const alternar = (abrir) => b.setAttribute('aria-expanded', String(creditos.classList.toggle('aberta', abrir)));
            b.addEventListener('click', () => alternar());
            caixa.addEventListener('keydown', (e) => { if (e.key === 'Escape') {
                alternar(false);
                b.focus();
            } });
            mapaLeaflet.on('click movestart', () => alternar(false));
            L.DomEvent.disableClickPropagation(caixa);
            return caixa;
        }
    });
    const Recentralizar = L.Control.extend({
        options: { position: 'bottomright' },
        onAdd() {
            const caixa = L.DomUtil.create('div', 'leaflet-bar mapa-ctl mapa-recentralizar');
            const b = L.DomUtil.create('button', '', caixa);
            b.type = 'button';
            b.innerHTML = icone('enquadrar');
            b.setAttribute('aria-label', 'Mostrar todas as pessoas');
            b.addEventListener('click', recentralizarMapa);
            L.DomEvent.disableClickPropagation(caixa);
            return caixa;
        }
    });
    infoCreditos = new Info().addTo(mapaLeaflet);
    new Recentralizar().addTo(mapaLeaflet);
}
// Volta ao enquadramento que mostra todos (o mesmo de renderMapa), descontando os painéis.
function recentralizarMapa() {
    const pontos = [...(ultimoFiltro?.grupos ?? []).map(g => [g.lat, g.lng]), ...casasNoMapa().map(c => [c.lat, c.lng])];
    if (!mapaLeaflet || !pontos.length)
        return;
    mapaLeaflet.fitBounds(L.latLngBounds(pontos), { maxZoom: ZOOM_ENQUADRAMENTO, ...folgasMapa(), animate: !semMovimento() });
}
// Mapa base mais limpo: sem escudos de rodovia e com os rótulos de bairro mais claros (Spec 031).
// Tolerante: se o estilo mudar e a camada não existir, nada acontece.
const CAMADAS_ESCUDO = ['highway-shield-non-us', 'highway-shield-us-interstate', 'road_shield_us'];
const CAMADAS_BAIRRO = [['label_other', '#8a909b'], ['label_village', '#767c88']];
function simplificarFundoVetorial(mapa) {
    try {
        CAMADAS_ESCUDO.forEach(id => { if (mapa.getLayer(id))
            mapa.setLayoutProperty(id, 'visibility', 'none'); });
        CAMADAS_BAIRRO.forEach(([id, cor]) => { if (mapa.getLayer(id))
            mapa.setPaintProperty(id, 'text-color', cor); });
    }
    catch { /* o fundo segue como veio do estilo */ }
}
// O OpenStreetMap entra quando o MapLibre não carregou, não há WebGL ou o estilo falhou.
function usarFundoOSM() {
    if (camadaVetorial) {
        mapaLeaflet.removeLayer(camadaVetorial);
        mapaLeaflet.attributionControl.removeAttribution(ATRIBUICAO_VETORIAL);
        camadaVetorial = null;
    }
    $('mapaCanvas').classList.remove('mapa-vetorial');
    camadaOSM || (camadaOSM = L.tileLayer(TILES_OSM, { maxZoom: ZOOM_TILES, detectRetina: true, attribution: ATRIBUICAO_OSM }));
    if (!mapaLeaflet.hasLayer(camadaOSM))
        camadaOSM.addTo(mapaLeaflet).bringToBack();
}
function iniciarFundoVetorial() {
    try {
        maplibregl.setWorkerUrl('/admin/vendor/maplibre/maplibre-gl-csp-worker.js');
        const camada = L.maplibreGL({ style: ESTILO_VETORIAL, interactive: false, attributionControl: false });
        camada.addTo(mapaLeaflet);
        mapaLeaflet.attributionControl.addAttribution(ATRIBUICAO_VETORIAL); // o adaptador não repassa a atribuição
        camadaVetorial = camada;
        $('mapaCanvas').classList.add('mapa-vetorial');
        const mapa = camada.getMaplibreMap();
        // Erro antes do primeiro desenho completo (estilo, fontes, WebGL): volta ao OSM.
        // Depois disso, um tile que falhe isolado não troca o fundo inteiro.
        let pronto = false;
        mapa.once('idle', () => { pronto = true; });
        mapa.once('load', () => simplificarFundoVetorial(mapa));
        mapa.on('error', () => { if (camadaVetorial === camada && !pronto)
            usarFundoOSM(); });
        return true;
    }
    catch {
        camadaVetorial = null;
        return false;
    }
}
function renderMapa() {
    if (estado.aba !== 'acompanhar')
        return; // o mapa fica no topo da Área (Spec 009)
    renderArea();
    // A Área é a tela inicial: na primeira vez o mapa se carrega sozinho.
    if (!dadosMapa) {
        carregarMapa();
        renderPainelAnfitriao();
        renderPainelMultiplicacao();
        return;
    }
    // Membros e líderes (Spec 014); as contas das células e os indicadores seguem só com membros
    const base = baseMapa();
    const f = regrasMapa.filtrar(dadosMapa, new Set(base.map(r => r.linha)));
    $('mapaStatus').textContent = regrasMapa.resumo(f, id => { const r = regDe(id); return !!r && regrasLideranca.ehLider(r); });
    $('mapaVazio').innerHTML = !f.grupos.length && base.length ? regrasEstados.html(regrasEstados.mapaVazio()) : '';
    if (iniciarLeaflet()) {
        camadaGrupos.clearLayers();
        camadaFerr.clearLayers();
        const casas = casasNoMapa();
        // A vista vem antes dos marcadores: sem ela o Leaflet não cria o elemento e o
        // rótulo acessível não teria onde ficar. Com a ferramenta de anfitrião, as casas entram.
        const pontos = [...f.grupos.map(g => [g.lat, g.lng]), ...casas.map(c => [c.lat, c.lng])];
        // Filtros, painel, ferramenta e gaveta ficam por cima do mapa: o enquadramento desconta
        // o espaço deles (Spec 016).
        const folga = folgasMapa();
        if (pontos.length)
            mapaLeaflet.fitBounds(L.latLngBounds(pontos), { maxZoom: ZOOM_ENQUADRAMENTO, ...folga, animate: false });
        else
            mapaLeaflet.setView([-14.2, -51.9], 4);
        ultimoFiltro = f;
        desenharGrupos(f);
        // Anfitrião: casas numeradas (no centro da área de ~300 m de quem recebe) e linhas da
        // casa 1 até as áreas dos membros. Distância em linha reta, como no ranking.
        if (casas.length) {
            const c1 = casas.find(c => c.linha === anfitriaoNoMapa) || casas[0];
            f.grupos.forEach(g => L.polyline([[c1.lat, c1.lng], [g.lat, g.lng]], { color: '#2563eb', weight: 2, dashArray: '4 6', opacity: 0.8, interactive: false }).addTo(camadaFerr));
            casas.forEach((c, i) => {
                const rot = `Casa ${i + 1}: ${c.nome}`;
                const m = L.marker([c.lat, c.lng], { icon: L.divIcon({ className: `casa-n${c === c1 ? ' top' : ''}`, html: `<span class="casa-pin"><b>${i + 1}</b></span>`, iconSize: c === c1 ? [44, 44] : [36, 36], iconAnchor: c === c1 ? [22, 50] : [18, 42] }), keyboard: true, title: rot, zIndexOffset: c === c1 ? 1100 : 1000 - i });
                m.addTo(camadaFerr);
                m.getElement()?.setAttribute('aria-label', rot);
                m.on('click', () => selecionarCasaNoMapa(c.linha));
            });
        }
    }
    renderListaMapa(f);
    renderPainelAnfitriao();
    renderPainelMultiplicacao();
}
// Quem aparece no mapa: todos do filtro, inclusive líderes de área e de setor (Spec 014)
const baseMapa = () => metricasIndicadores.filtrar(estado.regs, estado.setor, estado.celula);
const ALVOS_MAPA = '(any-pointer: coarse), (max-width: 720px)';
let ultimoFiltro = null;
let marcadoresNoMapa = [];
// Onde cada pessoa estava no último desenho: base das animações de deslocamento
// (agrupar, separar ou ponto ajustado na ficha).
const posAnterior = new Map();
let jaDesenhou = false;
const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Esconde os nomes que colidem na tela (no celular, com o mapa afastado, eles se cobriam).
// Quem está na lente e os marcadores com mais gente ganham prioridade; o rosto fica sempre.
function ajustarNomes() {
    if (!marcadoresNoMapa.length)
        return;
    const caixa = (el) => el ? el.getBoundingClientRect() : null;
    const itens = marcadoresNoMapa.map(({ el }) => ({ nome: caixa(el.querySelector('.rp-nome')), rosto: caixa(el.querySelector('.rostos-pin')) || new DOMRect() }));
    const ordem = marcadoresNoMapa.map((_, i) => i).sort((a, b) => marcadoresNoMapa[b].prioridade - marcadoresNoMapa[a].prioridade || a - b);
    const cabe = regrasMapa.nomesQueCabem(itens, ordem);
    marcadoresNoMapa.forEach(({ el }, i) => el.classList.toggle('sem-nome', !cabe[i] && !el.classList.contains('selecionado')));
}
// Desliza o marcador da posição antiga até a nova (curva de saída, 380 ms).
function deslizar(m, de, para) {
    const t0 = performance.now(), dur = 380;
    m.setLatLng(de);
    const passo = (agora) => {
        if (!mapaLeaflet.hasLayer(m))
            return;
        const k = Math.min(1, (agora - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        m.setLatLng([de.lat + (para.lat - de.lat) * e, de.lng + (para.lng - de.lng) * e]);
        if (k < 1)
            requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
}
const seloGrupoMult = (r) => {
    const grupo = grupoMult(r?.linha);
    return grupo ? ` <span class="rp-grupo" data-grupo="${grupo}" aria-hidden="true">${grupo}</span>` : '';
};
const corNoMapa = (r) => {
    const grupo = grupoMult(r.linha);
    return grupo === 'A' ? '#2563eb' : grupo === 'B' ? '#7643a6' : corDoRosto(r);
};
function desenharGrupos(f) {
    ultimoFiltro = f;
    desenharNaTela();
}
// ══ Legenda (Spec 031, rodada 2) ══
// Barra no canto de baixo à esquerda (só no computador): contorno, sem célula e sem discipulador,
// mais o item "Papéis", que abre os selos de líder e casa. Nasce no primeiro desenho (o Leaflet
// já existe) e os ícones vêm do pacote (icone), nunca escritos à mão.
let legendaMapa = null;
const marcaLegenda = (i) => {
    if (i.tipo === 'cuidado')
        return '<span class="lg-cuidado" aria-hidden="true">!</span>';
    if (i.tipo === 'selo')
        return `<span class="lg-selo" data-selo="${i.selo}" aria-hidden="true">${icone(i.selo)}</span>`;
    return `<span class="lg-anel${i.anel === 'sem-celula' ? ' lg-anel-sem' : ''}" aria-hidden="true"></span>`;
};
const itemLegenda = (i) => `<li>${marcaLegenda(i)}<span>${esc(i.texto)}</span></li>`;
function iniciarLegenda() {
    if (legendaMapa || !mapaLeaflet)
        return;
    legendaMapa = L.control({ position: 'bottomleft' });
    legendaMapa.onAdd = () => {
        const { principais, papeis } = regrasMapa.legenda();
        const caixa = L.DomUtil.create('div', 'mapa-legenda leaflet-control');
        caixa.setAttribute('role', 'group');
        caixa.setAttribute('aria-label', 'Legenda do mapa');
        caixa.innerHTML = `<strong class="lg-titulo">Legenda</strong><ul class="lg-itens">${principais.map(itemLegenda).join('')}</ul>`
            + `<button type="button" class="lg-botao" aria-expanded="false" aria-controls="mapaLegendaPapeis">Papéis ${icone('subir', { classe: 'ic-14' })}</button>`
            + `<ul class="lg-papeis" id="mapaLegendaPapeis" hidden>${papeis.map(itemLegenda).join('')}</ul>`;
        const botao = caixa.querySelector('.lg-botao');
        const lista = caixa.querySelector('.lg-papeis');
        const alternar = (abrir) => { botao.setAttribute('aria-expanded', String(abrir)); lista.hidden = !abrir; };
        botao.addEventListener('click', () => alternar(botao.getAttribute('aria-expanded') !== 'true'));
        caixa.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lista.hidden) {
            alternar(false);
            botao.focus();
        } });
        mapaLeaflet.on('click movestart', () => alternar(false));
        L.DomEvent.disableClickPropagation(caixa);
        L.DomEvent.disableScrollPropagation(caixa);
        return caixa;
    };
    legendaMapa.addTo(mapaLeaflet);
}
// Agrupamento por zoom (padrão de mercado): áreas que se cobririam na tela viram um só
// marcador. Tocar nele aproxima o mapa até separar; gente no mesmo ponto abre em leque.
function desenharNaTela() {
    const f = ultimoFiltro;
    if (!f || !mapaLeaflet)
        return;
    iniciarLegenda();
    fecharLeque(false);
    fecharCartaoAgora();
    camadaGrupos.clearLayers();
    marcadoresNoMapa = [];
    const toque = matchMedia(ALVOS_MAPA).matches;
    const t = regrasMapa.tamanhoRosto(toque);
    $('mapaCanvas').style.setProperty('--rosto', `${t}px`); // CSSOM: o CSP não deixa style no HTML
    const ordenar = (ps) => ps.sort((a, b) => Number(naLente(estado.lente, b)) - Number(naLente(estado.lente, a)) || a.nome.localeCompare(b.nome, 'pt-BR'));
    const areas = f.grupos.map(g => ({ g, pessoas: g.linhas.map(regDe).filter((r) => Boolean(r)) })).filter(a => a.pessoas.length);
    const px = areas.map(a => mapaLeaflet.latLngToLayerPoint([a.g.lat, a.g.lng]));
    const juntos = regrasMapa.agruparNaTela(px, t * 2.2); // ~80 px, como os agrupadores de mercado
    const animar = jaDesenhou && !semMovimento();
    const novasPos = new Map();
    juntos.forEach((membros, i) => {
        const partes = membros.map(k => areas[k]);
        const pessoas = ordenar(partes.flatMap(a => a.pessoas));
        // Centro ponderado pelo número de pessoas de cada área
        const total = pessoas.length;
        const pos = {
            lat: partes.reduce((s, a) => s + a.g.lat * a.pessoas.length, 0) / total,
            lng: partes.reduce((s, a) => s + a.g.lng * a.pessoas.length, 0) / total
        };
        const acesas = pessoas.filter(r => naLente(estado.lente, r));
        const rotulo = partes.length > 1
            ? `${regrasMapa.pessoas(total)} em ${partes.length} áreas próximas: ${pessoas.map(nomeDoMarcador).join('; ')}. Aproximar o mapa.`
            : `${partes[0].g.exato ? 'Ponto confirmado' : 'Área aproximada'}: ${pessoas.map(nomeDoMarcador).join('; ')}${total > 1 ? '. Abrir em leque.' : ''}`;
        const { mostrar, resto } = regrasMapa.rostosDoGrupo(total);
        const conta = resto ? `<span class="rp-conta" aria-hidden="true">+${resto}</span>` : '';
        // O aviso do grupo ("3 !") mora dentro da pílula do rótulo, depois do texto
        const semDisc = regrasMapa.chipDoRotulo(total, pessoas.filter(r => naLente('semDisc', r)).length);
        const chip = semDisc ? ` <span class="rp-chip-cuidado${semDisc.soNoToque ? ' so-toque' : ''}" aria-hidden="true" title="${esc(semDisc.titulo)}">${semDisc.texto}</span>` : '';
        const rostosHtml = pessoas.slice(0, mostrar).map(r => rostoPin(r, corNoMapa(r), total === 1)).join('') + conta;
        // Juntos, mostra quantos são; os nomes aparecem separados no leque
        const nomeHtml = `<span class="rp-nome${total > 1 ? ' rp-conta-nome' : ''}">${total > 1 ? regrasMapa.pessoas(total) : esc(nomeCurto(pessoas[0]))}${total === 1 ? seloGrupoMult(pessoas[0]) : ''}${chip}</span>`;
        const larg = regrasMapa.larguraMarcador(t, mostrar, Boolean(conta), toque);
        const classes = ['mapa-grupo', acesas.length || estado.lente === 'todos' ? '' : 'apagado', animar || jaDesenhou ? '' : 'surge'].filter(Boolean).join(' ');
        const m = L.marker([pos.lat, pos.lng], {
            icon: L.divIcon({ className: classes, html: `<span class="rostos-pin">${rostosHtml}</span>${nomeHtml}`, iconSize: [larg, t + 36], iconAnchor: [larg / 2, Math.round(t / 2) + 3] }),
            keyboard: true, riseOnHover: true
        });
        m.addTo(camadaGrupos);
        const el = m.getElement();
        if (!el)
            return;
        el.style.setProperty('--i', String(Math.min(i, 12)));
        el.setAttribute('aria-label', rotulo);
        if (total > 1)
            el.setAttribute('aria-expanded', 'false');
        marcadoresNoMapa.push({ el, prioridade: (acesas.length && estado.lente !== 'todos' ? 1000 : 0) + total });
        const marcador = { m, el, pessoas, t, desloc: pessoas.map(() => ({ x: 0, y: 0 })) };
        // Deslocamento: de onde a primeira pessoa estava até aqui (separar, juntar ou ponto novo)
        const de = pessoas.map(r => posAnterior.get(r.linha)).find(Boolean);
        if (animar && de) {
            const a = mapaLeaflet.latLngToLayerPoint(de), b = mapaLeaflet.latLngToLayerPoint(pos);
            if (a.distanceTo(b) > 2 && a.distanceTo(b) < 2000)
                deslizar(m, de, pos);
        }
        else if (animar && !de)
            el.classList.add('surge');
        pessoas.forEach(r => novasPos.set(r.linha, pos));
        // Mapa bem aproximado: quem está no mesmo ponto já aparece separado, com os nomes
        if (total > 1 && partes.length === 1 && mapaLeaflet.getZoom() >= ZOOM_SEPARAR) {
            marcador.auto = true;
            montarLeque(marcador);
            el.classList.add('separado');
            el.setAttribute('aria-label', `${partes[0].g.exato ? 'Ponto confirmado' : 'Área aproximada'}: ${regrasMapa.pessoas(total)}`);
            el.removeAttribute('aria-expanded');
        }
        if (temMouse()) {
            el.addEventListener('mouseenter', () => {
                cancelarFechar();
                if (total === 1)
                    passarNaPessoa(marcador, 0);
                // Prévia: os rostos se separam se o mouse parar um instante (passar por cima não pisca)
                else {
                    clearTimeout(tLeque);
                    tLeque = setTimeout(() => abrirLeque(marcador, false, false), lequeDe === marcador ? 0 : 120);
                }
            });
            el.addEventListener('mouseleave', () => {
                agendarFechar();
                clearTimeout(tLeque);
                if (lequeDe === marcador && !lequeFixo)
                    tLeque = setTimeout(() => fecharLeque(false), 220);
            });
        }
        const acionar = (peloTeclado) => {
            if (total === 1) {
                abrirCartao(marcador, 0, true, peloTeclado);
                return;
            }
            // Áreas diferentes juntas pela distância: aproxima até separar
            if (partes.length > 1 && mapaLeaflet.getZoom() < mapaLeaflet.getMaxZoom()) {
                const limites = L.latLngBounds(partes.map(a => [a.g.lat, a.g.lng]));
                mapaLeaflet.flyToBounds(limites, { ...folgasMapa(), maxZoom: mapaLeaflet.getMaxZoom(), duration: semMovimento() ? 0 : 0.45, animate: !semMovimento() });
                return;
            }
            if (marcador.auto)
                return;
            if (lequeDe === marcador && lequeFixo)
                fecharLeque(true);
            else
                abrirLeque(marcador, peloTeclado);
        };
        el.addEventListener('keydown', e => {
            if ((e.key !== 'Enter' && e.key !== ' ') || e.target !== el)
                return;
            e.preventDefault();
            e.stopPropagation();
            acionar(true);
        });
        m.on('click', () => acionar(false));
    });
    posAnterior.clear();
    novasPos.forEach((v, k) => posAnterior.set(k, v));
    jaDesenhou = true;
    requestAnimationFrame(ajustarNomes);
}
// ══ Leque: quem está junto se abre em volta do ponto, cada um com o nome ══
// Três jeitos: prévia (mouse por cima, some ao sair), fixo (clique ou teclado, com foco no
// mapa) e automático (mapa bem aproximado: quem está no mesmo ponto já aparece separado).
const ZOOM_SEPARAR = 16;
let lequeDe = null;
let lequeFixo = false;
let tLeque;
function montarLeque(g) {
    const leque = document.createElement('span');
    leque.className = 'rp-leque';
    leque.setAttribute('role', 'group');
    leque.setAttribute('aria-label', `${regrasMapa.pessoas(g.pessoas.length)} neste ponto`);
    // Cordas do centro até cada rosto (contorno de CSS: sem desenho à mão)
    leque.innerHTML = g.pessoas.map(() => '<span class="rp-perna" aria-hidden="true"></span>').join('') + g.pessoas.map((r, j) => `<button type="button" class="rp-folha" data-j="${j}" aria-expanded="false" aria-label="${esc(nomeDoMarcador(r))}${grupoMult(r.linha) ? `, Grupo ${grupoMult(r.linha)}` : ''}">${rostoPin(r, corNoMapa(r))}<span class="rp-folha-nome">${esc(nomeCurto(r))}${seloGrupoMult(r)}</span></button>`).join('');
    g.el.querySelector('.rostos-pin').after(leque);
    // Nome inteiro: o leque abre largo o bastante para o maior nome não encostar no vizinho
    const largNome = Math.max(0, ...[...leque.querySelectorAll('.rp-folha-nome')].map(n => n.offsetWidth));
    const pos = regrasMapa.posicoesLeque(g.pessoas.length, g.t, largNome);
    g.desloc = pos;
    leque.querySelectorAll('.rp-perna').forEach((p, j) => {
        const len = Math.hypot(pos[j].x, pos[j].y);
        p.style.setProperty('--len', `${len}px`);
        p.style.setProperty('--ang', `${Math.atan2(pos[j].y, pos[j].x)}rad`);
        p.style.setProperty('--curva', `${Math.round(Math.max(12, len * 0.3))}px`);
        // A corda cai para baixo: indo para a esquerda, a metade de cima do arco é a de baixo
        p.classList.toggle('cima', pos[j].x < 0);
    });
    leque.querySelectorAll('.rp-folha').forEach((b, j) => {
        b.style.setProperty('--dx', `${pos[j].x}px`);
        b.style.setProperty('--dy', `${pos[j].y}px`);
        b.style.setProperty('--i', String(j));
        b.addEventListener('click', e => {
            e.stopPropagation();
            if (lequeDe === g && !lequeFixo)
                fixarLeque(g);
            abrirCartao(g, j, true, e.detail === 0);
        });
        b.addEventListener('keydown', e => { if (e.key === 'Escape' && !cartaoDe && lequeDe === g) {
            e.preventDefault();
            e.stopPropagation();
            fecharLeque(true);
        } });
    });
    L.DomEvent.disableClickPropagation(leque);
    g.el.classList.add('aberto');
    if (g.pessoas.length > 1)
        g.el.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => leque.classList.add('visivel'));
    return pos;
}
function abrirLeque(g, focar, fixo = true) {
    clearTimeout(tLeque);
    if (g.auto)
        return;
    if (lequeDe === g) {
        if (fixo && !lequeFixo)
            fixarLeque(g);
        return;
    }
    fecharLeque(false);
    if (fixo)
        fecharCartaoAgora();
    montarLeque(g);
    g.m.setZIndexOffset(2000);
    lequeDe = g;
    lequeFixo = false;
    if (fixo)
        fixarLeque(g);
    if (focar)
        g.el.querySelector('.rp-folha')?.focus({ preventScroll: true });
}
// Do jeito prévia para fixo: o resto recua e o mapa desliza se o leque não couber.
function fixarLeque(g) {
    lequeFixo = true;
    $('mapaCanvas').classList.add('foco');
    caberNaTela(g, g.desloc);
}
// Leque perto da borda (ou sob o painel e a gaveta): o mapa desliza até ele caber inteiro.
function caberNaTela(g, pos) {
    const c = g.el.querySelector('.rostos-pin').getBoundingClientRect();
    const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    const caixa = {
        l: cx + Math.min(...pos.map(p => p.x)) - g.t * 1.4, r: cx + Math.max(...pos.map(p => p.x)) + g.t * 1.4,
        t: cy + Math.min(...pos.map(p => p.y)) - g.t * 0.8, b: cy + Math.max(...pos.map(p => p.y)) + g.t * 1.4
    };
    const palco = $('mapaCanvas').getBoundingClientRect(), f = folgasMapa();
    const lim = { l: palco.left + f.paddingTopLeft[0], t: palco.top + f.paddingTopLeft[1], r: palco.right - f.paddingBottomRight[0], b: palco.bottom - f.paddingBottomRight[1] };
    const dx = caixa.l < lim.l ? caixa.l - lim.l : caixa.r > lim.r ? caixa.r - lim.r : 0;
    const dy = caixa.t < lim.t ? caixa.t - lim.t : caixa.b > lim.b ? caixa.b - lim.b : 0;
    if (dx || dy)
        mapaLeaflet.panBy([Math.round(dx), Math.round(dy)], { animate: !semMovimento(), duration: 0.3 });
}
function fecharLeque(devolverFoco) {
    clearTimeout(tLeque);
    const g = lequeDe;
    if (!g)
        return;
    lequeDe = null;
    lequeFixo = false;
    if (cartaoDe?.g === g)
        fecharCartaoAgora();
    g.desloc = g.pessoas.map(() => ({ x: 0, y: 0 }));
    g.el.classList.remove('aberto');
    g.el.setAttribute('aria-expanded', 'false');
    g.m.setZIndexOffset(0);
    if (!cartaoDe)
        $('mapaCanvas').classList.remove('foco');
    const leque = g.el.querySelector('.rp-leque:not(.saindo)');
    if (leque) {
        leque.classList.add('saindo');
        leque.classList.remove('visivel');
        if (semMovimento())
            leque.remove();
        else
            setTimeout(() => leque.remove(), 200);
    }
    if (devolverFoco)
        g.el.focus({ preventScroll: true });
}
let cartaoDe = null;
const CONSULTA_FOLHA = '(max-width: 720px), (max-height: 500px)'; // a mesma da gaveta (area-layout.ts)
const emFolha = () => matchMedia(CONSULTA_FOLHA).matches;
let tFecharCartao;
const temMouse = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const FECHAR_AO_SAIR_MS = 300;
function cancelarFechar() { clearTimeout(tFecharCartao); }
function agendarFechar() {
    cancelarFechar();
    tFecharCartao = setTimeout(() => {
        if (cartaoDe && !cartaoDe.fixo)
            fecharCartao({ som: false });
    }, FECHAR_AO_SAIR_MS);
}
function passarNaPessoa(g, j) {
    cancelarFechar();
    if (cartaoDe?.fixo || (cartaoDe && cartaoDe.g.m === g.m && cartaoDe.j === j))
        return;
    abrirCartao(g, j, false);
}
function abrirCartao(g, j, fixo = true, focar = false) {
    const r = g.pessoas[j];
    if (!r)
        return;
    const comoFolha = emFolha();
    if (comoFolha && !fixo)
        return; // passar o mouse não abre a folha: só o toque ou o clique
    cancelarFechar();
    const mesmo = cartaoDe && cartaoDe.g.m === g.m && cartaoDe.j === j;
    if (mesmo && cartaoDe) { // já aberto pelo mouse: o clique só fixa
        if (!cartaoDe.folha && fixo && !cartaoDe.fixo) {
            cartaoDe.fixo = true;
            cartaoDe.pop.options.autoPan = true;
            cartaoDe.pop.update();
        } // agora cabe na tela
        if (focar)
            elDoCartao(cartaoDe)?.querySelector('.cartao-a > :first-child')?.focus({ preventScroll: true });
        return;
    }
    if (cartaoDe && (comoFolha || cartaoDe.folha))
        fecharCartaoAgora(); // popup e folha não convivem
    let pop = null;
    let folha = null;
    if (comoFolha)
        folha = montarFolha(r, g, j);
    else {
        // O cartão desvia da barra de filtros, do painel e da gaveta (Spec 016)
        const f = folgasMapa();
        const d = g.desloc[j] || { x: 0, y: 0 }; // no leque, o cartão aponta para o rosto aberto
        pop = L.popup({ offset: [d.x, d.y - Math.round(g.t / 2)], className: 'cartao-pop', autoPanPaddingTopLeft: f.paddingTopLeft, autoPanPaddingBottomRight: f.paddingBottomRight, closeButton: false, autoPan: fixo })
            .setLatLng(g.m.getLatLng()).setContent(cartaoPessoa(r)).openOn(mapaLeaflet);
    }
    cartaoDe = { g, j, pop, folha, fixo };
    g.el.classList.add('selecionado');
    g.el.querySelectorAll('.rp-folha[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    const rosto = g.el.querySelectorAll('.rp-folha')[j];
    rosto?.classList.add('escolhida');
    (rosto ?? g.el).setAttribute('aria-expanded', 'true');
    if (fixo)
        $('mapaCanvas').classList.add('foco');
    const el = folha?.el ?? pop.getElement();
    if (!fixo)
        desviarCartao(pop);
    if (el && pop && temMouse()) {
        el.addEventListener('mouseenter', cancelarFechar);
        el.addEventListener('mouseleave', agendarFechar);
    }
    if (focar)
        el?.querySelector('.cartao-a > :first-child')?.focus({ preventScroll: true });
}
const elDoCartao = (c) => c.folha?.el ?? c.pop?.getElement();
// Folha inferior do celular (Spec 031): diálogo não modal em #areaPalco, acima da gaveta. Mede a
// própria altura para subir os controles do mapa (--cartao-folha-h) e trazer o rosto para a parte livre.
function montarFolha(r, g, j) {
    const palco = $('areaPalco');
    const el = document.createElement('div');
    el.className = 'cartao-folha';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', `Cartão de ${nomeCurto(r)}`);
    el.innerHTML = `<span class="cartao-folha-alca" aria-hidden="true"></span>${cartaoPessoa(r)}`;
    palco.append(el);
    palco.classList.add('cartao-aberto');
    let ultima = -1;
    const medir = () => {
        const h = el.offsetHeight;
        if (h === ultima)
            return;
        ultima = h;
        palco.style.setProperty('--cartao-folha-h', `${h}px`); // CSSOM: o CSP não deixa style no HTML
        centrarNaFolha(g, j, h);
    };
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    return { el, ro };
}
// Leva o rosto a ~51% da região do mapa que a folha deixa livre (do topo do mapa ao topo da folha).
function centrarNaFolha(g, j, alturaFolha) {
    const c = $('mapaCanvas');
    const livre = c.clientHeight - alturaFolha;
    if (livre <= 0)
        return;
    const d = g.desloc[j] || { x: 0, y: 0 };
    const p = mapaLeaflet.latLngToContainerPoint(g.m.getLatLng());
    const dx = Math.round(p.x + d.x - c.clientWidth * 0.51), dy = Math.round(p.y + d.y - livre * 0.51);
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2)
        return;
    mapaLeaflet.panBy([dx, dy], { animate: !semMovimento(), duration: 0.3 });
}
// O mapa do Leaflet se move com transform, então o cartão fica sempre abaixo do painel, dos
// filtros e da ferramenta, que flutuam por cima (Spec 016). O cartão aberto pelo mouse não
// arrasta o mapa: ele desliza para o lado até sair de baixo do painel e da ferramenta, com a
// ponta ainda no rosto. Se não couber assim (ou se esbarrar nos filtros), o mapa se ajusta.
function desviarCartao(pop) {
    const w = pop.getElement()?.querySelector('.leaflet-popup-content-wrapper');
    if (!w)
        return;
    w.style.setProperty('translate', '0px 0px');
    // Medida sem a animação de entrada (escala): centro e tamanho reais do cartão
    const b = w.getBoundingClientRect(), cx = b.left + b.width / 2;
    const r = { left: cx - w.offsetWidth / 2, right: cx + w.offsetWidth / 2, top: b.bottom - w.offsetHeight, bottom: b.bottom, width: w.offsetWidth };
    const palco = $('mapaCanvas').getBoundingClientRect();
    const cruza = (o) => r.top < o.bottom && r.bottom > o.top;
    let esq = palco.left + 8, dir = palco.right - 8;
    const painel = $('areaPainel'), ferr = $('areaFerrPainel');
    if (painel.parentElement === $('areaPalco') && cruza(painel.getBoundingClientRect()))
        esq = Math.max(esq, painel.getBoundingClientRect().right + 22);
    if (!ferr.hidden && ferr.parentElement === $('areaPalco') && cruza(ferr.getBoundingClientRect()))
        dir = Math.min(dir, ferr.getBoundingClientRect().left - 22);
    const limite = r.width / 2 - 30; // a ponta continua dentro do cartão
    const quer = r.left < esq ? esq - r.left : r.right > dir ? dir - r.right : 0;
    const dx = Math.max(-limite, Math.min(limite, quer));
    w.style.setProperty('translate', `${Math.round(dx)}px 0px`); // CSSOM: o CSP não deixa style no HTML
    const filtros = document.querySelector('.area-filtros')?.getBoundingClientRect();
    const sobFiltros = !!filtros && r.top < filtros.bottom + 6 && r.right + dx > filtros.left && r.left + dx < filtros.right;
    if (dx !== quer || sobFiltros || r.top < palco.top + 6) {
        pop.options.autoPan = true;
        pop.update();
        w.style.setProperty('translate', '0px 0px');
    }
}
// Fechar (Spec 014): o cartão encolhe até o rosto em 180 ms (sem animação com "reduzir
// movimento"). Pelo "x" ou Esc toca o som e o foco volta ao rosto; ao sair com o mouse, não.
const SAIDA_CARTAO_MS = 180;
function fecharCartao(opcoes = {}) {
    const c = cartaoDe;
    if (!c)
        return;
    const deProposito = opcoes.som !== false;
    const volta = c.g.el.querySelectorAll('.rp-folha')[c.j] || c.g.el;
    const el = elDoCartao(c);
    if (deProposito)
        sons.fechar();
    const fim = () => {
        if (cartaoDe !== c)
            return; // outro cartão abriu no meio
        fecharCartaoAgora();
        if (deProposito)
            volta.focus({ preventScroll: true });
    };
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        fim();
        return;
    }
    el.classList.add('cartao-saindo');
    setTimeout(fim, SAIDA_CARTAO_MS);
}
// Fecha já, sem animação: o popup pelo Leaflet (que avisa com popupclose) ou a folha direto.
function fecharCartaoAgora() {
    if (cartaoDe?.folha)
        aoFecharCartao();
    else
        mapaLeaflet?.closePopup();
}
function aoFecharCartao() {
    const c = cartaoDe;
    cartaoDe = null;
    if (!c)
        return;
    if (c.folha) {
        const palco = $('areaPalco');
        c.folha.ro.disconnect();
        c.folha.el.remove();
        palco.classList.remove('cartao-aberto');
        palco.style.removeProperty('--cartao-folha-h');
    }
    const g = c.g;
    g.el.classList.remove('selecionado');
    g.el.querySelectorAll('.rp-folha').forEach(b => { b.classList.remove('escolhida'); b.setAttribute('aria-expanded', 'false'); });
    if (!g.el.querySelector('.rp-leque'))
        g.el.setAttribute('aria-expanded', 'false');
    if (lequeDe !== g)
        $('mapaCanvas').classList.remove('foco');
    requestAnimationFrame(ajustarNomes);
}
document.addEventListener('click', e => {
    if (e.target instanceof Element && e.target.closest('[data-cartao-fechar]'))
        fecharCartao();
});
// Toque no mapa, arrasto e zoom fecham o cartão.
function ligarCartaoMapa() {
    mapaLeaflet.on('click dragstart zoomstart', () => { fecharCartaoAgora(); fecharLeque(false); });
    // Novo zoom, novo agrupamento: as áreas se juntam ou se separam deslizando
    mapaLeaflet.on('zoomend', () => { if (estado.aba === 'acompanhar')
        desenharNaTela(); });
    mapaLeaflet.on('resize', () => requestAnimationFrame(ajustarNomes));
    mapaLeaflet.on('popupclose', aoFecharCartao);
    matchMedia(CONSULTA_FOLHA).addEventListener('change', fecharCartaoAgora); // popup e folha não trocam de lugar com o cartão aberto
}
document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || estado.aba !== 'acompanhar' || document.querySelector('dialog[open]') || !(cartaoDe || lequeDe))
        return;
    e.preventDefault();
    if (cartaoDe)
        fecharCartao();
    else
        fecharLeque(true);
});
// Nome no mapa (popup) ou na lista abre a ficha da pessoa.
document.addEventListener('click', e => {
    const b = e.target instanceof Element ? e.target.closest('[data-mapa-pessoa]') : null;
    const r = b ? regDe(Number(b.dataset.mapaPessoa)) : undefined;
    if (r)
        abrirDetalhe(r);
});
// "Ver quem não tem endereço": abre a lista abaixo do mapa
$('mapaVazio').addEventListener('click', e => {
    if (!(e.target instanceof Element) || !e.target.closest('[data-ver-lista]'))
        return;
    const d = document.querySelector('details.area-lista');
    if (!d)
        return;
    abrirGaveta(); // a lista fica na gaveta (Spec 016)
    d.open = true;
    d.scrollIntoView({ block: 'start' });
    d.querySelector('summary')?.focus({ preventScroll: true });
});
// ══ Destaque vindo da lista lateral (Spec 031) ══
// Passar o mouse ou focar um nome da lista lateral destaca o marcador de quem está nele.
// O marcador que guarda a pessoa é o mais próximo da posição onde ela foi desenhada.
let destacadoNaLista = null;
function destacarNoMapa(linha) {
    if (destacadoNaLista) {
        const { m, el } = destacadoNaLista;
        destacadoNaLista = null;
        el.classList.remove('da-lista');
        m.setZIndexOffset(lequeDe?.m === m ? 2000 : 0);
    }
    const pos = linha === null ? undefined : posAnterior.get(linha);
    if (!pos || !camadaGrupos)
        return;
    const perto = [];
    camadaGrupos.eachLayer((m) => {
        const el = m.getElement?.();
        const p = m.getLatLng?.();
        if (el && p)
            perto.push({ m, el, d: Math.hypot(p.lat - pos.lat, p.lng - pos.lng) });
    });
    const alvo = perto.sort((a, b) => a.d - b.d)[0];
    if (!alvo)
        return;
    destacadoNaLista = alvo;
    alvo.el.classList.add('da-lista');
    alvo.m.setZIndexOffset(2500);
}
