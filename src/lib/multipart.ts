// multipart/form-data 본문 바이트 만들기와 base64 풀기(순수 함수), 주인 진성민
// 서명(API-CTR-22)은 손서명 그림(PNG)과 글 칸을 multipart 로 보낸다(API 명세 「개요·공통 규칙」 형식 「서명 그림은 multipart」).
// RN 의 FormData 파일 칸은 { uri } 만 받고, 서명 그림은 메모리의 base64(react-native-svg toDataURL)라 기기마다 data: 주소를 받는지가 다르다.
// 그래서 본문 바이트를 직접 만들고 expo/fetch(앱에서 Uint8Array 본문을 그대로 보냄, expo 패키지 안)로 보낸다. 웹은 브라우저 fetch 와 같다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

export type MultipartPart =
  | { name: string; value: string }
  | { name: string; fileName: string; contentType: string; data: Uint8Array };

const encoder = new TextEncoder();

/** 칸 이름과 파일 이름에 넣을 수 없는 글(따옴표, 줄바꿈)을 막는다. 우리가 정한 이름만 쓰므로 어기면 코드 실수다 */
function safeName(name: string): string {
  if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new Error('MULTIPART_BAD_NAME');
  return name;
}

/** 경계 글: 본문 안에 나오지 않을 만큼 긴 임의 글. random 은 시험에서 넘긴다 */
export function makeBoundary(random: () => number = Math.random): string {
  let tail = '';
  for (let i = 0; i < 24; i += 1) tail += Math.floor(random() * 36).toString(36);
  return `----baroborrow${tail}`;
}

/** 칸들을 multipart 본문 바이트로. contentType 은 Content-Type 머리에 그대로 쓴다 */
export function buildMultipart(parts: readonly MultipartPart[], boundary: string = makeBoundary()): { data: Uint8Array; contentType: string } {
  const chunks: Uint8Array[] = [];
  for (const part of parts) {
    let head = `--${boundary}\r\nContent-Disposition: form-data; name="${safeName(part.name)}"`;
    if ('data' in part) head += `; filename="${safeName(part.fileName)}"\r\nContent-Type: ${part.contentType}`;
    chunks.push(encoder.encode(`${head}\r\n\r\n`));
    chunks.push('data' in part ? part.data : encoder.encode(part.value));
    chunks.push(encoder.encode('\r\n'));
  }
  chunks.push(encoder.encode(`--${boundary}--\r\n`));
  const data = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    data.set(chunk, at);
    at += chunk.length;
  }
  return { data, contentType: `multipart/form-data; boundary=${boundary}` };
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Map([...ALPHABET].map((char, index) => [char, index]));

/** base64 글을 바이트로. 앞의 data:…;base64, 와 빈칸은 뺀다. 모양이 틀리면 null(그림을 못 만든 것으로 본다) */
export function base64ToBytes(text: string): Uint8Array | null {
  const clean = text.replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  if (clean.length === 0 || clean.length % 4 !== 0) return null;
  const pad = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const body = clean.slice(0, clean.length - pad);
  const out = new Uint8Array((clean.length / 4) * 3 - pad);
  let bits = 0;
  let value = 0;
  let at = 0;
  for (const char of body) {
    const index = LOOKUP.get(char);
    if (index === undefined) return null;
    value = (value << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[at] = (value >> bits) & 0xff;
      at += 1;
    }
  }
  return at === out.length ? out : null;
}

/** PNG 파일 머리(89 50 4E 47 0D 0A 1A 0A)인지. 서명 그림이 PNG 가 아니면 보내지 않는다 */
export function isPng(bytes: Uint8Array): boolean {
  const head = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  return bytes.length > head.length && head.every((byte, index) => bytes[index] === byte);
}
