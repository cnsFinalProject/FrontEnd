// 바이트를 base64 글로(앱 안 PDF 보기 src/ui/PdfView.tsx), 주인 진성민
// 앱 JS 엔진의 btoa 는 글만 받고 큰 파일에서 글을 한 글자씩 만들어야 해서 바이트에서 바로 바꾼다.

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const left = bytes.length - i;
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    parts.push(CHARS[n >> 18] + CHARS[(n >> 12) & 63] + (left > 1 ? CHARS[(n >> 6) & 63] : '=') + (left > 2 ? CHARS[n & 63] : '='));
  }
  return parts.join('');
}
