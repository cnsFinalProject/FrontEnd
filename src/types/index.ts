// 도메인 타입 · 주인: 진성민
// 기준: 12.08 프론트 분업 문서 4절. 바꿀 때는 PR 제목에 [types] 를 붙인다.

export type Role = 'lender' | 'borrower';

export type InstallmentStatus = 'paid' | 'due' | 'overdue' | 'upcoming';

export type Installment = {
  /** '1', '2-1', '2-2', '3' (나눈 회차는 하이픈. 다시 나누면 '2-1-1') */
  no: string;
  /** 원 */
  amount: number;
  /** 'YYYY-MM-DD' */
  dueDate: string;
  status: InstallmentStatus;
  /** 갚은 시각, UTC ISO ('2027-01-31T05:07:22Z') */
  paidAt?: string;
  /** 다 갚은 회차만 있음 */
  receiptNo?: string;
};

export type ContractStatus =
  | 'connecting'
  | 'negotiating'
  | 'signing'
  | 'funding'
  | 'repaying'
  | 'overdue'
  | 'done'
  | 'canceled';

export type ChangeRequestStatus =
  | 'pending'
  | 'accepted'
  | 'signing'
  | 'done'
  | 'rejected'
  | 'expired'
  | 'withdrawn';

export type ChangeRequest = {
  id: string;
  kind: 'split' | 'postpone';
  from: Role;
  before: Installment[];
  after: Installment[];
  /** 0/100자 */
  reason?: string;
  /** 보낸 뒤 24시간 */
  expiresAt: string;
  status: ChangeRequestStatus;
};

/** 변경 요청은 약속마다 3번까지 */
export const CHANGE_LIMIT = 3;

export type Contract = {
  id: string;
  /** 'L-20261119-0042-2' (새 차용증이면 끝 번호 증가) */
  docNo: string;
  /** 대체된 이전 차용증 */
  replacedDocNos: string[];
  status: ContractStatus;
  principal: number;
  me: Role;
  /** 계좌는 안 보여 줌, 칩만 */
  peer: { name: string };
  installments: Installment[];
  change: {
    used: number;
    limit: typeof CHANGE_LIMIT;
    pending?: ChangeRequest;
    /**
     * 회차 나누기 한도(F-CTR-27): 한 약속에서 두 사람이 함께 쓴다. 다 쓰면 날짜 미루기만 요청.
     * 숫자는 미정이라 limit 은 null 일 수 있다. API 명세 v0.5 에 없음(src/api/MISSING.md)
     */
    split?: { used: number; limit: number | null };
    /**
     * 요청 거두기 횟수. 거둔 요청 셈은 팀 확인 필요: 피그마 1208 은 「거두어도 변경 요청 1번을 쓴 것으로 센다」,
     * 기능명세 12-09 는 「거두기 3번 별도」. 정해지기 전에는 화면 글자를 피그마대로 둔다
     */
    withdraw?: { used: number; limit: number | null };
  };
};

/** 다음 할 일 (API 명세 v0.5 공통 객체 Error.nextAction) */
export type ApiNextAction =
  | 'RETRY'
  | 'FIX_INPUT'
  | 'LOGIN'
  | 'VERIFY_IDENTITY'
  | 'LINK_ACCOUNT'
  | 'SET_PIN'
  | 'RESET_PIN'
  | 'RESET_PASSWORD'
  | 'FIND_LOGIN_ID'
  | 'RELOAD'
  | 'WAIT'
  | 'NONE';

/**
 * API 오류 형태. 목업과 실제 호출이 같은 모양으로 던진다.
 * code·message·status 는 늘 있고, 나머지는 서버가 준 때만 있다(v0.5 공통 규칙 「실패 응답」).
 */
export type ApiError = {
  code: string;
  message: string;
  /** HTTP 상태. 네트워크 오류·타임아웃은 0 */
  status: number;
  nextAction?: ApiNextAction;
  /** 입력 오류일 때 항목별 이유 */
  fieldErrors?: { field: string; reason: string }[];
  /** 오류별 추가 값 (예: remainingAttempts, nextAvailableAt) */
  details?: Record<string, unknown>;
  /** 요청 번호. 사용자에게 안내하고 로그를 찾을 때 쓴다 */
  traceId?: string;
};
