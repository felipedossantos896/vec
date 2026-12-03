// ══════ MAPA: REGRAS PURAS ══════
// Recorte dos dados do mapa pelo filtro atual, sem tocar no DOM nem no Leaflet,
// para poder ser testado em Node. O servidor já entrega só o escopo do usuário e
// o centro de cada área de ~300 m; só o ponto confirmado com autorização para o mapa
// vem no lugar exato (Spec 030).

type GrupoMapa = { lat: number; lng: number; linhas: number[]; peloBairro: number; exato?: boolean };
type Caixa = { left: number; top: number; right: number; bottom: number };
type DestaqueMapa = { liderCelula: string[]; casaCelula: string[] };
type DadosMapa = { grupos: GrupoMapa[]; soCidade: number[]; naoLocalizados: number[]; pendentes: number[]; destaques?: Record<string, DestaqueMapa> };
type PessoaNoMapa = { papel?: string; setor?: string; destaque?: DestaqueMapa };
type SeloMapa = 'area' | 'setor' | 'celula' | 'casa';
type ChipCartao = { tipo: 'disc' | 'sem-disc' | 'servir' | 'papel'; texto: string; selo?: SeloMapa };
type AnelMapa = 'celula' | 'neutro' | 'sem-celula';
type ItemLegenda =
  | { tipo: 'cuidado'; texto: string }
  | { tipo: 'selo'; selo: SeloMapa; texto: string }
  | { tipo: 'anel'; anel: AnelMapa; texto: string };
type ChipRotulo = { texto: string; titulo: string; soNoToque: boolean };
type MapaFiltrado = {
  grupos: GrupoMapa[]; soCidade: number[]; naoLocalizados: number[]; pendentes: number[];
  semEndereco: number[]; noMapa: number;
};

const regrasMapa = {
  tamanhoRosto(toque: boolean): number {
    return toque ? 50 : 46; // Spec 029: maiores que os 36/40 px da Spec 025
  },

  // Redesenho do marcador (Spec 031, rodada 2): rostos de um grupo se sobrepõem em 29% do
  // diâmetro e o "+N" é um círculo de 34 px (30 no toque) que entra 10 px sobre o último rosto.
  SOBREPOSICAO: 0.29,
  ENTRADA_MAIS: 10,
  tamanhoMais(toque: boolean): number {
    return toque ? 30 : 34;
  },
  // Largura da caixa do marcador: os rostos sobrepostos (+ folga do anel) e, se houver, o "+N".
  larguraMarcador(rosto: number, mostrar: number, comMais: boolean, toque: boolean): number {
    const rostos = rosto + 6 + Math.max(0, mostrar - 1) * rosto * (1 - regrasMapa.SOBREPOSICAO);
    const mais = comMais ? regrasMapa.tamanhoMais(toque) - regrasMapa.ENTRADA_MAIS : 0;
    return Math.max(toque ? 48 : 44, Math.round(rostos + mais));
  },

  // Colisão de nomes no mapa: percorre os marcadores na ordem de prioridade e mostra o nome
  // só se ele não cobrir um nome já mostrado nem o rosto de outro marcador. O rosto nunca some.
  nomesQueCabem(itens: { nome: Caixa | null; rosto: Caixa }[], ordem: number[], folga = 2): boolean[] {
    const cruza = (a: Caixa, b: Caixa): boolean =>
      a.left < b.right + folga && b.left < a.right + folga && a.top < b.bottom + folga && b.top < a.bottom + folga;
    const vazia = (c: Caixa): boolean => c.right <= c.left || c.bottom <= c.top;
    const mostrados: Caixa[] = [];
    const cabe = itens.map(() => false);
    ordem.forEach(i => {
      const nome = itens[i]?.nome;
      if (!nome || vazia(nome)) { cabe[i] = Boolean(nome); return; }
      const bate = mostrados.some(c => cruza(c, nome)) || itens.some((o, j) => j !== i && !vazia(o.rosto) && cruza(o.rosto, nome));
      cabe[i] = !bate;
      if (!bate) mostrados.push(nome);
    });
    return cabe;
  },

  // Agrupamento por zoom (padrão dos mapas de pessoas): pontos que se cobririam na tela viram
  // um só marcador. Guloso, na ordem dada (maiores primeiro): cada ponto entra no primeiro
  // grupo cujo centro esteja a menos de `raio` px; senão abre um grupo novo.
  agruparNaTela(pontos: { x: number; y: number }[], raio: number): number[][] {
    const grupos: { x: number; y: number; membros: number[] }[] = [];
    pontos.forEach((p, i) => {
      const g = grupos.find(c => Math.hypot(c.x - p.x, c.y - p.y) < raio);
      if (g) g.membros.push(i);
      else grupos.push({ x: p.x, y: p.y, membros: [i] });
    });
    return grupos.map(g => g.membros);
  },

  // Leque (spiderfy) para quem está no mesmo ponto. Até 8 numa elipse mais larga que alta
  // (os nomes ficam embaixo de cada rosto e são horizontais), começando no alto; acima
  // disso, em anéis concêntricos. Deslocamentos em px.
  posicoesLeque(n: number, rosto: number, largNome = 0): { x: number; y: number }[] {
    if (n <= 1) return [{ x: 0, y: 0 }];
    const anel = (qtd: number, ry: number, inicio: number) => Array.from({ length: qtd }, (_, i) => {
      const a = -Math.PI / 2 + inicio + (2 * Math.PI * i) / qtd;
      return { x: Math.round(ry * 1.6 * Math.cos(a)), y: Math.round(ry * Math.sin(a)) };
    });
    const montar = (ry: number) => {
      if (n <= 8) return anel(n, ry, 0);
      const out = anel(8, ry, 0);
      for (let resto = n - 8, k = 2; resto > 0; k++) {
        const qtd = Math.min(resto, 6 * k);
        out.push(...anel(qtd, ry * k * 0.95, Math.PI / qtd));
        resto -= qtd;
      }
      return out;
    };
    // Caixa de cada folha: o rosto com o nome inteiro embaixo (largNome: o maior nome, em px).
    // Cresce até nenhuma encostar em outra.
    const larg = Math.max(rosto * 2.8, largNome + 10), alt = rosto * 1.7;
    const livre = (p: { x: number; y: number }[]) => p.every((a, i) => p.every((b, j) =>
      j <= i || Math.abs(a.x - b.x) >= larg || Math.abs(a.y - b.y) >= alt));
    let ry = rosto * 1.6, pos = montar(ry);
    while (!livre(pos) && ry < rosto * 20) { ry += 4; pos = montar(ry); }
    return pos;
  },

  // Mantém só quem está no filtro de setor/célula; grupos que ficam vazios somem.
  filtrar(d: DadosMapa, visiveis: Set<number>): MapaFiltrado {
    const so = (ids: number[]): number[] => ids.filter(id => visiveis.has(id));
    const grupos = d.grupos.map(g => ({ ...g, linhas: so(g.linhas) })).filter(g => g.linhas.length > 0);
    const comEndereco = new Set<number>([...d.grupos.flatMap(g => g.linhas), ...d.soCidade, ...d.naoLocalizados, ...d.pendentes]);
    return {
      grupos,
      soCidade: so(d.soCidade),
      naoLocalizados: so(d.naoLocalizados),
      pendentes: so(d.pendentes),
      semEndereco: [...visiveis].filter(id => !comEndereco.has(id)).sort((a, b) => a - b),
      noMapa: grupos.reduce((n, g) => n + g.linhas.length, 0)
    };
  },

  // Selos do rosto (Spec 014): liderança no canto de cima (área > setor > célula) e a casa
  // da célula no de baixo. Até dois por rosto.
  selos(p: PessoaNoMapa): { cima?: SeloMapa; baixo?: SeloMapa } {
    const d = p.destaque;
    const cima: SeloMapa | undefined = p.papel === 'lider_area' ? 'area' : p.papel === 'lider_setor' ? 'setor' : d && d.liderCelula.length ? 'celula' : undefined;
    return { ...(cima ? { cima } : {}), ...(d && d.casaCelula.length ? { baixo: 'casa' as SeloMapa } : {}) };
  },

  // Anel do rosto (Spec 031): na cor da célula; neutro para líder de área ou de setor (a
  // liderança já aparece no selo); cinza tracejado para quem não tem célula.
  anel(p: { lider: boolean; celula?: string }): AnelMapa {
    return p.lider ? 'neutro' : (p.celula || '').trim() ? 'celula' : 'sem-celula';
  },

  // Grupo de pessoas no mesmo ponto (ou perto na tela): até MAX_ROSTOS rostos e depois "+N".
  MAX_ROSTOS: 3,
  rostosDoGrupo(total: number): { mostrar: number; resto: number } {
    const mostrar = Math.max(0, Math.min(total, regrasMapa.MAX_ROSTOS));
    return { mostrar, resto: Math.max(0, total - mostrar) };
  },

  // Selo único do grupo: quantas pessoas ali estão sem discipulador ("2 !"), em vez de um "!"
  // em cada rosto. Sozinha, a pessoa mantém o "!" do próprio rosto; sem ninguém, não há selo.
  seloDoGrupo(total: number, semDiscipulador: number): { texto: string; titulo: string } | null {
    if (total < 2 || semDiscipulador < 1) return null;
    return { texto: `${semDiscipulador} !`, titulo: `${semDiscipulador} ${semDiscipulador === 1 ? 'pessoa sem discipulador' : 'pessoas sem discipulador'} neste grupo` };
  },

  // Chip dentro da pílula do rótulo ("4 pessoas [3 !]"): o selo do grupo. Quem está sozinho
  // mantém o "!" no próprio rosto no computador; no toque o "!" do rosto some e o chip "!"
  // do rótulo fica no lugar (soNoToque).
  chipDoRotulo(total: number, semDiscipulador: number): ChipRotulo | null {
    const grupo = regrasMapa.seloDoGrupo(total, semDiscipulador);
    if (grupo) return { ...grupo, soNoToque: false };
    return total === 1 && semDiscipulador === 1 ? { texto: '!', titulo: 'Sem discipulador', soNoToque: true } : null;
  },

  // Legenda do mapa (Spec 031, rodada 2): a barra mostra o contorno, o "sem célula" e o aviso;
  // os selos de papel ficam atrás do item "Papéis".
  legenda(): { principais: ItemLegenda[]; papeis: ItemLegenda[] } {
    return {
      principais: [
        { tipo: 'anel', anel: 'celula', texto: 'Contorno = célula' },
        { tipo: 'anel', anel: 'sem-celula', texto: 'Sem célula' },
        { tipo: 'cuidado', texto: 'Sem discipulador' }
      ],
      papeis: (['area', 'setor', 'celula', 'casa'] as const).map((selo): ItemLegenda => ({ tipo: 'selo', selo, texto: regrasMapa.NOME_SELO[selo] }))
    };
  },

  NOME_SELO: { area: 'Líder de área', setor: 'Líder de setor', celula: 'Líder de célula', casa: 'Casa da célula' } as Record<SeloMapa, string>,

  // "Hope", "Hope e Ashrei", "Hope, Ashrei e Betânia"
  lista(nomes: string[]): string {
    return nomes.length < 2 ? (nomes[0] || '') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
  },

  // Papéis do card, na ordem dos selos: liderança da área ou do setor, das células e a casa
  papeisDoCard(p: PessoaNoMapa): { selo: SeloMapa; texto: string }[] {
    const out: { selo: SeloMapa; texto: string }[] = [];
    const d = p.destaque || { liderCelula: [], casaCelula: [] };
    const cel = (n: string[]): string => `${n.length > 1 ? 'das células' : 'da célula'} ${regrasMapa.lista(n)}`;
    if (p.papel === 'lider_area') out.push({ selo: 'area', texto: 'Líder de área' });
    if (p.papel === 'lider_setor') out.push({ selo: 'setor', texto: p.setor ? `Líder do setor ${p.setor}` : 'Líder de setor' });
    if (d.liderCelula.length) out.push({ selo: 'celula', texto: `Líder ${cel(d.liderCelula)}` });
    if (d.casaCelula.length) out.push({ selo: 'casa', texto: `Anfitrião ${cel(d.casaCelula)}` });
    return out;
  },

  // Subtítulo do cartão (Spec 017): "Pi-Hairote · Membro", "Hope · Líder da célula" ou
  // "Líder do setor X"; os outros papéis viram selos pequenos.
  subtituloCartao(p: PessoaNoMapa, celula: string): { texto: string; extras: { selo: SeloMapa; texto: string }[] } {
    const papeis = regrasMapa.papeisDoCard(p);
    if (p.papel === 'lider_area' || p.papel === 'lider_setor') return { texto: papeis[0].texto, extras: papeis.slice(1) };
    const lidera = p.destaque?.liderCelula || [];
    const daPropria = !!celula && lidera.length === 1 && lidera[0] === celula;
    const papel = daPropria ? 'Líder da célula' : 'Membro';
    return { texto: celula ? `${celula} · ${papel}` : papel, extras: papeis.filter(x => !(daPropria && x.selo === 'celula')) };
  },

  // Faixa de chips do cartão (redesign, Spec 031): discipulador (ou "Sem discipulador"), "Pronto para
  // servir" e os papéis extras do subtítulo, nessa ordem. Vazia: o cartão não desenha a faixa.
  chipsDoCartao(extras: { selo: SeloMapa; texto: string }[], s: { discipulador?: string; semDisc: boolean; servir: boolean }): ChipCartao[] {
    const out: ChipCartao[] = [];
    const disc = (s.discipulador || '').trim();
    if (disc) out.push({ tipo: 'disc', texto: `Discipulador: ${disc}` });
    else if (s.semDisc) out.push({ tipo: 'sem-disc', texto: 'Sem discipulador' });
    if (s.servir) out.push({ tipo: 'servir', texto: 'Pronto para servir' });
    return [...out, ...extras.map(x => ({ tipo: 'papel' as const, texto: x.texto, selo: x.selo }))];
  },

  // Botão principal do cartão: WhatsApp quando há telefone; sem telefone, registrar o contato
  acaoContato(urlWhatsapp: string): { tipo: 'whatsapp' | 'registrar'; rotulo: string } {
    return urlWhatsapp ? { tipo: 'whatsapp', rotulo: 'Entrar em contato' } : { tipo: 'registrar', rotulo: 'Registrar contato' };
  },

  pessoas(n: number): string {
    return `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;
  },

  // Frase de situação acima do mapa. Com líderes no mapa, separa membros e líderes (Spec 014).
  resumo(f: MapaFiltrado, ehLider: (id: number) => boolean = () => false): string {
    const fora = f.soCidade.length + f.naoLocalizados.length + f.pendentes.length + f.semEndereco.length;
    if (!f.noMapa && !fora) return 'Ninguém neste filtro.';
    const areas = f.grupos.length === 1 ? '1 área' : `${f.grupos.length} áreas`;
    const lideres = f.grupos.reduce((n, g) => n + g.linhas.filter(ehLider).length, 0);
    const quem = lideres
      ? `${f.noMapa - lideres} ${f.noMapa - lideres === 1 ? 'membro' : 'membros'} · ${lideres} ${lideres === 1 ? 'líder' : 'líderes'}`
      : regrasMapa.pessoas(f.noMapa);
    return `${quem} no mapa, em ${areas}` + (fora ? `; ${regrasMapa.pessoas(fora)} sem posição (lista abaixo).` : '.');
  }
};
