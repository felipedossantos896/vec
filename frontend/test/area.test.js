const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const contexto = {};
vm.runInNewContext(fs.readFileSync('frontend/admin/area-regras.js', 'utf8') + '\n;globalThis.regras = regrasArea;', contexto);
const regras = contexto.regras;
const p = (nome, dias, o = {}) => ({ nome, diasSemContato: dias, semDiscipulador: false, naoBatizado: false, semCelula: false, ...o });

test('urgência: sem contato pesa mais; nenhum contato é o mais longo; empate pelo nome', () => {
  const l = [p('Bia', 70), p('Ana', 70), p('Caio', 94), p('Duda', null), p('Edu', 10, { semDiscipulador: true }), p('Fábio', 5)];
  assert.deepEqual([...regras.urgentes(l, 4).map(x => x.nome)], ['Duda', 'Caio', 'Ana', 'Bia']);
  assert.equal(regras.urgentes(l, 10).length, 6);
  assert.ok(regras.prioridade(p('X', 10, { semDiscipulador: true })) > regras.prioridade(p('Y', 10)));
});

test('motivo em uma frase', () => {
  assert.equal(regras.motivo(p('A', null)), 'Nenhum contato registrado');
  assert.equal(regras.motivo(p('A', 94, { semDiscipulador: true })), '94 dias sem contato');
  assert.equal(regras.motivo(p('A', 5, { semDiscipulador: true })), 'Sem discipulador');
  assert.equal(regras.motivo(p('A', 5, { semCelula: true })), 'Sem célula');
  assert.equal(regras.motivo(p('A', 5, { naoBatizado: true })), 'Sem batismo');
});

test('rótulo do ponto e link do WhatsApp', () => {
  assert.equal(regras.rotulo(['Ana Clara Souza']), 'Ana');
  assert.equal(regras.rotulo(['Ana', 'Bia', 'Caio']), '3 pessoas');
  assert.equal(regras.rotulo([]), '');
  assert.equal(regras.whatsapp('(85) 98204-3393'), 'https://wa.me/5585982043393');
  assert.equal(regras.whatsapp('8532221111'), 'https://wa.me/558532221111');
  assert.equal(regras.whatsapp('123'), '');
  assert.equal(regras.whatsapp(undefined), '');
});

test('visão geral: os três números são filtros, na ordem das lentes', () => {
  const c = regras.cartoes({ todos: 15, semDisc: 7, servir: 12 }, 'semDisc');
  assert.deepEqual([...c.map(x => x.lente)], ['todos', 'semDisc', 'servir']);
  assert.deepEqual([...c.map(x => x.rotulo)], ['Todas as pessoas', 'Sem discipulador', 'Prontos para servir']);
  assert.deepEqual([...c.map(x => x.n)], [15, 7, 12]);
  assert.deepEqual([...c.map(x => x.ativo)], [false, true, false]);
  assert.deepEqual([...c.map(x => x.chip)], ['Todos 15', '7 sem discipulador', '12 prontos']);
});

test('visão geral: alerta só quando há gente sem discipulador', () => {
  assert.equal(regras.cartoes({ todos: 5, semDisc: 2, servir: 0 }, 'todos')[1].alerta, true);
  assert.equal(regras.cartoes({ todos: 5, semDisc: 0, servir: 0 }, 'todos')[1].alerta, false);
  assert.equal(regras.cartoes({}, 'todos').every(x => x.n === 0 && !x.alerta), true);
  assert.equal(regras.cartoes({ todos: 5, semDisc: 2, servir: 3 }, 'todos').filter(x => x.alerta).length, 1);
});

test('chip no singular e no plural', () => {
  assert.equal(regras.chip('todos', 1), 'Todos 1');
  assert.equal(regras.chip('servir', 1), '1 pronto');
  assert.equal(regras.chip('semDisc', 1), '1 sem discipulador');
  assert.equal(regras.chip('todos', 0), 'Todos 0');
});

test('trocar de filtro: tocar no selecionado volta para todos', () => {
  assert.equal(regras.proximaLente('todos', 'semDisc'), 'semDisc');
  assert.equal(regras.proximaLente('semDisc', 'semDisc'), 'todos');
  assert.equal(regras.proximaLente('semDisc', 'servir'), 'servir');
  assert.equal(regras.proximaLente('todos', 'todos'), 'todos');
  assert.equal(regras.proximaLente('semDisc', 'inexistente'), 'todos');
});

test('linha "Sem célula" só aparece quando há alguém', () => {
  assert.deepEqual({ ...regras.linhaSemCelula(3) }, { rotulo: 'Sem célula', n: 3 });
  assert.equal(regras.linhaSemCelula(0), null);
});

test('subtítulo da lista de células', () => {
  assert.equal(regras.tituloCelulas(false), 'Células');
  assert.equal(regras.tituloCelulas(true), 'Célula selecionada');
});
