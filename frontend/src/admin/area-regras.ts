// ══════ ÁREA: REGRAS PURAS (Spec 009, ADR-0010) ══════
// Ordem de urgência de "Fale com eles", texto do motivo, rótulo de cada ponto do mapa e
// link do WhatsApp. Sem DOM, para serem testadas em Node.

type PessoaArea = { nome: string; diasSemContato: number | null; semDiscipulador: boolean; naoBatizado: boolean; semCelula: boolean };
// Um número da visão geral: é o cartão do painel, o chip da gaveta e o filtro do mapa (Spec 031 R2).
type CartaoLente = { lente: string; rotulo: string; n: number; ativo: boolean; alerta: boolean; chip: string };

const regrasArea = {
  LENTES: [['todos', 'Todos'], ['semDisc', 'Sem discipulador'], ['servir', 'Prontos para servir']] as [string, string][],
  DIAS_ALERTA: 60,

  // Texto curto do chip da gaveta recolhida: "Todos 15", "7 sem discipulador", "12 prontos".
  chip(lente: string, n: number): string {
    if (lente === 'semDisc') return `${n} sem discipulador`;
    if (lente === 'servir') return `${n} ${n === 1 ? 'pronto' : 'prontos'}`;
    return `Todos ${n}`;
  },

  // Os três números do topo, na ordem de LENTES. `contagens` traz o total de cada lente.
  // "Sem discipulador" vira alerta (fundo laranja) quando maior que zero.
  cartoes(contagens: Record<string, number>, atual: string): CartaoLente[] {
    return regrasArea.LENTES.map(([lente, rotulo]) => {
      const n = contagens[lente] || 0;
      return { lente, rotulo: lente === 'todos' ? 'Todas as pessoas' : rotulo, n, ativo: lente === atual, alerta: lente === 'semDisc' && n > 0, chip: regrasArea.chip(lente, n) };
    });
  },

  // Tocar no filtro já selecionado volta para todos; lente desconhecida também.
  proximaLente(atual: string, clicada: string): string {
    if (!regrasArea.LENTES.some(([k]) => k === clicada)) return 'todos';
    return clicada === atual ? 'todos' : clicada;
  },

  // Subtítulo da lista de células (o CSS põe em caixa alta).
  tituloCelulas(selecionada: boolean): string {
    return selecionada ? 'Célula selecionada' : 'Células';
  },

  // Última linha da lista de células: igual às outras, com anel tracejado. Nula quando todos têm célula.
  linhaSemCelula(n: number): { rotulo: string; n: number } | null {
    return n > 0 ? { rotulo: 'Sem célula', n } : null;
  },

  // Quanto maior, mais urgente: tempo sem contato pesa mais; sem contato nenhum conta
  // como o mais longo; sem discipulador, sem célula e sem batismo somam.
  prioridade(p: PessoaArea): number {
    const dias = p.diasSemContato === null ? 365 : Math.min(p.diasSemContato, 365);
    return dias + (p.semDiscipulador ? 40 : 0) + (p.semCelula ? 30 : 0) + (p.naoBatizado ? 20 : 0);
  },

  // Até `n` pessoas, da mais urgente para a menos; empate pelo nome.
  urgentes<T extends PessoaArea>(lista: T[], n: number): T[] {
    return [...lista].sort((a, b) => regrasArea.prioridade(b) - regrasArea.prioridade(a) || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, n);
  },

  // A frase do motivo principal (uma linha, sem quebrar).
  motivo(p: PessoaArea): string {
    if (p.diasSemContato === null) return 'Nenhum contato registrado';
    if (p.diasSemContato >= regrasArea.DIAS_ALERTA) return `${p.diasSemContato} dias sem contato`;
    if (p.semDiscipulador) return 'Sem discipulador';
    if (p.semCelula) return 'Sem célula';
    if (p.naoBatizado) return 'Sem batismo';
    return `${p.diasSemContato} dias sem contato`;
  },

  // Rótulo do ponto no mapa: o primeiro nome se for uma pessoa, senão a contagem.
  rotulo(nomes: string[]): string {
    if (!nomes.length) return '';
    return nomes.length === 1 ? nomes[0].split(/\s+/)[0] : `${nomes.length} pessoas`;
  },

  // Link do WhatsApp para um telefone brasileiro com DDD (10 ou 11 dígitos); '' se inválido.
  whatsapp(tel: string | undefined): string {
    const d = String(tel || '').replace(/\D/g, '');
    return d.length === 10 || d.length === 11 ? `https://wa.me/55${d}` : '';
  }
};
