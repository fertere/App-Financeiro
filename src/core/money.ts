/** Arredonda para centavos (meio para cima, com correção do erro de ponto flutuante). */
export function round2(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

export function sum(values: number[]): number {
  return round2(values.reduce((a, b) => a + b, 0));
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export function formatBRL(v: number): string {
  return brl.format(v);
}
