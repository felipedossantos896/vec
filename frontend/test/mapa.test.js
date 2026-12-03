const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Regras puras do mapa (Spec 003). Dados fictícios.
const contexto = {};
vm.runInNewContext(fs.readFileSync('frontend/admin/mapa-regras.js', 'utf8') + '\n;globalThis.regras = regrasMapa;', contexto);
const regras = contexto.regras;

const dados = () => ({
  grupos: [{ lat: -3.7305, lng: -38.5215, linhas: [1, 2, 3], peloBairro: 1 }, { lat: -3.7005, lng: -38.5005, linhas: [4], peloBairro: 0 }],
  soCidade: [5], naoLocalizados: [6], pendentes: [7]
});

test('recorta grupos e listas pelo filtro e descarta grupos vazios', () => {
  const f = regras.filtrar(dados(), new Set([1, 3, 5, 9]));
  assert.equal(f.grupos.length, 1);
  assert.deepEqual([...f.grupos[0].linhas], [1, 3]);
  assert.deepEqual([...f.soCidade], [5]);
  assert.deepEqual([...f.naoLocalizados], []);
  assert.deepEqual([...f.semEndereco], [9]);
  assert.equal(f.noMapa, 2);
});

test('sem filtro, todos os grupos e quem não tem endereço', () => {
  const f = regras.filtrar(dados(), new Set([1, 2, 3, 4, 5, 6, 7, 8]));
  assert.equal(f.grupos.length, 2);
  assert.equal(f.noMapa, 4);
  assert.deepEqual([...f.semEndereco], [8]);
});

test('resumo acima do mapa', () => {
  assert.equal(regras.resumo(regras.filtrar(dados(), new Set([1, 2, 3, 4]))), '4 pessoas no mapa, em 2 áreas.');
  assert.equal(regras.resumo(regras.filtrar(dados(), new Set([4, 7]))), '1 pessoa no mapa, em 1 área; 1 pessoa sem posição (lista abaixo).');
  assert.equal(regras.resumo(regras.filtrar(dados(), new Set())), 'Ninguém neste filtro.');
});

test('não guarda coordenada de pessoa: só centros recebidos do servidor', () => {
  const fonte = fs.readFileSync('frontend/src/admin/mapa.ts', 'utf8');
  assert.match(fonte, /tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png/);
  assert.match(fonte, /OpenStreetMap<\/a> contributors/);
  assert.doesNotMatch(fonte, /localStorage|sessionStorage\.setItem/);
});

test('tamanho do rosto é fixo no desktop e no toque (Spec 025)', () => {
  assert.equal(regras.tamanhoRosto(false), 46);
  assert.equal(regras.tamanhoRosto(true), 50);
});

test('selos e papéis do card (Spec 014)', () => {
  const d = (lider = [], casa = []) => ({ liderCelula: lider, casaCelula: casa });
  assert.deepEqual({ ...regras.selos({ papel: 'membro' }) }, {});
  assert.deepEqual({ ...regras.selos({ papel: 'lider_area', destaque: d([], ['Hope']) }) }, { cima: 'area', baixo: 'casa' });
  assert.deepEqual({ ...regras.selos({ papel: 'lider_setor' }) }, { cima: 'setor' });
  assert.deepEqual({ ...regras.selos({ papel: 'membro', destaque: d(['Hope'], ['Hope']) }) }, { cima: 'celula', baixo: 'casa' });
  const p = regras.papeisDoCard({ papel: 'membro', destaque: d(['Hope', 'Ashrei'], ['Hope']) });
  assert.deepEqual([...p].map(x => x.texto), ['Líder das células Hope e Ashrei', 'Anfitrião da célula Hope']);
  assert.deepEqual([...regras.papeisDoCard({ papel: 'lider_setor', setor: 'Fogo no Altar' })].map(x => x.texto), ['Líder do setor Fogo no Altar']);
  assert.deepEqual([...regras.papeisDoCard({ papel: 'lider_area' })].map(x => x.selo), ['area']);
  assert.deepEqual([...regras.papeisDoCard({})], []);
  assert.equal(regras.lista(['A', 'B', 'C']), 'A, B e C');
});

test('resumo separa membros e líderes quando há líderes no mapa (Spec 014)', () => {
  const f = regras.filtrar(dados(), new Set([1, 2, 3, 4]));
  assert.equal(regras.resumo(f, id => id === 2), '3 membros · 1 líder no mapa, em 2 áreas.');
  assert.equal(regras.resumo(f, () => false), '4 pessoas no mapa, em 2 áreas.');
});

test('subtítulo e ação do cartão (Spec 017)', () => {
  const d = (lider = [], casa = []) => ({ liderCelula: lider, casaCelula: casa });
  const sub = (p, c) => { const s = regras.subtituloCartao(p, c); return [s.texto, [...s.extras].map(x => x.texto)]; };
  assert.deepEqual(sub({ papel: 'membro' }, 'Pi-Hairote'), ['Pi-Hairote · Membro', []]);
  assert.deepEqual(sub({ papel: 'membro', destaque: d(['Hope'], ['Hope']) }, 'Hope'), ['Hope · Líder da célula', ['Anfitrião da célula Hope']]);
  assert.deepEqual(sub({ papel: 'membro', destaque: d(['Ashrei']) }, 'Hope'), ['Hope · Membro', ['Líder da célula Ashrei']]);
  assert.deepEqual(sub({ papel: 'lider_setor', setor: 'Fogo no Altar' }, ''), ['Líder do setor Fogo no Altar', []]);
  assert.deepEqual(sub({ papel: 'lider_area', destaque: d([], ['Hope']) }, ''), ['Líder de área', ['Anfitrião da célula Hope']]);
  assert.deepEqual(sub({ papel: 'membro' }, ''), ['Membro', []]);
  assert.deepEqual({ ...regras.acaoContato('https://wa.me/5585999990000') }, { tipo: 'whatsapp', rotulo: 'Entrar em contato' });
  assert.deepEqual({ ...regras.acaoContato('') }, { tipo: 'registrar', rotulo: 'Registrar contato' });
});

test('chips do cartão: discipulador, serviço e papéis extras (Spec 031)', () => {
  const extras = [{ selo: 'casa', texto: 'Anfitrião da célula Hope' }];
  const chips = (e, s) => [...regras.chipsDoCartao(e, s)].map(c => [c.tipo, c.texto, c.selo]);
  assert.deepEqual(chips([], { discipulador: 'Ana Souza', semDisc: false, servir: false }), [['disc', 'Discipulador: Ana Souza', undefined]]);
  assert.deepEqual(chips([], { discipulador: '', semDisc: true, servir: true }), [['sem-disc', 'Sem discipulador', undefined], ['servir', 'Pronto para servir', undefined]]);
  assert.deepEqual(chips(extras, { discipulador: 'Ana', semDisc: false, servir: true }).map(c => c[0]), ['disc', 'servir', 'papel']);
  assert.deepEqual(chips(extras, { semDisc: false, servir: false }), [['papel', 'Anfitrião da célula Hope', 'casa']]);
  assert.equal(regras.chipsDoCartao([], { semDisc: false, servir: false }).length, 0);
});

test('esconde só os nomes que colidem, respeitando a prioridade e sem esconder rostos', () => {
  const cx = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h });
  const itens = [
    { nome: cx(0, 40, 90, 20), rosto: cx(25, 0, 40, 30) },    // 0: área com mais gente
    { nome: cx(60, 40, 90, 20), rosto: cx(130, 0, 40, 30) },  // 1: nome cobre o nome 0
    { nome: cx(300, 40, 90, 20), rosto: cx(325, 0, 40, 30) }, // 2: longe de todos
    { nome: cx(320, 0, 40, 20), rosto: cx(500, 0, 40, 30) }   // 3: nome cobre o rosto 2
  ];
  assert.deepEqual([...regras.nomesQueCabem(itens, [0, 1, 2, 3])], [true, false, true, false]);
  // Invertendo a prioridade, quem vence a colisão é o 1
  assert.deepEqual([...regras.nomesQueCabem(itens, [1, 0, 2, 3])], [false, true, true, false]);
});

test('sem nome ou com o mapa oculto (caixas vazias) nada é escondido por engano', () => {
  const zero = { left: 0, top: 0, right: 0, bottom: 0 };
  assert.deepEqual([...regras.nomesQueCabem([{ nome: zero, rosto: zero }, { nome: zero, rosto: zero }], [0, 1])], [true, true]);
  assert.deepEqual([...regras.nomesQueCabem([{ nome: null, rosto: zero }], [0])], [false]);
});

test('agrupa na tela os pontos que se cobririam e mantém os distantes separados', () => {
  const g = regras.agruparNaTela([{ x: 0, y: 0 }, { x: 10, y: 5 }, { x: 200, y: 0 }, { x: 25, y: 25 }], 40);
  assert.equal(JSON.stringify(g), "[[0,1,3],[2]]");
  assert.deepEqual(regras.agruparNaTela([], 40).length, 0);
});

test('leque abre em elipse até 8 e em anéis acima, sem rosto e nome sobrepostos', () => {
  // Caixa de cada folha: rosto de 36 px com o nome (até 96 px) embaixo
  const caixa = p => ({ l: p.x - 48, r: p.x + 48, t: p.y - 18, b: p.y + 18 + 22 });
  const cruza = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  for (const n of [2, 3, 5, 6, 8, 9, 14, 20]) {
    const p = regras.posicoesLeque(n, 36);
    assert.equal(p.length, n);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      assert.ok(!cruza(caixa(p[i]), caixa(p[j])), `n=${n}: ${i} e ${j} se cobrem`);
    }
  }
  const [alto] = regras.posicoesLeque(2, 36);
  assert.equal(alto.x, 0); // o primeiro fica no alto
  assert.ok(alto.y < 0);
});

test('leque abre mais largo para caber o nome inteiro', () => {
  const p = regras.posicoesLeque(3, 36, 190);
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
    assert.ok(Math.abs(p[i].x - p[j].x) >= 200 || Math.abs(p[i].y - p[j].y) >= 36 * 1.7, `${i} e ${j} se cobrem`);
  }
});

test('anel do rosto: célula, neutro para liderança e cinza tracejado sem célula (Spec 031)', () => {
  assert.equal(regras.anel({ lider: false, celula: 'Hope' }), 'celula');
  assert.equal(regras.anel({ lider: false, celula: '' }), 'sem-celula');
  assert.equal(regras.anel({ lider: false }), 'sem-celula');
  assert.equal(regras.anel({ lider: false, celula: '  ' }), 'sem-celula');
  assert.equal(regras.anel({ lider: true, celula: '' }), 'neutro');
  assert.equal(regras.anel({ lider: true, celula: 'Hope' }), 'neutro');
});

test('grupo mostra até 3 rostos e depois +N (Spec 031)', () => {
  const g = n => JSON.parse(JSON.stringify(regras.rostosDoGrupo(n)));
  assert.deepEqual(g(1), { mostrar: 1, resto: 0 });
  assert.deepEqual(g(3), { mostrar: 3, resto: 0 });
  assert.deepEqual(g(4), { mostrar: 3, resto: 1 });
  assert.deepEqual(g(10), { mostrar: 3, resto: 7 });
  assert.deepEqual(g(0), { mostrar: 0, resto: 0 });
});

test('selo único do grupo conta quem está sem discipulador (Spec 031)', () => {
  assert.equal(regras.seloDoGrupo(5, 0), null);
  assert.equal(regras.seloDoGrupo(1, 1), null); // sozinho, vale o "!" do próprio rosto
  assert.deepEqual(JSON.parse(JSON.stringify(regras.seloDoGrupo(2, 1))), { texto: '1 !', titulo: '1 pessoa sem discipulador neste grupo' });
  assert.deepEqual(JSON.parse(JSON.stringify(regras.seloDoGrupo(6, 4))), { texto: '4 !', titulo: '4 pessoas sem discipulador neste grupo' });
});

test('marcador: sobreposição de 29%, "+N" de 34/30 px e largura da caixa (Spec 031, rodada 2)', () => {
  assert.equal(regras.SOBREPOSICAO, 0.29);
  assert.equal(regras.tamanhoMais(false), 34);
  assert.equal(regras.tamanhoMais(true), 30);
  assert.equal(regras.larguraMarcador(46, 1, false, false), 52); // 46 + 6, sem sobreposição
  assert.equal(regras.larguraMarcador(46, 3, false, false), 52 + Math.round(2 * 46 * 0.71)); // 117
  assert.equal(regras.larguraMarcador(46, 3, true, false), 117 + 24); // "+N" entra 10 px: soma 34 - 10
  assert.equal(regras.larguraMarcador(50, 3, true, true), 56 + Math.round(2 * 50 * 0.71) + 20);
  assert.equal(regras.larguraMarcador(10, 1, false, false), 44); // nunca menor que o alvo mínimo
});

test('chip da pílula: selo do grupo e "!" do rótulo de quem está sozinho (Spec 031, rodada 2)', () => {
  const c = (t, n) => JSON.parse(JSON.stringify(regras.chipDoRotulo(t, n)));
  assert.equal(c(5, 0), null);
  assert.equal(c(1, 0), null);
  assert.deepEqual(c(4, 3), { texto: '3 !', titulo: '3 pessoas sem discipulador neste grupo', soNoToque: false });
  assert.deepEqual(c(1, 1), { texto: '!', titulo: 'Sem discipulador', soNoToque: true });
});

test('legenda: contorno, sem célula e sem discipulador na barra; os quatro papéis atrás de "Papéis" (Spec 031)', () => {
  const l = JSON.parse(JSON.stringify(regras.legenda()));
  assert.deepEqual(l.principais.map(i => i.tipo), ['anel', 'anel', 'cuidado']);
  assert.deepEqual(l.principais.filter(i => i.tipo === 'anel').map(i => i.anel), ['celula', 'sem-celula']);
  assert.deepEqual(l.principais.map(i => i.texto), ['Contorno = célula', 'Sem célula', 'Sem discipulador']);
  assert.deepEqual(l.papeis.map(i => i.selo), ['area', 'setor', 'celula', 'casa']);
  assert.ok([...l.principais, ...l.papeis].every(i => i.texto.length > 0));
});

test('desenho do mapa usa as regras do grupo e da legenda (Spec 031)', () => {
  const fonte = fs.readFileSync('frontend/src/admin/mapa.ts', 'utf8');
  assert.match(fonte, /regrasMapa\.rostosDoGrupo\(total\)/);
  assert.match(fonte, /regrasMapa\.chipDoRotulo\(/);
  assert.match(fonte, /regrasMapa\.larguraMarcador\(/);
  assert.match(fonte, /regrasMapa\.legenda\(\)/);
  assert.match(fonte, /rp-sem-celula/);
});
