// ══════ GAVETA DA ÁREA: REGRAS PURAS (Spec 016) ══════
// Alturas da gaveta suspensa sobre o mapa, o estado ao soltar o arrasto e a linha de
// resumo. Sem DOM, para serem testadas em Node. No computador (Spec 031) a mesma gaveta
// vira a lista lateral à direita: aqui ficam as regras de quando isso vale e de quanto
// espaço o mapa deve deixar para ela.

type EstadoGaveta = 'recolhida' | 'aberta';

const regrasGaveta = {
  MIN: 100,         // recolhida: alça, título e chips da visão geral (Spec 031 R2)
  FRACAO: 0.85,     // aberta: 85% da altura do mapa
  ARREMESSO: 0.5,   // px/ms: acima disso, vale a direção do gesto

  aberta(palco: number): number {
    return Math.max(regrasGaveta.MIN, Math.round(palco * regrasGaveta.FRACAO));
  },
  limitar(h: number, palco: number): number {
    return Math.min(Math.max(h, regrasGaveta.MIN), regrasGaveta.aberta(palco));
  },
  altura(estado: EstadoGaveta, palco: number): number {
    return estado === 'aberta' ? regrasGaveta.aberta(palco) : regrasGaveta.MIN;
  },

  // Ao soltar: um gesto rápido vale pela direção (velocidade > 0 = subindo); devagar, vai
  // para o estado mais próximo.
  soltar(h: number, velocidade: number, palco: number): EstadoGaveta {
    if (Math.abs(velocidade) >= regrasGaveta.ARREMESSO) return velocidade > 0 ? 'aberta' : 'recolhida';
    return h >= (regrasGaveta.MIN + regrasGaveta.aberta(palco)) / 2 ? 'aberta' : 'recolhida';
  },

  // Computador: a gaveta vira lista lateral. Vale a partir de 1024 px (o menu volta ao topo,
  // ADR-0010) e com altura para o painel; tela baixa mantém a gaveta, como no celular.
  LARGURA_LATERAL: 1024,
  ALTURA_LATERAL: 500,
  lateral(largura: number, altura: number): boolean {
    return largura >= regrasGaveta.LARGURA_LATERAL && altura > regrasGaveta.ALTURA_LATERAL;
  },
  // A lista lateral já nasce aberta (é a lista do mapa); a gaveta do celular, recolhida.
  estadoInicial(lateral: boolean): EstadoGaveta {
    return lateral ? 'aberta' : 'recolhida';
  },
  rotuloAlca(lateral: boolean, aberta: boolean): string {
    if (lateral) return aberta ? 'Recolher a lista de pessoas' : 'Mostrar a lista de pessoas';
    return aberta ? 'Recolher' : 'Mostrar mais da Área';
  },
  // Quanto da base do mapa a gaveta cobre: na lista lateral, nada.
  reservaInferior(lateral: boolean, visivel: number, palco: number): number {
    return lateral ? 0 : regrasGaveta.limitar(visivel, palco);
  },
  // Recuo de baixo do enquadramento: a alça da gaveta (ou só a margem, na lista lateral).
  folgaBaixo(lateral: boolean): number {
    return lateral ? 28 : regrasGaveta.MIN + 28;
  },
  // Recuo da direita: só a ferramenta cobre o mapa (a lista lateral é docada ao lado dele),
  // contado da borda direita do mapa até a borda esquerda dela (null = fechada).
  folgaDireita(bordaDireita: number, esquerdaFerramenta: number | null): number {
    return Math.max(40, esquerdaFerramenta === null ? 0 : Math.max(0, bordaDireita - esquerdaFerramenta + 24));
  },


  // "Fale com eles · 3 precisam de cuidado"
  resumo(cuidado: number, pessoas: number): string {
    if (cuidado) return `Fale com eles · ${cuidado} ${cuidado === 1 ? 'precisa' : 'precisam'} de cuidado`;
    return pessoas ? 'Fale com eles · ninguém precisando de cuidado' : 'Mais da Área';
  }
};

// Lista lateral das pessoas (Spec 031): busca por nome e ordem da lista.
const regrasLista = {
  // Sem acento, sem maiúscula e com os espaços colapsados
  normalizar(texto: string): string {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  },
  // Toda palavra digitada precisa aparecer no nome (em qualquer ordem); busca vazia casa com todos
  casa(nome: string, busca: string): boolean {
    const palavras = regrasLista.normalizar(busca).split(' ').filter(Boolean);
    const alvo = regrasLista.normalizar(nome);
    return palavras.every(p => alvo.includes(p));
  },
  // Quem está sem discipulador vem primeiro; dentro de cada grupo, ordem alfabética
  ordenar<T extends { nome: string; semDisc: boolean }>(pessoas: T[]): T[] {
    return [...pessoas].sort((a, b) => Number(b.semDisc) - Number(a.semDisc) || a.nome.localeCompare(b.nome, 'pt-BR'));
  }
};
