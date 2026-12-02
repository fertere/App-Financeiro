import { describe, expect, it } from 'vitest';
import { hashPin, legacyHash, shouldRelock, validPin, verifyPin } from './lock';

describe('bloqueio', () => {
  it('valida PIN, gera hash com sal e decide quando bloquear de novo', async () => {
    expect(validPin('1234')).toBe(true);
    expect(validPin('12a4')).toBe(false);
    expect(validPin('123')).toBe(false);
    const a = await hashPin('1234', 's1', 1000);
    expect(a).toMatch(/^pbkdf2\$1000\$[0-9a-f]{64}$/);
    expect(a).toBe(await hashPin('1234', 's1', 1000));
    expect(a).not.toBe(await hashPin('1234', 's2', 1000));
    expect(await verifyPin('1234', 's1', a)).toEqual({ ok: true });
    expect((await verifyPin('9999', 's1', a)).ok).toBe(false);
    // Hash legado (v1.5 a v1.7): confere e devolve o hash novo para regravar.
    const legacy = await legacyHash('1234', 's1');
    const v = await verifyPin('1234', 's1', legacy);
    expect(v.ok).toBe(true);
    expect(v.upgraded).toMatch(/^pbkdf2\$/);
    expect((await verifyPin('0000', 's1', legacy)).ok).toBe(false);
    expect(shouldRelock(null, 1e6)).toBe(false);
    expect(shouldRelock(0, 30_000)).toBe(false);
    expect(shouldRelock(0, 61_000)).toBe(true);
  });
});
