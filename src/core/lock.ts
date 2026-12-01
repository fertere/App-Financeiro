// Bloqueio por PIN: só o hash (SHA-256 com sal) fica salvo no aparelho, nunca o PIN.
export const PIN_MIN = 4;
export const PIN_MAX = 8;

export function validPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`).test(pin);
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function newSalt(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Bloqueia de novo se o app ficou em segundo plano por mais que `graceMs`. */
export function shouldRelock(hiddenAt: number | null, now: number, graceMs = 60_000): boolean {
  return hiddenAt !== null && now - hiddenAt > graceMs;
}
