// Testes das regras da demonstração
import test from 'node:test';
import assert from 'node:assert/strict';
import { Validator } from '../js/validator.js';
import { FakeValidator } from '../js/fake-validator.js';
import { countBad } from '../js/report.js';

// Instância real usada nos testes de regra
const validator = new Validator();

// CPF: aceita verificadores corretos e recusa errados ou repetidos
test('confere CPF', () => {
  assert.equal(validator.isValid('cpf', '123.456.789-09'), true);
  assert.equal(validator.isValid('cpf', '123.456.789-00'), false);
  assert.equal(validator.isValid('cpf', '111.111.111-11'), false);
});

// E-mail e telefone: um caso bom e um ruim de cada
test('confere e-mail e telefone', () => {
  assert.equal(validator.isValid('email', 'ana@example.com'), true);
  assert.equal(validator.isValid('email', 'ana@@example'), false);
  assert.equal(validator.isValid('phone', '(00) 90000-0001'), true);
  assert.equal(validator.isValid('phone', '(00) 9000'), false);
});

// A contagem depende só da porta, por isso usa a implementação falsa
test('conta linhas com problema', () => {
  const rows = [[{ kind: 'email', value: 'x' }], [{ kind: 'email', value: 'y' }]];
  assert.equal(countBad(rows, new FakeValidator(['x'])), 1);
});
