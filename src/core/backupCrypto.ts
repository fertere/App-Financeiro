// Backup com senha: o .json do backup é cifrado com AES-GCM 256, chave derivada da senha por PBKDF2-SHA-256.
// Usa só a Web Crypto (navegador, WebView e Node), sem dependência. Sem a senha não há como recuperar.

export const BACKUP_KDF_ITERATIONS = 310_000;

export interface EncryptedBackup {
  app: 'app-financeiro';
  encrypted: { v: 1; kdf: 'PBKDF2-SHA256'; iterations: number; salt: string; iv: string; data: string };
}

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Bytes em base64 sem estourar a pilha com arquivos grandes. */
function bigB64(u: Uint8Array): string {
  let out = '';
  for (let i = 0; i < u.length; i += 0x8000) out += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(out);
}

export async function encryptBackup(json: string, password: string, iterations = BACKUP_KDF_ITERATIONS): Promise<string> {
  if (!password) throw new Error('Informe a senha.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, iterations);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(json)));
  const out: EncryptedBackup = { app: 'app-financeiro', encrypted: { v: 1, kdf: 'PBKDF2-SHA256', iterations, salt: b64(salt), iv: b64(iv), data: bigB64(data) } };
  return JSON.stringify(out);
}

export function isEncryptedBackup(text: string): boolean {
  try {
    const o = JSON.parse(text) as Partial<EncryptedBackup>;
    return o?.app === 'app-financeiro' && !!o.encrypted;
  } catch {
    return false;
  }
}

/** Devolve o JSON do backup original (que depois passa por parseBackup). */
export async function decryptBackup(text: string, password: string): Promise<string> {
  const { encrypted: e } = JSON.parse(text) as EncryptedBackup;
  if (e.v !== 1) throw new Error('Backup cifrado com formato desconhecido. Atualize o app.');
  const key = await deriveKey(password, unb64(e.salt), e.iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(e.iv) as BufferSource }, key, unb64(e.data) as BufferSource);
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('Senha incorreta (ou arquivo corrompido).');
  }
}
