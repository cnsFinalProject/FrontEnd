// 휴대폰 웹소켓과 STOMP 서버 흉내(시험 전용, 앱이 불러오지 않음), 주인 탁유진 (4.1.5)
// globalThis.WebSocket 에 끼우면 만든 연결이 sockets 에 쌓인다. 시험이 서버가 되어 열고(open), 소식을 보내고(signal), 끊는다(lose).

type Handler = ((event: unknown) => void) | null;

export class FakeSocket extends EventTarget {
  readyState = 0;
  binaryType = '';
  onopen: Handler = null;
  onmessage: Handler = null;
  onerror: Handler = null;
  onclose: Handler = null;
  /** 앱이 보낸 STOMP 글 */
  readonly sent: string[] = [];
  readonly url: string;
  readonly protocols: string[];
  readonly headers: Record<string, string>;
  constructor(url: string, protocols: string[], options: { headers: Record<string, string> }) {
    super();
    this.url = url;
    this.protocols = protocols;
    this.headers = options.headers;
    sockets.push(this);
  }
  send(data: string | Uint8Array): void {
    this.sent.push(typeof data === 'string' ? data : new TextDecoder().decode(data));
  }
  /** 안드로이드처럼 이어지는 중에 닫으면 「닫는 중」(2)만 되고, 그 뒤에도 열릴 수 있다 */
  close(): void {
    if (this.readyState === 0) this.readyState = 2;
    if (this.readyState === 1) this.lose();
  }
  get open(): boolean {
    return this.readyState === 1;
  }

  // ─── 서버가 하는 일 ───

  /** 연결을 받아 주고 STOMP 까지 잇는다 */
  accept(): void {
    this.accepted();
    this.frame('CONNECTED', { version: '1.2', 'heart-beat': '10000,10000' });
  }
  /** 웹소켓만 열린다 */
  accepted(): void {
    this.readyState = 1;
    this.dispatchEvent(new Event('open'));
    this.onopen?.({});
  }
  frame(command: string, headers: Record<string, string>, body = ''): void {
    const lines = Object.entries(headers).map(([name, value]) => `${name}:${value}\n`);
    this.onmessage?.({ data: `${command}\n${lines.join('')}\n${body}\0` });
  }
  signal(body: unknown): void {
    this.frame('MESSAGE', { subscription: 'sub-0', 'message-id': '1', destination: '/user/queue/signals' }, typeof body === 'string' ? body : JSON.stringify(body));
  }
  /** 연결이 끊기거나 거절된다. reason 은 휴대폰이 주는 까닭 글 */
  lose(reason = ''): void {
    this.readyState = 3;
    this.onclose?.({ code: 1006, reason });
  }
}

export const sockets: FakeSocket[] = [];

const original = globalThis.WebSocket;
export function installFakeSocket(): void {
  sockets.length = 0;
  globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket;
}
export function restoreSocket(): void {
  globalThis.WebSocket = original;
}
