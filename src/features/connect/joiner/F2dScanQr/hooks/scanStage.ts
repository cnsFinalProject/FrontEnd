// F2d 찍는 쪽 상태 → 구역, 알림창, 다시 읽기 간격, 찍기 잠금 (순수 함수), 주인 진성민
// 계약 상세(API-CTR-02)의 status, myAction, endReason, endedByRole 로만 고른다. 화면은 계산하지 않고 서버 값을 따른다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { AccountView, ContractDetail, Me, ScanResult } from '../../../../../types/index.ts';

/** 피그마 F2d 구역. s1(QR 찍기)은 주소에 계약 번호가 없을 때 */
export type ScanSection = 's1' | 's2' | 's3' | 's4';

/** 연결 단계에서 끝난 이유 중 F2d, F2e 가 다루는 것 */
export type ScanEndReason = 'CONNECT_REJECTED' | 'CONNECT_CANCELLED' | 'CONNECT_EXPIRED';

export type ScanStage =
  /** 구역을 그린다 */
  | { kind: 'section'; section: Exclude<ScanSection, 's1'> }
  /** 상대가 끝냄(아니라고 함, 끊음) → 보는 중이면 a3, 처음 읽었으면 F2e s2 */
  | { kind: 'peerEnded'; reason: 'CONNECT_REJECTED' | 'CONNECT_CANCELLED' }
  /** 내가 끝냄(다른 기기, 다시 연 경우) 또는 시간이 지남(보는 도중이어도) → F2e */
  | { kind: 'ended'; reason: ScanEndReason; by: 'ME' | 'PEER' | null }
  /** 연결 단계를 지났거나(조건을 이미 보냄 등) 연결 단계가 아닌 이유로 끝남 → /contract/[id] */
  | { kind: 'elsewhere' }
  /** QR 을 찍은 빌리는 사람 화면이 아님 → qr = 띄운 쪽(F2a), invite = 아직 연결 단계인 초대(F2b), contract = 그 밖(/contract/[id]) */
  | { kind: 'otherFlow'; to: 'qr' | 'invite' | 'contract' };

type StageInput = Pick<ContractDetail, 'status' | 'myAction' | 'endReason' | 'myRole'> &
  Partial<Pick<ContractDetail, 'endedByRole' | 'method'>>;

const CONNECTING = new Set<ContractDetail['status']>(['WAITING_PEER', 'PEER_JOINED', 'PEER_CONFIRMED']);

export function scanStage(detail: StageInput): ScanStage {
  // 이 화면(/connect/scan)은 QR 을 찍은 빌리는 사람 것이다(F-CTR-05). 다른 흐름의 계약 번호로 열리면 맞는 곳으로
  if (detail.method !== undefined && detail.method !== 'QR') return { kind: 'otherFlow', to: CONNECTING.has(detail.status) ? 'invite' : 'contract' };
  if (detail.myRole !== 'BORROWER') return { kind: 'otherFlow', to: CONNECTING.has(detail.status) ? 'qr' : 'contract' };
  switch (detail.status) {
    case 'PEER_JOINED':
      return { kind: 'section', section: 's2' };
    case 'PEER_CONFIRMED':
      return { kind: 'section', section: 's3' };
    case 'NEGOTIATING':
      // 내가 조건을 쓸 차례면 s4, 이미 보냈으면(다른 기기 등) 약속 상세
      return detail.myAction === 'PROPOSE' ? { kind: 'section', section: 's4' } : { kind: 'elsewhere' };
    case 'CANCELLED': {
      if (detail.endReason === 'CONNECT_EXPIRED') return { kind: 'ended', reason: 'CONNECT_EXPIRED', by: null };
      if (detail.endReason === 'CONNECT_REJECTED' || detail.endReason === 'CONNECT_CANCELLED') {
        const byPeer = detail.endedByRole != null && detail.endedByRole !== detail.myRole;
        return byPeer ? { kind: 'peerEnded', reason: detail.endReason } : { kind: 'ended', reason: detail.endReason, by: 'ME' };
      }
      return { kind: 'elsewhere' };
    }
    default:
      // 찍는 쪽에 WAITING_PEER 는 오지 않는다(찍으면 바로 PEER_JOINED). 그 밖은 약속 상세
      return { kind: 'elsewhere' };
  }
}

/** 연결 중 다시 읽기 3초 (실시간 4.1.5 전, team-hub 업무 4 답 「3초 괜찮음, API-CTR-02 요청 제한 없음」) */
export const SCAN_REFETCH_MS = 3_000;

/** 다시 읽기 간격. 아직 없으면(첫 조회 전) 3초, 확인 중(s2, s3) 3초, 연결됐거나(s4) 끝났으면 멈춤(false) */
export function scanRefetchInterval(detail: Pick<ContractDetail, 'status'> | undefined): number | false {
  if (!detail) return SCAN_REFETCH_MS;
  return detail.status === 'PEER_JOINED' || detail.status === 'PEER_CONFIRMED' ? SCAN_REFETCH_MS : false;
}

/** 도착 띠. scanned = 구역 1 「도윤님 QR을 찍었어요」(내가 찍음), peerConfirmed = 구역 3 「도윤님이 「맞아요」를 눌렀어요」 */
export type ScanArrival = 'scanned' | 'peerConfirmed';

const RANK: Record<ScanSection, number> = { s1: 1, s2: 2, s3: 3, s4: 4 };

/**
 * 보이는 구역에서 서버 구역으로 넘어갈 때 띠가 필요한지(shared/arrival.ts followArrival 에 넘김).
 * s1 → s2, s3(찍은 직후, 피그마 구역 1 띠), s3 → s4(도윤님 맞아요, 구역 3 띠). 내가 누른 맞아요(s2 → s3)와 뒤로 가는 경우는 바로
 */
export function scanArrivalBetween(shown: ScanSection, next: ScanSection): ScanArrival | null {
  if (RANK[next] <= RANK[shown]) return null;
  if (shown === 's1') return 'scanned';
  if (shown === 's3' && next === 's4') return 'peerConfirmed';
  return null;
}

// ─── 찍기 잠금 ───────────────────────────────────────────

/** 실패한 값과 같은 값을 다시 읽었을 때 무시하는 시간. 카메라는 1초에 여러 번 같은 QR 을 읽는다 */
export const SAME_VALUE_IGNORE_MS = 2_000;

/** 마지막으로 보낸 값과 그 시각 */
export type LastScan = { value: string; at: number } | null;

/**
 * 카메라가 읽은 값을 서버에 보낼지. 빈 값은 버리고, 이미 쓸 수 없다고 답을 받은 값(dead, a1 을 띄운 값)은 이 화면에서 다시 보내지 않고,
 * 방금(2초 안) 보낸 값과 같으면 무시한다(네트워크 오류 뒤 같은 QR 이 계속 비칠 때 쉬지 않고 보내지 않게). 화면은 응답을 받은 때 시각을 다시 적는다.
 * 형식 검사는 하지 않는다(서버가 만든 무작위 값이라 형식이 정해지지 않음, src/api/MISSING.md 「QR 값 모양」).
 * 보내는 중에는 화면이 카메라 읽기를 끄고 useSingleFlight 로 잠근다(이 함수는 그 뒤 거르기)
 */
export function scanDecision(
  raw: string | null | undefined,
  last: LastScan,
  now: number,
  dead: ReadonlySet<string> = new Set(),
): { send: true; value: string } | { send: false } {
  const value = (raw ?? '').trim();
  if (!value || dead.has(value)) return { send: false };
  if (last && last.value === value && now - last.at < SAME_VALUE_IGNORE_MS) return { send: false };
  return { send: true, value };
}

// ─── 찍은 뒤 첫 상세 읽기 전 붙잡기 ──────────────────────

/** 연결 유효 시간 3분(API-CTR-05 「연결은 처음 연 때부터 3분 뒤 만료」) */
export const CONNECT_TTL_MS = 3 * 60_000;

/**
 * 찍기가 성공한 뒤 첫 상세(API-CTR-02)를 아직 못 읽은 동안(읽는 중, 첫 읽기 실패) 화면을 붙잡을지.
 * 이때 떠나면 서버에는 내가 붙은 연결(PEER_JOINED)이 남는데 앱은 계약 번호를 잃는다. 그래서 앱 뒤로는 떠나지 않는다(화면이 다시 불러오기).
 * 연결은 QR 을 처음 연 때부터 3분 뒤 끝나고 연 때는 찍은 때보다 앞이므로, 찍기 응답을 받은 때부터 3분이 지나면 연결은 이미 끝났다.
 * 경과는 응답을 받은 폰 시각(scannedAt)과 지금 폰 시각으로 잰다(서버 시각 joinedAt 과 폰 시각을 바로 비교하면 폰 시계가 빠를 때 바로 풀림).
 * 그 뒤에는 잃을 연결이 없어 붙잡지 않는다(갇히지 않게). 이 기기에서 찍지 않았으면(scannedAt 없음, 주소로 연 경우) 같은 주소로 다시 올 수 있어 붙잡지 않는다.
 * 없는 약속, 당사자 아님(404, 403)도 붙잡지 않는다
 */
export function holdsBeforeFirstRead(input: {
  contractId: number | undefined;
  hasDetail: boolean;
  notFound: boolean;
  /** 이 기기가 찍기 응답을 받은 폰 시각(ms). 찍지 않았으면 없음 */
  scannedAt: number | null | undefined;
  now: number;
}): boolean {
  if (input.contractId === undefined || input.hasDetail || input.notFound || input.scannedAt == null) return false;
  return input.now < input.scannedAt + CONNECT_TTL_MS;
}

// ─── 카메라 권한 판 ──────────────────────

/** 카메라 권한 값 중 판을 고르는 데 쓰는 칸(expo-camera PermissionResponse) */
export type CameraPermissionLike = { granted: boolean; status: string; canAskAgain: boolean };

/**
 * F2d s1 카메라 칸에 무엇을 그릴지. camera = 카메라 칸(권한을 읽는 중, 허용됨, 아직 묻지 않음), ask = 「카메라 허용하기」, settings = 「설정 열기」.
 * answered = 이 화면에서 한 번 묻고 답(허용 아님 포함)을 받았는지. 웹에서 권한 창을 닫으면 상태가 다시 undetermined 로 오고,
 * Firefox 는 권한 조회가 없어 늘 undetermined 라서, 이미 물어본 뒤의 undetermined 도 빈 칸 대신 「카메라 허용하기」를 보인다.
 * 웹은 설정 화면을 열 수 없어 늘 다시 묻는다(브라우저가 막았으면 주소창의 권한 표시로 바꿈)
 */
export function cameraPermissionView(
  permission: CameraPermissionLike | null | undefined,
  answered: boolean,
  isWeb: boolean,
): 'camera' | 'ask' | 'settings' {
  if (!permission || permission.granted) return 'camera';
  if (permission.status === 'undetermined' && !answered) return 'camera';
  return permission.canAskAgain || isWeb ? 'ask' : 'settings';
}

/**
 * s2 「내 주계좌」. 내 정보(API-USR-19)의 지금 주계좌를 먼저 쓰고, 아직 못 읽었거나 읽기에 실패했을 때만 찍기 응답(API-CTR-06)을 쓴다.
 * 찍기 응답은 찍은 순간의 값이라, 그 뒤 F10b 에서 주계좌를 바꾸면 옛 계좌다
 */
export function scanAccount(
  me: Pick<Me, 'primaryAccount'> | undefined,
  scanned: Pick<ScanResult, 'myPrimaryAccount'> | null | undefined,
): AccountView | null {
  return me ? me.primaryAccount : (scanned?.myPrimaryAccount ?? null);
}
