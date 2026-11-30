import { DatabaseSync } from 'node:sqlite';

export function abrirBanco(caminho: string) {
  const db = new DatabaseSync(caminho);

  try {
    db.exec('BEGIN IMMEDIATE');

    const versao = db.prepare('PRAGMA user_version').get()?.['user_version'];

    if (versao === 0) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS tarefas (
          id INTEGER PRIMARY KEY,
          titulo TEXT NOT NULL CHECK (length(trim(titulo)) > 0)
        ) STRICT;

        ALTER TABLE tarefas
          ADD COLUMN status TEXT NOT NULL DEFAULT 'A fazer'
          CHECK (status IN (
            'A fazer', 'Em andamento', 'Aguardando', 'Concluída', 'Cancelada'
          ));

        ALTER TABLE tarefas
          ADD COLUMN prioridade TEXT NOT NULL DEFAULT 'Normal'
          CHECK (prioridade IN ('Baixa', 'Normal', 'Alta', 'Urgente'));

        PRAGMA user_version = 1;
      `);
    } else if (versao !== 1) {
      throw new Error(`Versão do banco incompatível: ${String(versao)}`);
    }

    db.exec('COMMIT');
    return db;
  } catch (erro) {
    db.close();
    throw erro;
  }
}

export function criarTarefa(db: DatabaseSync, titulo: string) {
  return db.prepare('INSERT INTO tarefas (titulo) VALUES (?)')
    .run(titulo.trim()).lastInsertRowid;
}

export function listarTarefas(db: DatabaseSync) {
  return db.prepare('SELECT id, titulo FROM tarefas ORDER BY id').all();
}