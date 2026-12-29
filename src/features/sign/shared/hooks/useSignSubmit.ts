// 서명 저장 흐름: s2 「인증하고 서명하기」 → s5 본인 확인 → 포트원 인증 → API-CTR-22, 실패 안내, 주인 진성민. F4h(4.4.6)도 같은 훅을 쓴다.
// - 서명 그림은 「인증하고 서명하기」를 누를 때 PNG 로 만들어 이 훅의 메모리(ref)에만 둔다. 화면을 나가면 사라진다.
// - 포트원 인증은 이미 있는 startIdentityVerification(src/lib/identity.ts, 탁유진)을 그대로 쓴다. 인증 ID 는 앱이 만든 UUID(계정 찾기와 같음).
//   목업에서 포트원 키가 없으면 앱 안 테스트 인증 창, 있으면 포트원 테스트 창(앱은 PortOneIdentityWindow 웹뷰). 창 자리는 app/_layout.tsx.
// - 실패는 요청 훅(src/api/sign.ts)이 상세를 다시 읽은 뒤 signFailureNext 로 나눈다(근거는 signSubmit.ts 머리).
//   503 이거나, 결과를 몰라 2초 뒤 다시 읽었는데도 내 서명이 없으면 「지금 서명을 마치지 못했어요」 → 「다시 시도」는 같은 값을 다시 보낸다
//   (team-hub 업무 「[앱] F4c, F4h 서명 저장 실패 알림창 추가」. 서버는 저장하지 않은 서명의 인증을 쓰지 않은 것으로 본다, API-CTR-22).
//   이미 저장됐는데 다시 보내도 INVALID_STATE(옛 이름 ALREADY_SIGNED)로 두 번 저장되지 않는다.
// - 요청은 한 번에 하나(useSingleFlight + 화면을 나갔다 와도 남는 useSignSending). 인증 창이 열린 동안과 다시 읽기를 기다리는 동안도 잠근다.
// - 서명하는 사이 서버 원문이 바뀌면(앱으로 돌아올 때 다시 읽어 앎, originalChanged) 읽지 않은 원문에 서명하지 않게 읽기부터 다시 한다.
//   인증 창이 열려 있으면 이 화면이 연 창을 닫고 결과를 버린다(서명을 보내지 않음). 이미 보낸 요청은 되돌릴 수 없으므로 결과를 기다려,
//   저장됐으면 그대로 두고 저장되지 않았으면 「다시 시도」 대신 읽기부터 다시 한다(옛 지문을 다시 보내지 않음).
// - 인증 창이 열린 채 이 화면이 사라지면(같은 주소에서 「약속을 찾을 수 없어요」로 바뀜 등) 이 화면이 연 창만 닫는다(identityWindowHold.ts).

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { isApiError } from '@/api/client';
import { contractKeys } from '@/api/contract';
import { signKeys, useSubmitSignature } from '@/api/sign';
import { startIdentityVerification } from '@/lib/identity';
import { base64ToBytes, isPng } from '@/lib/multipart';
import { sealOnce } from '@/lib/sealOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { Contract, SignConsents, SignRequest } from '@/types';
import { toast } from '@/ui/toast';

import { toastConnectError } from '../../../connect/shared/connectErrors';
import { holdIdentityWindow } from './identityWindowHold';
import { SIGN_RECHECK_MS, signFailureNext } from './signSubmit';

export type SignStep = 'read' | 'verify';
export type SignDialog = 'identity' | 'retry' | null;

type Options = {
  contractId: number;
  /** 바깥 잠금(상대가 끝냄, 상세를 못 읽음) */
  locked: boolean;
  /** 원문이 바뀜: 읽기부터 다시(체크, 끝까지 내림, 서명을 비움) */
  onRestart: () => void;
  /** HASH_MISMATCH: 앱이 가진 원문이 옛것이라 다시 받기. sentHash = 물리친 요청에 실은 지문(기다리는 사이 화면의 원문은 이미 바뀌었을 수 있음) */
  onHashRejected: (sentHash: string | null) => void;
  /** CONSENT_REQUIRED: 필수 확인을 다시 체크하게 */
  onConsentsLost: () => void;
};

/** 서명 그림과 지문, 확인. 인증 ID 는 인증할 때 붙인다 */
export type SignDraft = { pngBase64: string; docHash: string; version: number; consents: SignConsents };

export function useSignSubmit({ contractId, locked, onRestart, onHashRejected, onConsentsLost }: Options) {
  const queryClient = useQueryClient();
  const single = useSingleFlight();
  const [step, setStep] = useState<SignStep>('read');
  const [dialog, setDialog] = useState<SignDialog>(null);
  const [identityOpen, setIdentityOpen] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  /** s5 로 넘길 때 만든 그림과 지문(인증 ID 없음) */
  const draft = useRef<{ signImage: Uint8Array; docHash: string; version: number; consents: SignConsents } | null>(null);
  /** 마지막으로 보낸 요청(503, 결과 모름 뒤 「다시 시도」에 같은 값으로) */
  const lastSent = useRef<SignRequest | null>(null);
  /** 지금 도는 것. request 는 보낸 때부터 결과를 정할 때까지(2초 뒤 다시 읽기 포함) */
  const running = useRef<'identity' | 'request' | null>(null);
  /** 보낸 요청의 결과를 기다리는 사이 원문이 바뀜 */
  const outdated = useRef(false);
  const alive = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 이 화면이 연 인증 창을 닫는 함수. 창이 끝나면 비운다 */
  const releaseWindow = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
      const release = releaseWindow.current;
      releaseWindow.current = null;
      release?.();
    },
    [],
  );

  const closeIdentityWindow = () => {
    const release = releaseWindow.current;
    releaseWindow.current = null;
    release?.();
  };

  /** 옛 원문으로 만든 그림, 지문, 보낸 값을 버리고 읽기부터 다시 */
  const restart = (announce = true) => {
    outdated.current = false;
    draft.current = null;
    lastSent.current = null;
    setDialog(null);
    setStep('read');
    if (announce) toast('원문이 바뀌었어요', { sub: '원문을 다시 받았어요. 끝까지 읽고 다시 서명해 주세요' });
    onRestart();
  };
  // 결과를 읽지 못해(「불러오지 못했어요」) 미뤄 둔 것: 다시 읽은 상세가 아직 서명 전이면 그때 읽기부터 다시. 할 일이 있는지만 보므로 그릴 때마다 돌려도 된다
  useEffect(() => {
    if (outdated.current && running.current === null && !locked) restart();
  });

  const decide = (error: unknown, rechecks: number) => {
    if (!alive.current) return;
    const detailKey = contractKeys.detail(contractId);
    const fresh = queryClient.getQueryData<Contract>(detailKey);
    const unread = queryClient.getQueryData<number | null>(signKeys.unread(contractId)) != null;
    const next = signFailureNext(error, fresh, { unread, rechecks });
    if (next === 'recheck') {
      setRechecking(true);
      timer.current = setTimeout(() => {
        void queryClient
          .refetchQueries({ queryKey: detailKey, exact: true })
          .finally(() => {
            if (!alive.current) return;
            setRechecking(false);
            // 다시 읽기가 실패했으면 옛 상세로 고르지 않고 「불러오지 못했어요」(UnreadNotice)에 맡긴다
            const state = queryClient.getQueryState(detailKey);
            if (state && state.errorUpdatedAt > state.dataUpdatedAt) {
              queryClient.setQueryData<number | null>(signKeys.unread(contractId), state.dataUpdatedAt);
              lastSent.current = null;
              running.current = null;
              return;
            }
            decide(error, rechecks + 1);
          });
      }, SIGN_RECHECK_MS);
      return;
    }
    running.current = null;
    const sentHash = lastSent.current?.docHash ?? null;
    // 저장되지 않았고 그사이 원문이 바뀌었으면 어떤 실패든 읽기부터 다시. moved, unread 는 다시 읽은 상세가 정한다
    if (outdated.current && next !== 'moved' && next !== 'unread') {
      restart();
      if (next === 'document') onHashRejected(sentHash);
      return;
    }
    if (next === 'retry') return setDialog('retry');
    lastSent.current = null;
    if (next === 'identity') return setDialog('identity');
    if (next === 'document') {
      restart();
      return onHashRejected(sentHash);
    }
    if (next === 'consent') {
      setStep('read');
      toast('두 곳을 다시 체크해 주세요');
      return onConsentsLost();
    }
    if (next === 'other') toastConnectError(error);
  };

  const submitting = useSubmitSignature(contractId, (error) => decide(error, 0));

  const send = (request: SignRequest, done: () => void) => {
    lastSent.current = request;
    running.current = 'request';
    // 요청 기록(variables)에 그림과 인증 ID 가 남지 않게 감싼다. 다시 시도 때는 새로 감싼다
    submitting.mutate(sealOnce({ ...request }), {
      onSuccess: () => {
        running.current = null;
      },
      onSettled: done,
    });
  };

  const busy = submitting.isPending || identityOpen || rechecking;
  const blocked = locked || busy;

  return {
    step,
    dialog,
    busy,
    identityOpen,
    /** s2 「인증하고 서명하기」: 그림을 PNG 로 만들어 s5 로. 못 만들면 알림 */
    toVerify: (made: SignDraft) => {
      const bytes = base64ToBytes(made.pngBase64);
      if (!bytes || !isPng(bytes)) {
        toast('서명 그림을 만들지 못했어요', { sub: '다시 쓰기를 누르고 한 번 더 써 주세요' });
        return;
      }
      draft.current = { signImage: bytes, docHash: made.docHash, version: made.version, consents: made.consents };
      setStep('verify');
    },
    /** 서버 원문의 지문이 바뀜. announce = 알림(토스트)을 띄울지 */
    originalChanged: (announce: boolean) => {
      if (running.current === 'request') {
        outdated.current = true;
        draft.current = null;
        return;
      }
      restart(announce);
      // 창이 닫히며 온 결과는 아래 verify 가 그림이 비워진 것을 보고 버린다
      if (running.current === 'identity') closeIdentityWindow();
    },
    /** s5 「원문으로 돌아가기」 */
    backToRead: () => {
      if (busy) return;
      draft.current = null;
      setStep('read');
    },
    /** s5 「본인 확인하기」: 새 포트원 인증 → 서명 저장 */
    verify: () => {
      const ready = draft.current;
      if (blocked || !ready) return;
      setDialog(null);
      single((done) => {
        setIdentityOpen(true);
        running.current = 'identity';
        const opening = startIdentityVerification();
        releaseWindow.current = holdIdentityWindow();
        opening
          .finally(() => {
            releaseWindow.current = null;
          })
          .then((outcome) => {
            if (!alive.current) return done();
            setIdentityOpen(false);
            running.current = null;
            // 인증하는 사이 원문이 바뀌어 처음부터 읽는 중(originalChanged). 이 인증으로 서명하지 않는다
            if (draft.current !== ready) return done();
            // 모바일 웹: 인증 앱으로 떠남. 돌아오면 이 화면이 새로 열려 그림이 없으므로 처음부터(F4cReadAndSign 이 알림)
            if (outcome.kind === 'away') return done();
            send({ ...ready, identityVerificationId: outcome.identityVerificationId }, done);
          })
          .catch((error: unknown) => {
            if (alive.current) setIdentityOpen(false);
            running.current = null;
            done();
            if (!alive.current || draft.current !== ready) return;
            const code = isApiError(error) ? error.code : undefined;
            // 인증 실패나 취소 → a1. 창을 못 열었거나 설정이 없으면 서버 글
            if (code === 'IDENTITY_FAILED') setDialog('identity');
            else toastConnectError(error);
          });
      });
    },
    /** 「지금 서명을 마치지 못했어요」 → 「다시 시도」: 같은 그림, 지문, 확인, 인증 ID 로 */
    retry: () => {
      const request = lastSent.current;
      if (blocked || !request) return;
      setDialog(null);
      single((done) => send(request, done));
    },
    /** 알림창 「닫기」. 다시 시도할 값은 버린다(다시 하려면 본인 확인부터) */
    closeDialog: () => {
      lastSent.current = null;
      setDialog(null);
    },
  };
}
