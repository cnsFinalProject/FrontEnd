// 실시간 연결(STOMP 웹소켓) 하나를 잇고, 끊기면 다시 잇는 곳, 주인 탁유진 (4.1.5)
// 여기서는 연결만 한다. 언제 잇고 끊을지는 src/features/auth/parts/RealtimeWatcher.tsx, 소식을 받아 무엇을 다시 읽을지는 src/api/realtime.ts.
// - 토큰과 기기 번호는 연결 요청 헤더로만 보낸다. 주소, STOMP 글(CONNECT), 로그에는 넣지 않는다(stompjs 의 debug 도 켜지 않는다)
// - 이을 때마다 stompjs Client 를 새로 만들고 그때의 토큰을 새로 읽는다. stompjs 의 다시 연결은 끄고(reconnectDelay 0) 여기 한 곳에서만 다시 잇는다
// - 끊은 연결, 앞 계정 연결에서 늦게 온 것은 버린다(run 번호와 세션 차례 번호)
// - 토큰이 만료돼 거절되면(401) askServer 로 REST 요청 하나를 보낸다. 재발급과 세션 끝은 그 요청이 지나는 길(client.ts)이 맡고, 여기서는 로그아웃시키지 않는다
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭과 React Native 를 쓰지 않는다.

import { Client, Versions } from '@stomp/stompjs';

import { isSafeApiBase } from './secureTransport.ts';
import { currentLogin, getDeviceId, sessionGeneration } from './session.ts';

/** 내 소식이 오는 자리(명세 RT-01~16). 연결 하나에 이것 하나만 듣는다 */
const SIGNALS = '/user/queue/signals';
/** 살아 있는지 주고받는 심장 소리 간격 */
const HEARTBEAT_MS = 10_000;
/** 이만큼 안 이어지면 그만두고 다시 잇는다 */
const CONNECT_WAIT_MS = 10_000;
/** 이만큼 이어져 있었으면 잘 이어진 것으로 보고 실패 수를 비운다. 이어지자마자 끊기는 일이 되풀이돼도 간격이 늘게 */
const STEADY_MS = 10_000;
/** 이만큼 이어서 실패할 때까지는 1~5초, 그 뒤로 간격을 늘린다 */
const QUICK_TRIES = 5;

/** 웹소켓 주소. https 는 wss, http 는 ws. 토큰을 보내면 안 되는 주소면 null */
export function realtimeUrl(base: string, devBuild: boolean): string | null {
  return isSafeApiBase(base, devBuild) ? `${base.replace(/^http/i, 'ws')}/ws` : null;
}

/** failures 번 이어서 실패한 뒤 기다릴 시간. 1~5초에서 시작해 30초까지. 모두가 같은 때 몰리지 않게 섞는다 */
export function retryDelay(failures: number, random: number): number {
  const slower = Math.min(25_000, Math.max(0, failures - QUICK_TRIES) * 5_000);
  return 1_000 + slower + random * 4_000;
}

/** 휴대폰의 웹소켓은 연결 요청 헤더를 셋째 값으로 받는다(React Native. 웹 브라우저에는 없다) */
type NativeWebSocket = new (url: string, protocols: string[], options: { headers: Record<string, string> }) => WebSocket;

function openSocket(url: string, headers: Record<string, string>): WebSocket {
  return new (globalThis.WebSocket as unknown as NativeWebSocket)(url, Versions.default.protocolVersions(), { headers });
}

type Options = {
  url: string;
  /** 이어져서 소식을 듣기 시작함(처음과 다시 모두). 끊긴 동안 놓친 것을 다시 읽을 때 */
  onReady: () => void;
  /** 소식 하나의 본문 글 */
  onMessage: (body: string) => void;
  /** 로그인이 살아 있는지 REST 로 물어본다(토큰이 만료됐으면 이 요청이 재발급을 받는다) */
  askServer: () => Promise<unknown>;
};

export function createRealtime({ url, onReady, onMessage, askServer }: Options) {
  let phase: 'off' | 'waiting' | 'busy' = 'off';
  /** 지금 연결의 번호. 끊거나 새로 이으면 올라, 앞 연결에서 온 것을 가른다 */
  let run = 0;
  let client: Client | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;

  /** 지금 연결을 버린다. force 는 서버 답을 기다리지 않고 바로 닫는다 */
  function drop(): void {
    run += 1;
    clearTimeout(timer);
    const old = client;
    client = null;
    void old?.deactivate({ force: true });
  }

  async function connect(): Promise<void> {
    drop();
    phase = 'busy';
    const mine = run;
    try {
      const [login, deviceId] = await Promise.all([currentLogin(), getDeviceId()]);
      if (mine !== run) return;
      if (!login) return stop();
      const live = () => mine === run && login.generation === sessionGeneration();
      const socket = openSocket(url, { Authorization: `Bearer ${login.tokens.accessToken}`, 'X-Device-Id': deviceId });
      // 안드로이드는 이어지는 중에 닫으면 듣지 않고 나중에 열린다. 그사이 버린 연결이면 열릴 때 닫는다
      socket.addEventListener('open', () => {
        if (!live()) socket.close();
      });
      const stomp = new Client({
        webSocketFactory: () => socket,
        reconnectDelay: 0,
        connectionTimeout: CONNECT_WAIT_MS,
        heartbeatIncoming: HEARTBEAT_MS,
        heartbeatOutgoing: HEARTBEAT_MS,
        discardWebsocketOnCommFailure: true,
        // React Native 웹소켓은 글 끝의 NULL 을 잘라 먹는다(stompjs 문서의 React Native 설정)
        forceBinaryWSFrames: true,
        appendMissingNULLonIncoming: true,
        onConnect: () => {
          if (!live()) return;
          timer = setTimeout(() => (failures = 0), STEADY_MS);
          stomp.subscribe(SIGNALS, (message) => {
            if (live()) onMessage(message.body);
          });
          onReady();
        },
        onStompError: () => {
          if (mine === run) void retry(false);
        },
        onWebSocketClose: (event: { reason?: string } | undefined) => {
          // 휴대폰은 거절된 까닭을 글로만 준다(「... 401 ...」)
          if (mine === run) void retry(/\b401\b/.test(event?.reason ?? ''));
        },
      });
      client = stomp;
      stomp.activate();
    } catch {
      // 기기 저장소를 못 읽었거나 웹소켓을 못 만들었다
      if (mine === run) void retry(false);
    }
  }

  async function retry(refused: boolean): Promise<void> {
    drop();
    phase = 'waiting';
    failures += 1;
    const mine = run;
    // 까닭 글이 기기마다 달라 401 을 못 알아볼 수 있어, 다섯 번에 한 번은 그냥 물어본다
    if (refused || failures % QUICK_TRIES === 0) await askServer().catch(() => undefined);
    if (mine === run) timer = setTimeout(() => void connect(), retryDelay(failures, Math.random()));
  }

  /** 잇는다. 이미 이어졌거나 잇는 중이면 그대로, 다시 이으려고 기다리던 중이면 바로 */
  function start(): void {
    if (phase === 'busy') return;
    failures = 0;
    void connect();
  }

  function stop(): void {
    drop();
    phase = 'off';
  }

  return { start, stop };
}
