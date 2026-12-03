const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const contexto = {};
vm.runInNewContext(fs.readFileSync('frontend/admin/gaveta-regras.js', 'utf8') + '\n;globalThis.regras = regrasLista;', contexto);
const regras = contexto.regras;

test('busca ignora acento, maiúscula e espaços sobrando (Spec 031)', () => {
  assert.equal(regras.normalizar('  JOSÉ   da Conceição '), 'jose da conceicao');
  assert.equal(regras.casa('José da Conceição', 'jose'), true);
  assert.equal(regras.casa('José da Conceição', 'CONCEICAO'), true);
  assert.equal(regras.casa('Maria Clara', 'joao'), false);
});

test('busca exige todas as palavras, em qualquer ordem, e vazia casa com todos', () => {
  assert.equal(regras.casa('Ana Beatriz Lima', 'lima ana'), true);
  assert.equal(regras.casa('Ana Beatriz Lima', 'ana souza'), false);
  assert.equal(regras.casa('Ana Beatriz Lima', ''), true);
  assert.equal(regras.casa('Ana Beatriz Lima', '   '), true);
  assert.equal(regras.casa('Ana', undefined), true);
});

test('ordem da lista: sem discipulador primeiro, depois por nome (pt-BR)', () => {
  const entrada = [
    { nome: 'Carla', semDisc: false }, { nome: 'Álvaro', semDisc: false },
    { nome: 'Zélia', semDisc: true }, { nome: 'Beto', semDisc: true }
  ];
  const ordem = [...regras.ordenar(entrada).map(p => p.nome)]; // copia para o Array deste contexto (o vm tem o dele)
  assert.deepEqual(ordem, ['Beto', 'Zélia', 'Álvaro', 'Carla']);
  assert.equal(entrada[0].nome, 'Carla'); // não muda a lista de entrada
});
