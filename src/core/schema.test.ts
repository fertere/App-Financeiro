import { describe, expect, it } from 'vitest';
import { sampleData } from '../sample/sample';
import { makeBackup, migrate, parseBackup, SCHEMA_VERSION } from './schema';

describe('backup e migração', () => {
  it('ida e volta preserva os dados', () => {
    const d = sampleData();
    const back = parseBackup(JSON.stringify(makeBackup(d, '1.0.0')));
    expect(back).toEqual(d);
  });
  it('recusa arquivo que não é backup', () => {
    expect(() => parseBackup('{"foo":1}')).toThrow(/não é um backup/);
    expect(() => parseBackup('nope')).toThrow(/JSON/);
  });
  it('recusa backup de versão mais nova', () => {
    const b = { ...makeBackup(sampleData(), '9.0.0'), schemaVersion: SCHEMA_VERSION + 1 };
    expect(() => parseBackup(JSON.stringify(b))).toThrow(/mais novo/);
  });
  it('aplica migrações em sequência', () => {
    const migs = { 1: (d: Record<string, unknown>) => ({ ...d, a: 1 }), 2: (d: Record<string, unknown>) => ({ ...d, b: 2 }) };
    expect(migrate({}, 1, migs, 3)).toEqual({ a: 1, b: 2 });
    expect(() => migrate({}, 1, { 1: migs[1] }, 3)).toThrow(/Sem migração/);
  });
  it('preenche campos ausentes', () => {
    const d = sampleData() as unknown as Record<string, unknown>;
    delete (d.profile as Record<string, unknown>).decisions;
    delete d.closings;
    const back = parseBackup(JSON.stringify({ app: 'app-financeiro', schemaVersion: 1, data: d }));
    expect(back.profile.decisions).toEqual([]);
    expect(back.closings).toEqual([]);
  });
});
