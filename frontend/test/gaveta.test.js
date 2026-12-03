const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const contexto = {};
vm.runInNewContext(fs.readFileSync('frontend/admin/gaveta-regras.js', 'utf8') + '\n;globalThis.regras = regrasGaveta;', contexto);
const regras = contexto.regras;

test('alturas da gaveta (Spec 016)', () => {
  assert.equal(regras.altura('recolhida', 800), 100);
  assert.equal(regras.altura('aberta', 800), 680);
  assert.equal(regras.aberta(50), 100); // tela muito baixa: nunca menor que a recolhida
  assert.equal(regras.limitar(10, 800), 100);
  assert.equal(regras.limitar(900, 800), 680);
  assert.equal(regras.limitar(300, 800), 300);
});

test('ao soltar: estado mais próximo ou a direção do gesto rápido', () => {
  assert.equal(regras.soltar(400, 0, 800), 'aberta');
  assert.equal(regras.soltar(300, 0, 800), 'recolhida');
  assert.equal(regras.soltar(100, 0.9, 800), 'aberta');
  assert.equal(regras.soltar(600, -0.9, 800), 'recolhida');
});

test('resumo da gaveta', () => {
  assert.equal(regras.resumo(3, 10), 'Fale com eles · 3 precisam de cuidado');
  assert.equal(regras.resumo(1, 10), 'Fale com eles · 1 precisa de cuidado');
  assert.equal(regras.resumo(0, 10), 'Fale com eles · ninguém precisando de cuidado');
  assert.equal(regras.resumo(0, 0), 'Mais da Área');
});

test('lista lateral no computador (Spec 031)', () => {
  assert.equal(regras.lateral(1024, 700), true);
  assert.equal(regras.lateral(1023, 700), false); // menu embaixo: gaveta
  assert.equal(regras.lateral(1440, 500), false); // tela baixa: gaveta, como no celular
  assert.equal(regras.lateral(390, 844), false);
  assert.equal(regras.estadoInicial(true), 'aberta');
  assert.equal(regras.estadoInicial(false), 'recolhida');
  assert.equal(regras.rotuloAlca(true, true), 'Recolher a lista de pessoas');
  assert.equal(regras.rotuloAlca(true, false), 'Mostrar a lista de pessoas');
  assert.equal(regras.rotuloAlca(false, true), 'Recolher');
  assert.equal(regras.rotuloAlca(false, false), 'Mostrar mais da Área');
  assert.equal(regras.reservaInferior(true, 680, 800), 0); // a lista lateral não cobre a base do mapa
  assert.equal(regras.reservaInferior(false, 680, 800), 680);
  assert.equal(regras.reservaInferior(false, 10, 800), 100);
});

test('folgas do enquadramento descontam a lista lateral e a ferramenta', () => {
  assert.equal(regras.folgaBaixo(false), 128);
  assert.equal(regras.folgaBaixo(true), 28);
  assert.equal(regras.folgaDireita(1000, null, null), 40); // nada à direita
  assert.equal(regras.folgaDireita(1000, null, 680), 344); // lista lateral de 320 px + 24
  assert.equal(regras.folgaDireita(1000, 610, null), 414); // ferramenta de 390 px + 24
  assert.equal(regras.folgaDireita(1000, 610, 680), 414); // vale o maior
  assert.equal(regras.folgaDireita(1000, null, 1100), 40); // fora do mapa: não conta
});
