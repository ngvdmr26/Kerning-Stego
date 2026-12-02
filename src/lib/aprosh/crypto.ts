const ITERATIONS = 150000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

function getCrypto(): Crypto {
  const c = globalThis.crypto;
  if (!c?.subtle) {
    throw new Error('WebCrypto недоступен в этом окружении — шифрование невозможно.');
  }
  return c;
}

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const c = getCrypto();
  const base = await c.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return c.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/** salt(16) + iv(12) + AES-GCM ciphertext */
export async function encryptBytes(plain: Uint8Array, password: string): Promise<Uint8Array> {
  const c = getCrypto();
  const salt = c.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = c.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(password, salt);
  const cipher = new Uint8Array(
    await c.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key,
      plain as unknown as BufferSource
    )
  );
  const out = new Uint8Array(salt.length + iv.length + cipher.length);
  out.set(salt, 0);
  out.set(iv, salt.length);
  out.set(cipher, salt.length + iv.length);
  return out;
}

export async function decryptBytes(packed: Uint8Array, password: string): Promise<Uint8Array> {
  if (packed.length <= SALT_BYTES + IV_BYTES + 16) {
    throw new Error('Данные шифрования повреждены или обрезаны.');
  }
  const c = getCrypto();
  const salt = packed.slice(0, SALT_BYTES);
  const iv = packed.slice(SALT_BYTES, SALT_BYTES + IV_BYTES);
  const cipher = packed.slice(SALT_BYTES + IV_BYTES);
  const key = await deriveKey(password, salt);
  try {
    const plain = await c.subtle.decrypt({ name: 'AES-GCM', iv: iv as unknown as BufferSource }, key, cipher);
    return new Uint8Array(plain);
  } catch {
    throw new Error('Неверный пароль или данные повреждены.');
  }
}
