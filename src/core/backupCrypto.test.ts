import { describe, expect, it } from 'vitest';
import { decryptBackup, encryptBackup, isEncryptedBackup } from './backupCrypto';
import { makeBackup, parseBackup } from './schema';
import { sampleData } from '../sample/sample';

describe('backup com senha', () => {
  it('cifra, reconhece e decifra de volta para um backup válido', async () => {
    const json = JSON.stringify(makeBackup(sampleData(), 'teste'));
    const enc = await encryptBackup(json, 'minha senha', 1000);
    expect(isEncryptedBackup(enc)).toBe(true);
    expect(isEncryptedBackup(json)).toBe(false);
    expect(enc).not.toContain('Aluguel');
    const back = await decryptBackup(enc, 'minha senha');
    expect(back).toBe(json);
    expect(parseBackup(back).fixedCosts.length).toBeGreaterThan(0);
  });

  it('senha errada dá erro claro', async () => {
    const enc = await encryptBackup('{"a":1}', 'certa', 1000);
    await expect(decryptBackup(enc, 'errada')).rejects.toThrow('Senha incorreta');
  });
});
