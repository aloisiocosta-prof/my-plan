import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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

test('cria um banco vazio na versão 1 com os padrões de uma nova tarefa', (t) => {
  const db = abrirBanco(':memory:');
  t.after(() => db.close());

  assert.equal(db.prepare('PRAGMA user_version').get()?.['user_version'], 1);
  assert.equal(listarTarefas(db).length, 0);

  criarTarefa(db, 'Planejar a semana');

  const tarefa = db.prepare('SELECT status, prioridade FROM tarefas').get();
  assert.ok(tarefa);
  assert.equal(tarefa['status'], 'A fazer');
  assert.equal(tarefa['prioridade'], 'Normal');
});

test('reabre o banco sem duplicar tarefas nem restaurar os valores padrão', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'my-plan-reabertura-'));
  const caminho = join(pasta, 'planner.sqlite');

  try {
    const primeira = abrirBanco(caminho);
    try {
      primeira.prepare(`
        INSERT INTO tarefas (id, titulo, status, prioridade)
        VALUES (?, ?, ?, ?)
      `).run(42, 'Revisar material', 'Em andamento', 'Alta');
    } finally {
      primeira.close();
    }

    const segunda = abrirBanco(caminho);
    try {
      const tarefas = segunda.prepare(`
        SELECT id, titulo, status, prioridade FROM tarefas
      `).all();

      assert.equal(tarefas.length, 1);
      const [tarefa] = tarefas;
      assert.ok(tarefa);
      assert.equal(tarefa['id'], 42);
      assert.equal(tarefa['titulo'], 'Revisar material');
      assert.equal(tarefa['status'], 'Em andamento');
      assert.equal(tarefa['prioridade'], 'Alta');
      assert.equal(
        segunda.prepare('PRAGMA user_version').get()?.['user_version'],
        1
      );
    } finally {
      segunda.close();
    }
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test('migra o banco antigo preservando o ID e o título da tarefa', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'my-plan-legado-'));
  const caminho = join(pasta, 'planner.sqlite');

  try {
    const antigo = new DatabaseSync(caminho);
    try {
      antigo.exec(`
        CREATE TABLE tarefas (
          id INTEGER PRIMARY KEY,
          titulo TEXT NOT NULL CHECK (length(trim(titulo)) > 0)
        ) STRICT
      `);
      antigo.prepare('INSERT INTO tarefas (id, titulo) VALUES (?, ?)')
        .run(42, 'Preparar aula de Projeto Integrador');
    } finally {
      antigo.close();
    }

    const migrado = abrirBanco(caminho);
    try {
      const linhas = migrado.prepare(`
        SELECT id, titulo, status, prioridade FROM tarefas
      `).all();

      assert.equal(linhas.length, 1);
      const [tarefa] = linhas;
      assert.ok(tarefa);
      assert.equal(tarefa['id'], 42);
      assert.equal(tarefa['titulo'], 'Preparar aula de Projeto Integrador');
      assert.equal(tarefa['status'], 'A fazer');
      assert.equal(tarefa['prioridade'], 'Normal');
      assert.equal(
        migrado.prepare('PRAGMA user_version').get()?.['user_version'],
        1
      );
    } finally {
      migrado.close();
    }
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});