// 7m 의 새 차용증 서명: s4b 「인증하고 서명하기」 → s4c 본인 확인 → 포트원 인증 → 서명 저장(API-CTR-22). 주인 탁유진(18번)
// 처음 차용증의 useSignSubmit(sign/shared/hooks, 진성민)과 같은 규칙이다. 그 훅은 손서명, 필수 확인, SIGNING 상태가 있어야 해서 따로 둔다. 다른 점:
// - 손서명과 필수 확인이 없다(F297). 서버에는 판 번호, 지문, 인증 ID 세 칸만 간다(src/api/sign.ts signRequestBody 가 2판부터 나머지를 뺀다).
// - 약속은 서명 뒤에도 REPAYING 이라, 저장됐는지는 요청 상태와 내 서명으로 본다(domain changeSignFailure). 막힘 a6, a7 이 있다.
// 결과를 모르면 다시 보내지 않고 약속을 먼저 읽는다. 「다시 시도」는 같은 인증 ID 로 보내고, 새 인증은 지문이 바뀌었거나 본인이 아닐 때만 한다.
// 서명할 수 없게 되거나 화면이 사라지면 이 화면이 연 인증 창을 닫고 결과를 버린다. 요청이 끝난 것이면 구역은 그대로 둔다(알림창이 위에 뜬다). 인증 ID 와 지문은 화면이 열려 있는 동안 메모리에만 둔다.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { isApiError } from '@/api/client';
import { contractKeys } from '@/api/contract';
import { signKeys, useSubmitSignature } from '@/api/sign';
import { changeSignFailure, type ReceivedDialog } from '@/domain/bundleReceived';
import { toastConnectError } from '@/features/connect/shared/connectErrors';
import { holdIdentityWindow } from '@/features/sign/shared/hooks/identityWindowHold';
import { SIGN_RECHECK_MS } from '@/features/sign/shared/hooks/signSubmit';
import { startIdentityVerification } from '@/lib/identity';
import { sealOnce } from '@/lib/sealOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { SignRequest } from '@/types';
import { toast } from '@/ui/toast';

import { freshView } from './freshView';
import type { ReceivedData } from './useReceivedData';

/** read s4, s4b / verify s4c */
export type ChangeSignStep = 'read' | 'verify';
/** identity 「본인 확인이 안 됐어요」, retry 「지금 서명을 마치지 못했어요」 */
export type ChangeSignDialog = 'identity' | 'retry' | null;

/** 읽은 원문. 이 지문에 서명한다 */
export type ReadPaper = { version: number; docHash: string };

export function useChangeSign(data: ReceivedData, open: (dialog: ReceivedDialog | null) => void) {
  const { contractId, paperVersion, view } = data;
  const { changeId } = data.change;
  const client = useQueryClient();
  const single = useSingleFlight();
  const [step, setStep] = useState<ChangeSignStep>('read');
  const [dialog, setDialog] = useState<ChangeSignDialog>(null);
  const [identityOpen, setIdentityOpen] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  /** 읽기부터 다시 한 횟수. 화면이 끝까지 읽음을 비운다 */
  const [restarts, setRestarts] = useState(0);
  /** 서버가 HASH_MISMATCH 로 물리친 원문의 지문. 화면이 원문을 다시 받는다 */
  const [rejectedHash, setRejectedHash] = useState<string | null>(null);
  const draft = useRef<ReadPaper | null>(null);
  /** 마지막으로 보낸 요청(「다시 시도」에 같은 값으로) */
  const lastSent = useRef<SignRequest | null>(null);
  /** 지금 도는 것. request 는 보낸 때부터 결과를 정할 때까지(2초 뒤 다시 읽기 포함) */
  const running = useRef<'identity' | 'request' | null>(null);
  /** 보낸 요청의 결과를 기다리는 사이 원문이 바뀜 */
  const outdated = useRef(false);
  const alive = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 이 화면이 연 인증 창을 닫는 함수 */
  const releaseWindow = useRef<(() => void) | null>(null);

  const closeIdentityWindow = () => {
    const release = releaseWindow.current;
    releaseWindow.current = null;
    release?.();
  };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
      const release = releaseWindow.current;
      releaseWindow.current = null;
      release?.();
    };
  }, []);

  /** 서명할 수 있는 화면. 약속을 못 읽는 동안은 마지막 화면 그대로 본다 */
  const active = view === 'sign';
  if (!active && !data.closed && step === 'verify') setStep('read');
  if (!active && dialog !== null) setDialog(null);
  useEffect(() => {
    if (active) return;
    draft.current = null;
    // 보낸 요청은 되돌릴 수 없어 결과를 기다린다
    if (running.current === 'identity') closeIdentityWindow();
  }, [active]);

  /** 옛 원문의 지문과 보낸 값을 버리고 읽기부터 다시 */
  const restart = (announce: boolean) => {
    outdated.current = false;
    draft.current = null;
    lastSent.current = null;
    setDialog(null);
    setStep('read');
    setRestarts((count) => count + 1);
    if (announce) toast('원문이 바뀌었어요', { sub: '원문을 다시 받았어요. 끝까지 읽고 다시 서명해 주세요' });
  };

  // 결과를 읽지 못해 미뤄 둔 것: 다시 읽은 약속이 아직 서명 전이면 그때 읽기부터 다시. 할 일이 있는지만 보므로 그릴 때마다 돌려도 된다
  useEffect(() => {
    if (outdated.current && running.current === null && active && !data.unread) restart(true);
  });

  const readUnread = () => client.getQueryData<number | null>(signKeys.unread(contractId)) != null;

  const decide = (error: unknown, rechecks: number) => {
    if (!alive.current) return;
    const detailKey = contractKeys.detail(contractId);
    const next = changeSignFailure(error, freshView(client, contractId, changeId, paperVersion), { unread: readUnread(), rechecks });
    if (next === 'recheck') {
      setRechecking(true);
      timer.current = setTimeout(() => {
        void client.refetchQueries({ queryKey: detailKey, exact: true }).finally(() => {
          if (!alive.current) return;
          setRechecking(false);
          // 다시 읽기가 실패했으면 옛 약속으로 고르지 않고 「불러오지 못했어요」에 맡긴다
          const state = client.getQueryState(detailKey);
          if (state && state.errorUpdatedAt > state.dataUpdatedAt) client.setQueryData<number | null>(signKeys.unread(contractId), state.dataUpdatedAt);
          decide(error, rechecks + 1);
        });
      }, SIGN_RECHECK_MS);
      return;
    }
    running.current = null;
    const sent = lastSent.current;
    if (next === 'balance') return open('balanceSign');
    if (next === 'moved') {
      lastSent.current = null;
      return;
    }
    // 못 읽었으면 다시 읽힌 뒤에 「다시 시도」를 보인다. 그사이 서명된 것이 보이면 뜨지 않는다
    if (next === 'unread') return setDialog('retry');
    // 저장되지 않았고 그사이 원문이 바뀌었으면 어떤 실패든 읽기부터 다시
    if (outdated.current || next === 'document') {
      restart(true);
      if (next === 'document') setRejectedHash(sent?.docHash ?? null);
      return;
    }
    if (next === 'retry') return setDialog('retry');
    lastSent.current = null;
    if (next === 'identity') return setDialog('identity');
    if (next === 'repaying') return open('repayingSign');
    toastConnectError(error);
  };

  const submitting = useSubmitSignature(contractId, (error) => decide(error, 0));

  const send = (request: SignRequest, done: () => void) => {
    lastSent.current = request;
    running.current = 'request';
    // 요청 기록(variables)에 인증 ID 가 남지 않게 감싼다. 다시 시도 때는 새로 감싼다
    submitting.mutate(sealOnce({ ...request }), {
      onSuccess: () => {
        running.current = null;
        lastSent.current = null;
        open('signed');
      },
      onSettled: done,
    });
  };

  const busy = submitting.isPending || identityOpen || rechecking;
  const blocked = busy || !active || data.unread || data.sending;

  return {
    step,
    dialog,
    busy,
    restarts,
    rejectedHash,
    /** s4b 「인증하고 서명하기」 */
    toVerify: (paper: ReadPaper) => {
      // 1판은 처음 차용증이라 손서명이 있어야 한다. 여기서 서명하지 않는다
      if (blocked || paper.version < 2) return;
      draft.current = paper;
      setStep('verify');
    },
    /** 서버 원문의 지문이 바뀜. announce = 토스트를 띄울지 */
    originalChanged: (announce: boolean) => {
      if (running.current === 'request') {
        outdated.current = true;
        draft.current = null;
        return;
      }
      restart(announce);
      // 창이 닫히며 온 결과는 아래 verify 가 버린다(draft 가 비워짐)
      if (running.current === 'identity') closeIdentityWindow();
    },
    /** s4c 「원문으로 돌아가기」 */
    backToRead: () => {
      if (busy) return;
      draft.current = null;
      setStep('read');
    },
    /** s4c 「본인 확인하기」: 새 포트원 인증 → 서명 저장 */
    verify: () => {
      const ready = draft.current;
      if (blocked) return;
      // 잠깐 서명할 수 없던 사이 읽은 원문을 버렸으면 원문부터
      if (!ready) return setStep('read');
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
            // 인증하는 사이 원문이 바뀌었거나 요청이 끝남, 또는 모바일 웹에서 인증 앱으로 떠남. 서명을 보내지 않는다
            if (draft.current !== ready || outcome.kind === 'away') return done();
            send(
              { ...ready, identityVerificationId: outcome.identityVerificationId, signImage: new Uint8Array(0), consents: { readAll: true, eSignAgree: true } },
              done,
            );
          })
          .catch((error: unknown) => {
            if (alive.current) setIdentityOpen(false);
            running.current = null;
            done();
            if (!alive.current || draft.current !== ready) return;
            if (isApiError(error) && error.code === 'IDENTITY_FAILED') setDialog('identity');
            else toastConnectError(error);
          });
      });
    },
    /** 「다시 시도」: 같은 지문, 같은 인증 ID 로 */
    retry: () => {
      const request = lastSent.current;
      if (blocked || !request) return;
      single((done) => send(request, done));
    },
    /** 알림창 「닫기」. 다시 시도할 값은 버린다(다시 하려면 본인 확인부터) */
    closeDialog: () => {
      lastSent.current = null;
      setDialog(null);
    },
  };
}
