// 돈이 오가는 요청의 요청번호(Idempotency-Key), 주인 탁유진(10번 F6a 갚기)
// 명세 「멱등 키」: 대여 송금, 갚기는 Idempotency-Key: <UUID> 를 보낸다. 같은 키 같은 내용이면 서버가 첫 결과를 그대로 준다.
// 규칙(docs/frontend.md 「송금, 갚기 연동」 #4): 시도 하나에 번호 하나. 응답을 못 받아 결과를 모르면 새 번호를 만들지 않고 결과 조회부터 하고,
// 꼭 다시 보내야 하면 같은 번호, 같은 내용으로만 보낸다. 확실히 실패한 뒤 사용자가 다시 하면 새 번호(새 PIN)로 시작한다.
// 번호는 화면 메모리에만 둔다(주소, 저장소, 로그에 넣지 않음). 비밀값은 아니지만 쓸데없이 남기지 않는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

type CryptoLike = {
  randomUUID?: () => string;
  getRandomValues?: <T extends Uint8Array>(array: T) => T;
};

/** 16바이트를 UUID v4 모양 글로(버전 4, 변형 10xx) */
function uuidFromBytes(bytes: Uint8Array): string {
  const b = Array.from(bytes);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = b.map((value) => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * 새 요청번호(UUID v4). crypto.randomUUID → crypto.getRandomValues → Math.random 순서로 만든다
 * (옛 Hermes 처럼 crypto 가 없는 곳에서도 같은 모양이 나오게, src/lib/session.ts createDeviceId 와 같은 생각).
 * 시험에서 바꿔 끼울 수 있게 crypto 를 받는다
 */
export function newRequestKey(cryptoApi: CryptoLike | undefined = (globalThis as { crypto?: CryptoLike }).crypto): string {
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof cryptoApi?.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  }
  return uuidFromBytes(bytes);
}

/** UUID 모양인지(8-4-4-4-12 의 16진수) */
export function isRequestKey(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
