import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco, criarTarefa, listarTarefas } from './banco.mts';

test('salva e recupera o título de uma demanda', (t) => {
  const db = abrirBanco(':memory:');
  t.after(() => db.close());

  criarTarefa(db, '  Preparar aula de Projeto Integrador  ');

  const tarefas = listarTarefas(db);
  assert.equal(tarefas.length, 1);
  
  const [tarefa] = tarefas;
  assert.ok(tarefa);
  assert.equal(tarefa['titulo'], 'Preparar aula de Projeto Integrador');
});

test('recusa título em branco e mantém o banco vazio', (t) => {
  const db = abrirBanco(':memory:');
  t.after(() => db.close());

  assert.throws(() => criarTarefa(db, '   '), /CHECK constraint failed/);
  assert.equal(listarTarefas(db).length, 0);
});