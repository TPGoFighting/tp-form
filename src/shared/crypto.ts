import type { EncryptedEnvelope } from './schema.ts';

function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(arr).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < arr.byteLength; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    const out = new Uint8Array(new ArrayBuffer(buf.length));
    out.set(buf);
    return out;
  }
  const binary = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function generateE2EEKeyPair(): Promise<{
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  fingerprint: string;
}> {
  const subtle = globalThis.crypto.subtle;
  const keyPair = await subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt']
  );

  const publicKeyJwk = await subtle.exportKey('jwk', keyPair.publicKey);
  const privateKeyJwk = await subtle.exportKey('jwk', keyPair.privateKey);

  const digest = await subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify({ n: publicKeyJwk.n, e: publicKeyJwk.e }))
  );
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(':')
    .toUpperCase();

  return { publicKeyJwk, privateKeyJwk, fingerprint: hex };
}

export async function encryptSubmissionPayload(
  payload: Record<string, unknown>,
  publicKeyJwk: JsonWebKey
): Promise<EncryptedEnvelope> {
  const subtle = globalThis.crypto.subtle;
  const rsaPublic = await subtle.importKey(
    'jwk',
    publicKeyJwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );

  const aesKey = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const encoded = new TextEncoder().encode(JSON.stringify(payload));

  const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);
  const rawAes = await subtle.exportKey('raw', aesKey);
  const encryptedKey = await subtle.encrypt({ name: 'RSA-OAEP' }, rsaPublic, rawAes);

  return {
    alg: 'RSA-OAEP+AES-256-GCM',
    encryptedKey: toBase64(encryptedKey),
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertext),
  };
}

export async function decryptSubmissionPayload(
  envelope: EncryptedEnvelope,
  privateKeyJwk: JsonWebKey
): Promise<Record<string, unknown>> {
  const subtle = globalThis.crypto.subtle;
  const rsaPrivate = await subtle.importKey(
    'jwk',
    privateKeyJwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt']
  );

  const rawAes = await subtle.decrypt(
    { name: 'RSA-OAEP' },
    rsaPrivate,
    fromBase64(envelope.encryptedKey)
  );
  const aesKey = await subtle.importKey('raw', rawAes, { name: 'AES-GCM' }, false, ['decrypt']);

  const plaintext = await subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(envelope.iv) },
    aesKey,
    fromBase64(envelope.ciphertext)
  );

  return JSON.parse(new TextDecoder().decode(plaintext)) as Record<string, unknown>;
}
