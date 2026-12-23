// 서명 주소(/contract/[id]/sign)의 상세 → 화면, 다시 읽기 간격, 다른 주소로 넘기기(순수 함수), 주인 진성민
// 계약 상세(API-CTR-02)의 status, myAction, endReason 으로만 고른다. 협상 단계 구분은 negotiateStage 를 그대로 쓴다(두 주소가 서로 되돌리지 않게).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail } from '../../../../types/index.ts';
import { negotiateStage } from '../../../negotiate/shared/hooks/negotiateStage.ts';

export type SignStage =
  /** 안전 확인 전 → F4a(빌려주는 사람), F4h(빌리는 사람) */
  | 'safety'
  /** 안전 확인 통과, 내 서명 전 → F4c, F4h */
  | 'sign'
  /** 내 서명 뒤 상대 서명 기다림 → F4c s3, F4e, F4h s6 */
  | 'waitPeer'
  /** 내가 안전 확인에서 멈춤 → F4b, F4m */
  | 'stopped'
  /** 그 밖의 이유로 협상이 끝남 → 협상 종료 /contract/[id]/negotiate */
  | 'ended'
  /** 합의가 풀려 다시 협상 중이거나 아직 연결 단계 → /contract/[id]/negotiate (연결 단계면 그 주소가 다시 넘긴다) */
  | 'negotiating'
  /** 두 사람 서명 뒤 → 약속 상세 /contract/[id] */
  | 'after';

/** 상대가 언제든 끝낼 수 있는 동안의 화면 */
export type LiveSignStage = Extract<SignStage, 'safety' | 'sign' | 'waitPeer'>;

export function isLiveSignStage(stage: SignStage): stage is LiveSignStage {
  return stage === 'safety' || stage === 'sign' || stage === 'waitPeer';
}

type StageInput = Parameters<typeof negotiateStage>[0] & Pick<ContractDetail, 'mySafetyCheck'>;

export function signStage(detail: StageInput): SignStage {
  const stage = negotiateStage(detail);
  switch (stage.kind) {
    case 'signing':
      if (detail.myAction === 'WAIT_PEER_SIGN') return 'waitPeer';
      return detail.myAction === 'SIGN' && detail.mySafetyCheck === 'PASS' ? 'sign' : 'safety';
    case 'ended':
      return stage.mySafetyStop ? 'stopped' : 'ended';
    case 'elsewhere':
      return 'after';
    default:
      return 'negotiating';
  }
}

/** 서명 단계 다시 읽기 5초. 두 사람이 각자 진행해서 내 차례에도 상대가 그만두거나 합의를 풀 수 있다(실시간 RT-07 전, src/api/MISSING.md) */
export const SIGNING_REFETCH_MS = 5_000;

export function signRefetchInterval(detail: Pick<ContractDetail, 'status'> | undefined): number | false {
  return detail?.status === 'SIGNING' ? SIGNING_REFETCH_MS : false;
}

/**
 * 두 사람 서명이 끝났을 때(CONCLUDED) 이 주소에 체결 화면이 있는지. 대면 계약(QR) 빌려주는 사람의 F4c s4 뿐이다.
 * 비대면 계약(초대) 빌려주는 사람의 F4e(4.4.4)는 아직 자리 표시라, 보는 도중 체결돼도 전처럼 약속 상세로 넘긴다(PR #79 코드래빗). F4e s2 를 만들면 여기에 더한다.
 * 빌리는 사람은 체결 화면이 따로 없고(피그마 F4h s6 → F4i s1) 돈 기다림으로 넘어간다(concludedToFund)
 */
export function concludedHere(detail: Pick<ContractDetail, 'status' | 'method' | 'myRole'> | undefined): boolean {
  return detail?.status === 'CONCLUDED' && detail.method === 'QR' && detail.myRole === 'LENDER';
}

/** 두 사람 서명이 끝난 빌리는 사람은 대면, 비대면 모두 돈 기다림(F4i s1, /contract/[id]/fund)으로. 이미 돈이 오가는 중이면(DISBURSING 부터) 약속 상세 */
export function concludedToFund(detail: Pick<ContractDetail, 'status' | 'myRole'> | undefined): boolean {
  return detail?.status === 'CONCLUDED' && detail.myRole === 'BORROWER';
}

/**
 * 이 주소에서 그릴 화면이 아니면 넘길 곳. 서명 단계 화면을 보는 도중(watching) 내가 아닌 쪽이 끝냈으면 바로 넘기지 않고 알림창부터 띄운다(null).
 * concluded = 서명 단계 화면을 보는 도중 두 사람 서명이 끝났고 이 주소에 체결 화면이 있음(concludedHere). 그때는 넘기지 않고 체결 화면(F4c s4)을 그린다.
 * toFund = 보는 도중 서명이 끝난 빌리는 사람(concludedToFund). 체결 뒤에 주소를 새로 열면 둘 다 약속 상세로 넘긴다
 */
export function signRedirect(stage: SignStage, input: { watching: boolean; endedByMe: boolean; concluded?: boolean; toFund?: boolean }): 'negotiate' | 'contract' | 'fund' | null {
  if (stage === 'negotiating') return 'negotiate';
  if (stage === 'after') {
    if (!input.watching) return 'contract';
    return input.concluded ? null : input.toFund ? 'fund' : 'contract';
  }
  if (stage === 'ended') return input.watching && !input.endedByMe ? null : 'negotiate';
  return null;
}
