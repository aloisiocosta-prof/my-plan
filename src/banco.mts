import { DatabaseSync } from 'node:sqlite';

export function abrirBanco(caminho: string) {
  const db = new DatabaseSync(caminho);

  db.exec(`
    CREATE TABLE IF NOT EXISTS tarefas (
      id INTEGER PRIMARY KEY,
      titulo TEXT NOT NULL CHECK (length(trim(titulo)) > 0)
    ) STRICT
  `);

  return db;
}

export function criarTarefa(db: DatabaseSync, titulo: string) {
  return db.prepare('INSERT INTO tarefas (titulo) VALUES (?)')
    .run(titulo.trim()).lastInsertRowid;
}

export function listarTarefas(db: DatabaseSync) {
  return db.prepare('SELECT id, titulo FROM tarefas ORDER BY id').all();
}