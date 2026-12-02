import { describe, expect, it } from 'vitest';
import { buildPreview, candidatesToExpenses, categorize, parseAmount, parseCSV, parseDate, parseOFX, parseStatement, suggestKeyword } from './importer';
import type { Expense } from './types';

const OFX = `OFXHEADER:100
DATA:OFXSGML
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20270203120000[-3:BRT]
<TRNAMT>-25.90
<FITID>abc1
<MEMO>UBER *TRIP HELP.UBER.COM
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20270205
<TRNAMT>2887.00
<FITID>abc2
<MEMO>SALARIO EMPRESA
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20270206
<TRNAMT>-132.45
<FITID>abc3
<NAME>Supermercado Bom Preço
</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

describe('leitura de extrato', () => {
  it('números e datas em formato brasileiro e internacional', () => {
    expect(parseAmount('1.234,56')).toBe(1234.56);
    expect(parseAmount('-1,234.56')).toBe(-1234.56);
    expect(parseAmount('R$ 12,30')).toBe(12.3);
    expect(parseAmount('(12,30)')).toBe(-12.3);
    expect(parseAmount('12,30-')).toBe(-12.3);
    expect(parseAmount('abc')).toBeNull();
    expect(parseDate('31/01/2027')).toBe('2027-01-31');
    expect(parseDate('5/2/27')).toBe('2027-02-05');
    expect(parseDate('2027-01-31')).toBe('2027-01-31');
    expect(parseDate('20270131120000[-3:BRT]')).toBe('2027-01-31');
  });
  it('lê OFX (SGML)', () => {
    const rows = parseOFX(OFX);
    expect(rows).toEqual([
      { date: '2027-02-03', amount: -25.9, description: 'UBER *TRIP HELP.UBER.COM', fitid: 'abc1' },
      { date: '2027-02-05', amount: 2887, description: 'SALARIO EMPRESA', fitid: 'abc2' },
      { date: '2027-02-06', amount: -132.45, description: 'Supermercado Bom Preço', fitid: 'abc3' },
    ]);
    expect(parseStatement('extrato.txt', OFX)).toHaveLength(3);
  });
  it('lê CSV de conta (Nubank: Data,Valor,Identificador,Descrição)', () => {
    const csv = 'Data,Valor,Identificador,Descrição\n03/02/2027,-25.90,id1,Compra no débito - Uber\n05/02/2027,2887.00,id2,Transferência recebida\n';
    expect(parseCSV(csv)).toEqual([
      { date: '2027-02-03', amount: -25.9, description: 'Compra no débito - Uber' },
      { date: '2027-02-05', amount: 2887, description: 'Transferência recebida' },
    ]);
  });
  it('lê CSV com ; e vírgula decimal, e sem cabeçalho', () => {
    const csv = '﻿Data Lançamento;Histórico;Descrição;Valor;Saldo\n03/02/2027;Compra;"Padaria; Pão Quente";-12,50;1.000,00\n';
    expect(parseCSV(csv)).toEqual([{ date: '2027-02-03', amount: -12.5, description: 'Padaria; Pão Quente' }]);
    expect(parseCSV('2027-02-03,Netflix,39.90\n2027-02-04,Uber,20')).toEqual([
      { date: '2027-02-03', amount: 39.9, description: 'Netflix' },
      { date: '2027-02-04', amount: 20, description: 'Uber' },
    ]);
  });
});

describe('categorização e prévia', () => {
  it('regras do usuário vêm antes das padrão; palavra com espaço casa palavra inteira', () => {
    expect(categorize('UBER *TRIP', []).category).toBe('Transporte');
    expect(categorize('UBER *TRIP', [{ keyword: 'uber', category: 'Trabalho' }]).category).toBe('Trabalho');
    expect(categorize('Drogasil 123', []).category).toBe('Saúde e academia');
    expect(categorize('Barbearia do Zé', []).category).toBe('Cuidados pessoais');
    expect(categorize('Bar do Zé', []).category).toBe('Lazer');
    expect(categorize('XPTO LTDA', []).category).toBe('Outros');
    expect(suggestKeyword('PIX enviado - Barbearia do Zé 123')).toBe('barbearia');
  });
  it('só saídas viram gasto, duplicados ficam desmarcados e créditos são somados', () => {
    const rows = parseOFX(OFX);
    const existing: Expense[] = [{ id: 'x', date: '2027-02-06', amount: 132.45, category: 'Alimentação' }];
    const p = buildPreview(rows, existing, []);
    expect(p.candidates.map((c) => [c.row.amount, c.category, c.duplicate, c.selected])).toEqual([
      [-25.9, 'Transporte', false, true],
      [-132.45, 'Alimentação', true, false],
    ]);
    expect(p).toMatchObject({ creditsTotal: 2887, creditsCount: 1 });
    let n = 0;
    const exps = candidatesToExpenses(p.candidates, () => `i${++n}`, 'T');
    expect(exps).toEqual([{ id: 'i1', date: '2027-02-03', amount: 25.9, category: 'Transporte', note: 'UBER *TRIP HELP.UBER.COM', tags: [], shared: null, recurringId: null, createdAt: 'T', externalId: 'ofx:abc1' }]);
    // Importar o mesmo arquivo de novo: tudo duplicado.
    expect(buildPreview(rows, [...existing, ...exps], []).candidates.every((c) => c.duplicate)).toBe(true);
  });
  it('fatura só com positivos: positivos são as compras', () => {
    const p = buildPreview([{ date: '2027-02-01', amount: 39.9, description: 'Netflix' }], [], []);
    expect(p.candidates).toHaveLength(1);
    expect(p.creditsCount).toBe(0);
  });
});
