import { describe, expect, it } from 'vitest';
import { autoBackupDay, autoBackupName, backupsToPrune, needsAutoBackup, quickHash } from './backups';

describe('backup automático', () => {
  it('nomeia, reconhece e faz rodízio só dos automáticos', () => {
    expect(autoBackupName('2027-02-01')).toBe('financas-auto-2027-02-01.json');
    expect(autoBackupDay('financas-auto-2027-02-01.json')).toBe('2027-02-01');
    expect(autoBackupDay('financas-backup-2027-02-01.json')).toBeNull();
    const names = ['outro.json', ...Array.from({ length: 9 }, (_, i) => autoBackupName(`2027-02-0${i + 1}`))];
    expect(backupsToPrune(names, 7)).toEqual(['financas-auto-2027-02-02.json', 'financas-auto-2027-02-01.json']);
  });
  it('só grava quando os dados mudam', () => {
    const h = quickHash('{"a":1}');
    expect(h).toBe(quickHash('{"a":1}'));
    expect(h).not.toBe(quickHash('{"a":2}'));
    expect(needsAutoBackup(null, h)).toBe(true);
    expect(needsAutoBackup(h, h)).toBe(false);
  });
});
