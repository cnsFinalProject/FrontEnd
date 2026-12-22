// SHA-256 지문(소문자 16진수 64자), 주인 진성민
// 서명 전 원문(API-DOC-01 type=ORIGINAL)의 PDF 를 앱이 직접 계산해 서명(API-CTR-22 docHash)에 싣는다(F-CTR-18).
// Expo Go 에 기본으로 든 모듈만 쓰려고 새 패키지(expo-crypto 등) 없이 FIPS 180-4 그대로 계산한다.
// 웹은 브라우저의 crypto.subtle 을 쓰고(빠름), 앱(Hermes 에는 crypto.subtle 이 없음)은 이 계산을 쓴다.
// 큰 PDF 에서 화면이 멈추지 않게 앱은 64KB 마다 한 번 쉬어 간다(sha256HexAsync). 원본을 통째로 복사하지 않는다.
// 비밀을 다루지 않는 지문 계산이라 시간 차이 공격은 걱정하지 않는다. 결과는 sha256.test.ts 가 node:crypto 와 대조한다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

/** 64바이트 블록 하나를 h 에 더한다 */
function compress(h: Uint32Array, w: Uint32Array, block: DataView, offset: number): void {
  for (let i = 0; i < 16; i += 1) w[i] = block.getUint32(offset + i * 4);
  for (let i = 16; i < 64; i += 1) {
    const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
    const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
  }
  let [a, b, c, d, e, f, g, hh] = h;
  for (let i = 0; i < 64; i += 1) {
    const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
    const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
    hh = g;
    g = f;
    f = e;
    e = (d + t1) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (t1 + t2) >>> 0;
  }
  h[0] += a;
  h[1] += b;
  h[2] += c;
  h[3] += d;
  h[4] += e;
  h[5] += f;
  h[6] += g;
  h[7] += hh;
}

/** 쉬어 갈 단위(블록 1024개 = 64KB) */
const BLOCKS_PER_SLICE = 1024;

const INITIAL = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];

/** 계산 중 상태. 온전한 블록은 원본에서 바로 읽는다(원본을 통째로 복사하지 않음) */
type State = { h: Uint32Array; w: Uint32Array; view: DataView; full: number };

function start(bytes: Uint8Array): State {
  return { h: new Uint32Array(INITIAL), w: new Uint32Array(64), view: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), full: Math.floor(bytes.length / 64) };
}

/** 끝: 남은 바이트, 0x80, 0 채움, 길이(비트, 64비트 빅엔디언)만 작은 끝 블록에 담아 마치고 16진수로 */
function finish(state: State, bytes: Uint8Array): string {
  const { h, w, full } = state;
  const length = bytes.length;
  const rest = length - full * 64;
  const tail = new Uint8Array(rest + 9 > 64 ? 128 : 64);
  tail.set(bytes.subarray(full * 64));
  tail[rest] = 0x80;
  const tailView = new DataView(tail.buffer);
  tailView.setUint32(tail.length - 8, Math.floor(length / 0x20000000));
  tailView.setUint32(tail.length - 4, (length * 8) >>> 0);
  for (let offset = 0; offset < tail.length; offset += 64) compress(h, w, tailView, offset);
  return Array.from(h, (word) => word.toString(16).padStart(8, '0')).join('');
}

/** bytes 의 SHA-256 을 소문자 16진수 64자로(한 번에, 쉬지 않음) */
export function sha256Hex(bytes: Uint8Array): string {
  const state = start(bytes);
  for (let i = 0; i < state.full; i += 1) compress(state.h, state.w, state.view, i * 64);
  return finish(state, bytes);
}

const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** 앱용: 64KB 마다 한 번 쉬며 계산한다 */
export async function sha256HexSliced(bytes: Uint8Array, pause: () => Promise<void> = yieldToUi): Promise<string> {
  const state = start(bytes);
  for (let i = 0; i < state.full; i += 1) {
    compress(state.h, state.w, state.view, i * 64);
    if ((i + 1) % BLOCKS_PER_SLICE === 0) await pause();
  }
  return finish(state, bytes);
}

type Subtle = { digest: (algorithm: string, data: Uint8Array) => Promise<ArrayBuffer> };

/**
 * 화면을 멈추지 않는 계산. 웹처럼 crypto.subtle 이 있으면 그것을, 없으면(앱) 64KB 마다 쉬며 직접 계산한다.
 * subtle 은 바이트를 고쳐 쓰지 않으므로 같은 값을 넘긴다
 */
export async function sha256HexAsync(bytes: Uint8Array): Promise<string> {
  const subtle = (globalThis as { crypto?: { subtle?: Subtle } }).crypto?.subtle;
  if (subtle && typeof subtle.digest === 'function') {
    const result = new Uint8Array(await subtle.digest('SHA-256', bytes));
    return Array.from(result, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  return sha256HexSliced(bytes);
}

/** 서버 지문을 비교할 모양으로: 앞뒤 빈칸을 빼고 소문자로. 16진수 64자가 아니면 null(대문자로 와도 받는다) */
export function normalizeSha256(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const lower = value.trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(lower) ? lower : null;
}
