// Rodízio do backup automático. Funções puras.
import type { DateKey } from './types';

export const AUTO_BACKUP_KEEP = 7;
export const AUTO_BACKUP_PREFIX = 'financas-auto-';

export const autoBackupName = (day: DateKey) => `${AUTO_BACKUP_PREFIX}${day}.json`;

/** Data do arquivo automático, ou null se não é um. */
export function autoBackupDay(name: string): DateKey | null {
  const m = new RegExp(`^${AUTO_BACKUP_PREFIX}(\\d{4}-\\d{2}-\\d{2})\\.json$`).exec(name);
  return m ? m[1] : null;
}

/**
 * Precisa gravar? Só quando os dados mudaram desde o último backup automático. O arquivo é um por
 * dia: gravar de novo no mesmo dia sobrescreve o do dia.
 */
export function needsAutoBackup(lastHash: string | null, currentHash: string): boolean {
  return lastHash !== currentHash;
}

/** Arquivos automáticos a apagar para manter só os `keep` mais recentes. Outros arquivos não são tocados. */
export function backupsToPrune(names: string[], keep = AUTO_BACKUP_KEEP): string[] {
  const autos = names.filter((n) => autoBackupDay(n)).sort().reverse();
  return autos.slice(keep);
}

/** Hash curto e estável de um texto (FNV-1a 32 bits), para saber se os dados mudaram. */
export function quickHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}
