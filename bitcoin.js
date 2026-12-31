const FIELD_P = BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEFFFFFC2F');
const CURVE_N = BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141');
const GENERATOR = {
  x: BigInt('0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798'),
  y: BigInt('0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8'),
};

const RIPEMD_ZL = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
  7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8,
  3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12,
  1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2,
  4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13,
];
const RIPEMD_ZR = [
  5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12,
  6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2,
  15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13,
  8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14,
  12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11,
];
const RIPEMD_SL = [
  11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8,
  7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12,
  11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5,
  11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12,
  9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6,
];
const RIPEMD_SR = [
  8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6,
  9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11,
  9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5,
  15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8,
  8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11,
];
const RIPEMD_KL = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e];
const RIPEMD_KR = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function mod(value, modulus) {
  return ((value % modulus) + modulus) % modulus;
}

function modInverse(value, modulus) {
  let oldR = mod(value, modulus);
  let r = modulus;
  let oldS = 1n;
  let s = 0n;
  while (r !== 0n) {
    const quotient = oldR / r;
    [oldR, r] = [r, oldR - quotient * r];
    [oldS, s] = [s, oldS - quotient * s];
  }
  return mod(oldS, modulus);
}

function addPoints(first, second) {
  if (first === null) return second;
  if (second === null) return first;
  const { x: x1, y: y1 } = first;
  const { x: x2, y: y2 } = second;
  if (x1 === x2 && mod(y1 + y2, FIELD_P) === 0n) return null;
  let slope;
  if (x1 === x2 && y1 === y2) {
    slope = mod(3n * x1 * x1 * modInverse(2n * y1, FIELD_P), FIELD_P);
  } else {
    slope = mod((y2 - y1) * modInverse(x2 - x1, FIELD_P), FIELD_P);
  }
  const x3 = mod(slope * slope - x1 - x2, FIELD_P);
  const y3 = mod(slope * (x1 - x3) - y1, FIELD_P);
  return { x: x3, y: y3 };
}

function multiplyPoint(scalar, point = GENERATOR) {
  let result = null;
  let addend = point;
  let remaining = scalar;
  while (remaining > 0n) {
    if (remaining & 1n) result = addPoints(result, addend);
    addend = addPoints(addend, addend);
    remaining >>= 1n;
  }
  return result;
}

function bytesToBigInt(bytes) {
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  return value;
}

function bigIntToBytes(value, length = 32) {
  const bytes = new Uint8Array(length);
  for (let index = length - 1; index >= 0; index -= 1) {
    bytes[index] = Number(value & 0xffn);
    value >>= 8n;
  }
  return bytes;
}

function bigIntToHex(value, length = 64) {
  return value.toString(16).padStart(length, '0');
}

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function concatenateBytes(...arrays) {
  const length = arrays.reduce((total, array) => total + array.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const array of arrays) {
    result.set(array, offset);
    offset += array.length;
  }
  return result;
}

function rotateLeft(value, shift) {
  return (value << shift) | (value >>> (32 - shift));
}

function ripemdFunction(round, x, y, z) {
  if (round === 0) return x ^ y ^ z;
  if (round === 1) return (x & y) | (~x & z);
  if (round === 2) return (x | ~y) ^ z;
  if (round === 3) return (x & z) | (y & ~z);
  return x ^ (y | ~z);
}

function ripemd160(bytes) {
  const bitLength = BigInt(bytes.length) * 8n;
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setBigUint64(paddedLength - 8, bitLength, true);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe | 0;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0 | 0;

  for (let offset = 0; offset < paddedLength; offset += 64) {
    const words = new Array(16);
    for (let index = 0; index < 16; index += 1) {
      words[index] = view.getInt32(offset + index * 4, true);
    }

    let al = h0 | 0;
    let bl = h1 | 0;
    let cl = h2 | 0;
    let dl = h3 | 0;
    let el = h4 | 0;
    let ar = h0 | 0;
    let br = h1 | 0;
    let cr = h2 | 0;
    let dr = h3 | 0;
    let er = h4 | 0;

    for (let index = 0; index < 80; index += 1) {
      const round = Math.floor(index / 16);
      const left = (rotateLeft((al + ripemdFunction(round, bl, cl, dl) + words[RIPEMD_ZL[index]] + RIPEMD_KL[round]) | 0, RIPEMD_SL[index]) + el) | 0;
      const right = (rotateLeft((ar + ripemdFunction(4 - round, br, cr, dr) + words[RIPEMD_ZR[index]] + RIPEMD_KR[round]) | 0, RIPEMD_SR[index]) + er) | 0;

      al = el;
      el = dl;
      dl = rotateLeft(cl, 10);
      cl = bl;
      bl = left;

      ar = er;
      er = dr;
      dr = rotateLeft(cr, 10);
      cr = br;
      br = right;
    }

    const temporary = (h1 + cl + dr) | 0;
    h1 = (h2 + dl + er) | 0;
    h2 = (h3 + el + ar) | 0;
    h3 = (h4 + al + br) | 0;
    h4 = (h0 + bl + cr) | 0;
    h0 = temporary;
  }

  const result = new Uint8Array(20);
  const resultView = new DataView(result.buffer);
  resultView.setInt32(0, h0, true);
  resultView.setInt32(4, h1, true);
  resultView.setInt32(8, h2, true);
  resultView.setInt32(12, h3, true);
  resultView.setInt32(16, h4, true);
  return result;
}

async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return new Uint8Array(digest);
}

async function hash160(bytes) {
  return ripemd160(await sha256(bytes));
}

function base58Encode(bytes) {
  let value = bytesToBigInt(bytes);
  let encoded = '';
  while (value > 0n) {
    const remainder = Number(value % 58n);
    encoded = BASE58_ALPHABET[remainder] + encoded;
    value /= 58n;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    encoded = '1' + encoded;
  }
  return encoded;
}

async function base58CheckEncode(payload) {
  const checksum = (await sha256(await sha256(payload))).slice(0, 4);
  return base58Encode(concatenateBytes(payload, checksum));
}

function generatePrivateKey() {
  while (true) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    const candidate = bytesToBigInt(bytes);
    if (candidate >= 1n && candidate < CURVE_N) return candidate;
  }
}

function serializePublicKey(point, compressed = true) {
  const x = bigIntToBytes(point.x);
  if (!compressed) return concatenateBytes(new Uint8Array([0x04]), x, bigIntToBytes(point.y));
  const prefix = point.y & 1n ? 0x03 : 0x02;
  return concatenateBytes(new Uint8Array([prefix]), x);
}

async function generateWallet() {
  const privateKey = generatePrivateKey();
  const publicPoint = multiplyPoint(privateKey);
  const publicKey = serializePublicKey(publicPoint);
  const publicKeyHash = await hash160(publicKey);
  const address = await base58CheckEncode(concatenateBytes(new Uint8Array([0x00]), publicKeyHash));
  return {
    privateKeyHex: bigIntToHex(privateKey),
    privateKeyDecimal: privateKey.toString(),
    publicKeyHex: bytesToHex(publicKey),
    address,
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CURVE_N,
    FIELD_P,
    GENERATOR,
    base58CheckEncode,
    base58Encode,
    generatePrivateKey,
    generateWallet,
    hash160,
    multiplyPoint,
    ripemd160,
    serializePublicKey,
    sha256,
  };
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('generate-wallet');
    const output = document.getElementById('wallet-output');
    const error = document.getElementById('wallet-error');
    button.addEventListener('click', async () => {
      error.textContent = '';
      output.hidden = true;
      button.disabled = true;
      try {
        const wallet = await generateWallet();
        document.getElementById('private-key').textContent = wallet.privateKeyHex;
        document.getElementById('private-key-decimal').textContent = wallet.privateKeyDecimal;
        document.getElementById('public-key').textContent = wallet.publicKeyHex;
        document.getElementById('bitcoin-address').textContent = wallet.address;
        output.hidden = false;
      } catch (exception) {
        error.textContent = exception.message;
      } finally {
        button.disabled = false;
      }
    });
  });
}
