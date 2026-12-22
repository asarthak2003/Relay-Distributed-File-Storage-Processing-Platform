/**
 * Local development bootstrap helper (Phase 0).
 *
 * Ensures `relay` and `relay_uat` databases and required extensions exist in the
 * local `relay-postgres` container, and prepares local MinIO/Silo buckets.
 *
 * Usage (after `docker compose up -d`):
 *   pnpm tsx scripts/dev-bootstrap.ts
 */
import { execFileSync } from 'node:child_process';

function queryDockerPsql(sql: string, database = 'postgres'): string {
  return execFileSync(
    'docker',
    ['exec', '-i', 'relay-postgres', 'psql', '-U', 'relay', '-d', database, '-tAc', sql],
    { encoding: 'utf8' },
  ).trim();
}

function runDockerPsql(sql: string, database = 'postgres'): void {
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'relay-postgres',
      'psql',
      '-U',
      'relay',
      '-d',
      database,
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { input: `${sql}\n`, stdio: ['pipe', 'inherit', 'inherit'] },
  );
}

function main(): void {
  console.info('[dev-bootstrap] Checking local relay-postgres databases...');
  const hasUat = queryDockerPsql("SELECT 1 FROM pg_database WHERE datname = 'relay_uat'");
  if (hasUat !== '1') {
    runDockerPsql('CREATE DATABASE relay_uat;');
  }

  for (const db of ['relay', 'relay_uat']) {
    console.info(`[dev-bootstrap] Enabling extensions on ${db}...`);
    runDockerPsql(
      [
        'CREATE EXTENSION IF NOT EXISTS pgmq;',
        'CREATE EXTENSION IF NOT EXISTS ltree;',
        'CREATE EXTENSION IF NOT EXISTS pg_trgm;',
        'CREATE EXTENSION IF NOT EXISTS btree_gin;',
        'CREATE EXTENSION IF NOT EXISTS citext;',
        'CREATE EXTENSION IF NOT EXISTS pg_stat_statements;',
      ].join(' '),
      db,
    );
  }

  console.info('[dev-bootstrap] Enabling pg_cron on postgres database...');
  runDockerPsql('CREATE EXTENSION IF NOT EXISTS pg_cron;', 'postgres');
  console.info(
    '[dev-bootstrap] Done. Ensure MinIO buckets (relay-bucket, relay-uat) exist at http://127.0.0.1:9001.',
  );
}

main();
