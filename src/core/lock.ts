// Bloqueio por PIN: só o hash (PBKDF2-SHA-256 com sal) fica salvo no aparelho, nunca o PIN.
// O PIN protege a TELA (alguém com o celular desbloqueado na mão). Não cifra os dados do aparelho:
// quem tem acesso ao armazenamento do app lê os dados sem precisar do PIN.
export const PIN_MIN = 4;
export const PIN_MAX = 8;

export function validPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`).test(pin);
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Iterações do PBKDF2: lento de propósito (dificulta testar todos os PINs), ~0,2 s num celular médio. */
export const PIN_ITERATIONS = 150_000;

/** Formato legado (v1.5 a v1.7): SHA-256 simples, rápido demais para PIN de 4 dígitos. */
export async function legacyHash(pin: string, salt: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`)));
}

export async function hashPin(pin: string, salt: string, iterations = PIN_ITERATIONS): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations }, key, 256);
  return `pbkdf2$${iterations}$${hex(bits)}`;
}

/**
 * Confere o PIN contra o hash salvo (novo ou legado). Se o salvo era legado e o PIN confere,
 * devolve `upgraded` com o hash novo para regravar.
 */
export async function verifyPin(pin: string, salt: string, stored: string): Promise<{ ok: boolean; upgraded?: string }> {
  if (stored.startsWith('pbkdf2$')) {
    const iter = Number(stored.split('$')[1]);
    return { ok: (await hashPin(pin, salt, iter)) === stored };
  }
  const ok = (await legacyHash(pin, salt)) === stored;
  return ok ? { ok, upgraded: await hashPin(pin, salt) } : { ok };
}

export function newSalt(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Bloqueia de novo se o app ficou em segundo plano por mais que `graceMs`. */
export function shouldRelock(hiddenAt: number | null, now: number, graceMs = 60_000): boolean {
  return hiddenAt !== null && now - hiddenAt > graceMs;
}
