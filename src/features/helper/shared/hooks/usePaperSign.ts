// 변경 새 차용증 서명의 공통 핵심: 원문 읽기 → 본인 확인 → 포트원 인증 한 번 → 서명 저장(API-CTR-22). 주인 탁유진(18번, 27번에서 나눔)
// 7m, 7a, 7b(useChangeSign)는 한 장, 묶음 서명(borrower/BatchSign)은 여러 장이다. 여러 장이면 하나가 저장되고 약속을 다시 읽은 뒤에 다음 장을 보낸다(동시에 보내지 않는다).
// 처음 차용증의 useSignSubmit(sign/shared/hooks, 진성민)과 같은 규칙이다. 그 훅은 손서명, 필수 확인, SIGNING 상태가 있어야 해서 따로 둔다. 다른 점:
// - 손서명과 필수 확인이 없다(F297). 서버에는 판 번호, 지문, 인증 ID 세 칸만 간다(src/api/sign.ts signRequestBody 가 2판부터 나머지를 뺀다).
// - 약속은 서명 뒤에도 REPAYING 이라, 저장됐는지는 요청 상태와 내 서명으로 본다(domain changeSignFailure). 막힘 a6, a7 이 있다.
// 보내는 곳은 launch 하나뿐이고, 보내기 직전에 늘 같은 것을 확인한다: 로그인이 그대로인지, 이미 저장된 장이 아닌지, 남은 장이 모두 끝까지 읽은 그 판인지, 내 차례인지.
// 결과를 모르면 다시 보내지 않고 약속을 먼저 읽는다. 읽어도 모르면 다음 장도 보내지 않고 멈춘다. 「다시 시도」도 먼저 읽고, 저장돼 있으면 보내지 않고 남은 장으로 잇는다.
// 수락을 취소했다가 다시 수락한 장은 판 번호가 같아도 새 장이라, 읽은 것과 저장된 것 모두 수락한 때까지 견준다.
// 서버가 ALREADY_SIGNED(옛 이름)라고 하면 그 판은 저장된 것이다(savedPaper). INVALID_STATE 는 이미 서명함인지 알 수 없어 약속을 다시 읽어 정한다. 화면을 떠난 뒤에 온 답이라도 적어 둔다. 새 인증은 지문이 바뀌었거나 본인이 아닐 때만 한다.
// 서명할 수 없게 되거나 화면이 사라지면 이 화면이 연 인증 창을 닫고 결과를 버린다. 요청이 끝난 것이면 구역은 그대로 둔다(알림창이 위에 뜬다). 인증 ID 와 지문은 화면이 열려 있는 동안 메모리에만 둔다.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { isApiError } from '@/api/client';
import { contractKeys } from '@/api/contract';
import { signKeys, useSubmitSignature } from '@/api/sign';
import { changeSignFailure, type ReceivedView } from '@/domain/bundleReceived';
import { isSameAcceptance, type Acceptance } from '@/domain/changeSigned';
import { toastConnectError } from '@/features/connect/shared/connectErrors';
import { holdIdentityWindow } from '@/features/sign/shared/hooks/identityWindowHold';
import { SIGN_RECHECK_MS } from '@/features/sign/shared/hooks/signSubmit';
import { startIdentityVerification } from '@/lib/identity';
import { sealOnce } from '@/lib/sealOnce';
import { sessionGeneration } from '@/lib/session';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { SignRequest } from '@/types';
import { toast } from '@/ui/toast';

import { acceptanceNow, markPaperSaved } from './savedPaper';
import { renewChangePaper } from './useChangePaper';

/** read s4, s4b / verify s4c */
export type PaperSignStep = 'read' | 'verify';
/** identity 「본인 확인이 안 됐어요」, retry 「지금 서명을 마치지 못했어요」 */
export type PaperSignDialog = 'identity' | 'retry' | null;

/** 읽은 원문과 읽을 때의 수락. 이 지문에 서명한다 */
export type ReadPaper = Acceptance & { contractId: number; version: number; docHash: string };
/** 인증 한 건. generation = 본인 확인을 누른 때의 로그인. 바뀌었으면 보내지 않는다. at = 인증을 마친 때(휴대폰 시계) */
type Pass = { identityVerificationId: string; generation: number; at: number };
/** 인증 한 건을 쓸 수 있는 때(명세 10분) */
const IDENTITY_LIFE_MS = 10 * 60_000;
type Sent = ReadPaper & Pass;

type Options = {
  /** 처음 보낼 약속 */
  contractId: number;
  /** 지금 서명해야 하는 장(이미 서명한 장은 뺀 것). 읽은 장과 다르면 보내지 않고 원문부터 */
  needed: readonly { contractId: number; version: number | null }[];
  /** 서명할 수 있는 화면. 약속을 못 읽는 동안은 마지막 화면 그대로 본다 */
  active: boolean;
  /** 요청이 끝남(구역은 그대로 두고 알림창이 위에 뜬다) */
  closed: boolean;
  /** 보낸 뒤 약속을 다시 읽지 못함 */
  unread: boolean;
  sending: boolean;
  /** 저장소의 가장 새 약속으로 고른 화면. 모르면 null */
  fresh: (contractId: number) => ReceivedView | null;
  /** 결과를 모를 때 약속과 함께 다시 읽을 것(묶음) */
  reread?: () => Promise<unknown>;
  /** 보낼 것이 모두 저장됨 */
  onSaved?: () => void;
  /** 남은 장과 읽은 장이 달라 원문 읽기로 돌아옴. 화면이 안 읽은 장을 연다. 없으면 restarts 로 끝까지 읽음을 비운다 */
  onUnread?: () => void;
  /** 남은 돈이 바뀜(balance), 결과를 기다리는 갚기가 있음(repaying) */
  onBlocked: (kind: 'balance' | 'repaying', contractId: number) => void;
};

/** 다시 수락되면 수락한 때(상세, 5초마다 읽음)와 원문 지문이 따로 바뀌어 보인다. 이 안에 또 보인 것은 같은 변화로 보고 토스트를 한 번만 띄운다 */
const SAME_CHANGE_MS = 6_000;

export function usePaperSign(options: Options) {
  const { contractId, active, closed, unread, sending, onBlocked } = options;
  const client = useQueryClient();
  const single = useSingleFlight();
  const [step, setStep] = useState<PaperSignStep>('read');
  const [dialog, setDialog] = useState<PaperSignDialog>(null);
  const [identityOpen, setIdentityOpen] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  /** 읽기부터 다시 한 횟수. 화면이 끝까지 읽음을 비운다 */
  const [restarts, setRestarts] = useState(0);
  /** 서버가 HASH_MISMATCH 로 물리친 원문의 지문. 화면이 원문을 다시 받는다 */
  const [rejectedHash, setRejectedHash] = useState<string | null>(null);
  /** 지금 보내는 약속. 보내는 동안 바뀌면 끝난 것을 듣지 못하므로 다음 장으로 갈 때만 바꾼다 */
  const [target, setTarget] = useState(contractId);
  /** 보내기를 기다림(보낼 약속으로 맞추고, 약속을 다시 읽는 동안) */
  const [following, setFollowing] = useState(false);
  /** 서명할 원문들. 저장된 장은 뺀다 */
  const draft = useRef<readonly ReadPaper[] | null>(null);
  /** 이어서 보낼 장과 그 인증. held = 먼저 읽지 못해, 다시 읽힐 때까지 둔 것 */
  const next = useRef<{ contractId: number; pass: Pass; held?: boolean } | null>(null);
  /** 마지막으로 보낸 요청(「다시 시도」에 같은 값으로) */
  const lastSent = useRef<Sent | null>(null);
  /** 결과를 정하지 못한 실패. waiting = 약속을 못 읽어, 다시 읽힌 뒤에 정한다 */
  const failure = useRef<{ error: unknown; rechecks: number; waiting: boolean } | null>(null);
  /** 저장됐는지 모르는 채 알림창을 닫은 약속. 다시 보내기 전에 먼저 읽는다 */
  const unsure = useRef<number | null>(null);
  /** 지금 도는 것. request 는 보낸 때부터 결과를 정할 때까지(2초 뒤 다시 읽기 포함) */
  const running = useRef<'identity' | 'request' | null>(null);
  /** 보낸 요청의 결과를 기다리는 사이 원문이 바뀜 */
  const outdated = useRef(false);
  /** 지금 보낸 요청의 두 번 누르기 잠금을 푸는 함수. 다음 장으로 가면 앞 요청의 끝을 듣지 못할 수 있어 직접 푼다 */
  const unlock = useRef<(() => void) | null>(null);
  const alive = useRef(true);
  const toldAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 이 화면이 연 인증 창을 닫는 함수 */
  const releaseWindow = useRef<(() => void) | null>(null);
  /** 마지막으로 그린 값. 인증 창이나 다시 읽기를 기다린 뒤에는 누를 때의 값이 아니라 이것으로 본다 */
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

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

  if (!active && !closed && step === 'verify') setStep('read');
  if (!active && dialog !== null) setDialog(null);
  if (!active && following) setFollowing(false);
  useEffect(() => {
    if (active) return;
    draft.current = null;
    next.current = null;
    failure.current = null;
    // 보낸 요청은 되돌릴 수 없어 결과를 기다린다
    if (running.current === 'identity') closeIdentityWindow();
  }, [active]);

  const tellChanged = () => {
    const now = Date.now();
    if (Math.abs(now - toldAt.current) < SAME_CHANGE_MS) return;
    toldAt.current = now;
    toast('원문이 바뀌었어요', { sub: '원문을 다시 받았어요. 끝까지 읽고 다시 서명해 주세요' });
  };

  /** 보낸 값을 버린다. 다시 보내려면 본인 확인부터 */
  const forget = () => {
    lastSent.current = null;
    failure.current = null;
    setDialog(null);
  };

  /** 옛 원문의 지문과 보낸 값을 버리고 읽기부터 다시 */
  const restart = (announce: boolean) => {
    outdated.current = false;
    draft.current = null;
    forget();
    setStep('read');
    setRestarts((count) => count + 1);
    if (announce) tellChanged();
  };

  // 결과를 읽지 못해 미뤄 둔 것: 다시 읽은 약속이 아직 서명 전이면 그때 읽기부터 다시. 할 일이 있는지만 보므로 그릴 때마다 돌려도 된다
  useEffect(() => {
    if (outdated.current && running.current === null && active && !unread) restart(true);
  });

  /** 읽은(보낸) 뒤에 수락이 취소됐다가 다시 수락됨. 판 번호가 같아도 새 장이다 */
  const acceptedAgain = (paper: ReadPaper): boolean => {
    const now = acceptanceNow(client, paper.contractId);
    return now !== null && !isSameAcceptance(now, paper);
  };
  /** 다시 수락된 장이면 원문도 새로 받는다 */
  const renew = (papers: readonly ReadPaper[]) => {
    for (const paper of papers) if (acceptedAgain(paper)) renewChangePaper(client, paper.contractId, paper.version);
  };

  /** 지금 보낼 장: 읽은 장에서 저장된 장을 뺀 것. 남은 장 가운데 안 읽은 장이 있거나 판이나 수락이 다르면 null */
  const unsigned = (): readonly ReadPaper[] | null => {
    const { needed, fresh } = latest.current;
    const isLeft = (one: { contractId: number }) => fresh(one.contractId) !== 'signed';
    const read = draft.current?.filter(isLeft) ?? [];
    const left = needed.filter(isLeft);
    const same = read.length === left.length && left.every((one) => read.some((paper) => paper.contractId === one.contractId && paper.version === one.version));
    return same && !read.some(acceptedAgain) ? read : null;
  };

  /** 남은 장과 읽은 장이 다름: 보내지 않고 원문 읽기로 */
  const toRead = () => {
    const changed = draft.current !== null;
    renew(draft.current ?? []);
    draft.current = null;
    forget();
    setStep('read');
    if (changed) tellChanged();
    if (latest.current.onUnread) latest.current.onUnread();
    else setRestarts((count) => count + 1);
  };

  /** 그 약속으로 맞춘 뒤 아래 「보내기」가 보내게 둔다 */
  const queue = (nextId: number, { identityVerificationId, generation, at }: Pass) => {
    next.current = { contractId: nextId, pass: { identityVerificationId, generation, at } };
    setTarget(nextId);
    setFollowing(true);
  };

  /** 한 장이 저장됨. 남은 장이 있으면 같은 인증으로 이어서 보내게 두고 참 */
  const follow = (sent: Sent): boolean => {
    const rest = draft.current?.filter((paper) => paper.contractId !== sent.contractId) ?? [];
    if (rest.length === 0 || outdated.current) return false;
    draft.current = rest;
    setDialog(null);
    unlock.current?.();
    queue(rest[0].contractId, sent);
    return true;
  };

  /** 저장된 것을 적어 둔다. 로그인이 바뀌었으면 남의 것이라 적지 않는다 */
  const remember = (sent: Sent) => {
    if (sent.generation === sessionGeneration() && latest.current.fresh(sent.contractId) !== 'signed') markPaperSaved(client, sent);
  };

  /** 서버가 저장했다고 답함(성공, 옛 이름 ALREADY_SIGNED). 상세가 늦어도 이 판은 저장된 것으로 본다. INVALID_STATE 는 다시 읽어 내 서명을 본 뒤에만 온다 */
  const settleSaved = (sent: Sent) => {
    running.current = null;
    if (sent.generation !== sessionGeneration()) return forget();
    lastSent.current = null;
    failure.current = null;
    unsure.current = null;
    remember(sent);
    // 저장한 뒤 수락이 취소됐다가 다시 수락됨: 지금 장은 서명 전이다. 위 「미뤄 둔 것」이 읽기부터 다시 하게 둔다
    if (acceptedAgain(sent) && latest.current.fresh(sent.contractId) !== 'signed') {
      renew([sent]);
      draft.current = null;
      outdated.current = true;
      return;
    }
    if (!follow(sent)) latest.current.onSaved?.();
  };

  /** 보낸 뒤 그 약속을 아직 새로 읽지 못함 */
  const isUnread = (id: number): boolean => {
    const mark = client.getQueryData<number | null>(signKeys.unread(id));
    return typeof mark === 'number' && (client.getQueryState(contractKeys.detail(id))?.dataUpdatedAt ?? 0) <= mark;
  };

  /** 약속(과 묶음)을 새로 읽는다. 못 읽었으면 거짓이고, 새 값을 받을 때까지 막는 표시를 남긴다 */
  const readAgain = async (id: number): Promise<boolean> => {
    const detailKey = contractKeys.detail(id);
    const generation = sessionGeneration();
    await Promise.all([client.refetchQueries({ queryKey: detailKey, exact: true }), latest.current.reread?.()]);
    const state = client.getQueryState(detailKey);
    if (!state || state.errorUpdatedAt <= state.dataUpdatedAt) return true;
    if (generation === sessionGeneration()) client.setQueryData<number | null>(signKeys.unread(id), state.dataUpdatedAt);
    return false;
  };

  const decide = (error: unknown, rechecks: number) => {
    if (!alive.current) return;
    const sent = lastSent.current;
    const sentId = sent?.contractId ?? target;
    const readUnread = isUnread(sentId);
    const view = latest.current.fresh(sentId);
    // 이미 서명된 판이다. 상세가 늦어 아직 내 차례라고 하거나 못 읽었어도 또 보내지 않는다. 수락이 취소됐거나 끝난 것이 보이면 그쪽이 맞다
    if (sent && isApiError(error) && error.code === 'ALREADY_SIGNED' && (readUnread || view === 'sign' || view === null)) return settleSaved(sent);
    const what = changeSignFailure(error, view, { unread: readUnread, rechecks });
    failure.current = null;
    if (what === 'recheck') {
      setRechecking(true);
      timer.current = setTimeout(() => {
        void readAgain(sentId).finally(() => {
          if (!alive.current) return;
          setRechecking(false);
          // 다시 읽기가 실패했으면 옛 약속으로 고르지 않고 「불러오지 못했어요」에 맡긴다
          decide(error, rechecks + 1);
        });
      }, SIGN_RECHECK_MS);
      return;
    }
    running.current = null;
    if (what === 'balance') return onBlocked('balance', sentId);
    if (what === 'moved') {
      forget();
      // 한 번 더 읽고서야 내 서명이 보임: 이미 서명한 장이라 거절된 것이다. 옛 ALREADY_SIGNED 와 같이 안내까지 한다
      if (view === 'signed' && sent && rechecks > 0 && isApiError(error) && error.code === 'INVALID_STATE') return settleSaved(sent);
      // 응답만 못 받았고 서명은 저장됐으면 남은 장으로 잇는다
      if (view === 'signed' && sent) {
        unsure.current = null;
        follow(sent);
      }
      return;
    }
    // 못 읽었으면 다시 읽힌 뒤에 정한다(아래). 저장됐는지 모르므로 여기서 알림창을 고르지 않는다
    if (what === 'unread') {
      unsure.current = sentId;
      failure.current = { error, rechecks: Math.max(rechecks, 1), waiting: true };
      return;
    }
    // 저장되지 않았고 그사이 원문이 바뀌었으면 어떤 실패든 읽기부터 다시
    if (outdated.current || what === 'document') {
      restart(true);
      if (what === 'document') setRejectedHash(sent?.docHash ?? null);
      return;
    }
    if (what === 'retry') {
      unsure.current = sentId;
      failure.current = { error, rechecks, waiting: false };
      return setDialog('retry');
    }
    forget();
    if (what === 'identity') return setDialog('identity');
    if (what === 'repaying') return onBlocked('repaying', sentId);
    // 이미 저장된 장일 수도 있다. 새로 인증해도 보내기 전에 먼저 읽는다
    if (isApiError(error) && error.code === 'INVALID_STATE') unsure.current = sentId;
    toastConnectError(error);
  };

  const submitting = useSubmitSignature(target, (error) => decide(error, 0));

  // 미뤄 둔 실패: 약속이 다시 읽혔으면 이제 정한다. 「다시 시도」를 띄워 둔 사이 저장된 것이 보여도 다시 정해 남은 장으로 잇는다.
  // 할 일이 있는지만 보므로 그릴 때마다 돌려도 된다
  useEffect(() => {
    const failed = failure.current;
    const sent = lastSent.current;
    if (!failed || !sent || running.current !== null || !active || unread || sending) return;
    if (failed.waiting || latest.current.fresh(sent.contractId) === 'signed') decide(failed.error, failed.rechecks);
  });

  /** 보내는 곳은 여기뿐이다. 보내기 직전에 로그인, 저장된 장, 남은 장, 내 차례를 다시 확인한다 */
  const launch = (pass: Pass, done: () => void) => {
    if (pass.generation !== sessionGeneration()) {
      forget();
      return done();
    }
    const papers = unsigned();
    if (papers === null) {
      toRead();
      return done();
    }
    draft.current = papers;
    if (papers.length === 0) {
      forget();
      latest.current.onSaved?.();
      return done();
    }
    const [paper] = papers;
    const { contractId: firstId, version, docHash } = paper;
    // 보내려던 장이 그사이 저장됨: 다음 장으로 맞춘 뒤 다시 온다
    if (firstId !== target) {
      queue(firstId, pass);
      return done();
    }
    if (latest.current.fresh(firstId) !== 'sign') {
      forget();
      return done();
    }
    const sent: Sent = { ...pass, ...paper };
    lastSent.current = sent;
    failure.current = null;
    running.current = 'request';
    unlock.current = done;
    const request: SignRequest = { version, docHash, identityVerificationId: pass.identityVerificationId, signImage: new Uint8Array(0), consents: { readAll: true, eSignAgree: true } };
    // 요청 기록(variables)에 인증 ID 가 남지 않게 감싼다. 다시 시도 때는 새로 감싼다
    // 뒤의 두 함수는 화면을 떠나면 불리지 않는다. 떠난 뒤에 온 답은 저장된 것만 적어 둔다(이동, 토스트, 다음 장은 하지 않음)
    submitting.mutateAsync(sealOnce(request), { onSuccess: () => settleSaved(sent), onSettled: done }).then(
      () => {
        if (!alive.current) remember(sent);
      },
      (error: unknown) => {
        if (!alive.current && isApiError(error) && error.code === 'ALREADY_SIGNED') remember(sent);
      },
    );
  };

  // 보내기. 앞 장이 저장되고 약속까지 다시 읽혔을 때만 다음 장을 보낸다. 끝났거나 못 읽었으면 보내지 않는다. 할 일이 있는지만 보므로 그릴 때마다 돌려도 된다
  useEffect(() => {
    const waiting = next.current;
    if (!waiting || waiting.contractId !== target || running.current !== null || !active || unread || sending || isUnread(target)) return;
    // 못 읽던 사이 인증 10분이 지났으면 본인 확인부터 다시
    if (waiting.held && Date.now() - waiting.pass.at >= IDENTITY_LIFE_MS) {
      next.current = null;
      return;
    }
    single((done) => {
      next.current = null;
      setFollowing(false);
      launch(waiting.pass, done);
    });
  });

  /** 저장됐는지 모르는 장: 먼저 새로 읽은 뒤 보내기로 넘긴다. 못 읽었으면 보내지 않는다 */
  const readThenQueue = (id: number, pass: Pass) => {
    setRechecking(true);
    running.current = 'request';
    void readAgain(id).then((read) => {
      if (!alive.current) return;
      running.current = null;
      setRechecking(false);
      if (!read) {
        if (failure.current) failure.current.waiting = true;
        // 새로 인증한 것이면 버리지 않고 두었다가, 다시 읽히면 위 「보내기」가 이어 쓴다
        else if (draft.current !== null && latest.current.active) {
          next.current = { contractId: id, pass, held: true };
          setTarget(id);
        }
        return;
      }
      // 기다리는 사이 원문이 바뀌었거나 서명할 수 없게 됨
      if (draft.current === null || !latest.current.active) return;
      queue(id, pass);
    });
  };

  const busy = submitting.isPending || identityOpen || rechecking || following;
  const blocked = busy || !active || unread || sending;

  // 본인 확인을 앞두고 남은 장이 읽은 장과 달라짐(다른 분이 수락을 취소했다가 다시 수락해 새 차용증이 다시 생김 등): 「끝까지 읽었어요」라고 하지 않고 바로 원문으로
  useEffect(() => {
    if (step === 'verify' && !blocked && dialog === null && failure.current === null && !outdated.current && unsigned() === null) toRead();
  });

  return {
    step,
    dialog,
    busy,
    restarts,
    rejectedHash,
    /** 「인증하고 서명하기」. 읽은 원문을 모두 넘긴다 */
    toVerify: (papers: readonly ReadPaper[]) => {
      // 1판은 처음 차용증이라 손서명이 있어야 한다. 여기서 서명하지 않는다
      if (blocked || papers.length === 0 || papers.some((paper) => paper.version < 2)) return;
      draft.current = papers;
      setStep('verify');
    },
    /** 서버 원문의 지문이 바뀜. announce = 토스트를 띄울지 */
    originalChanged: (announce: boolean) => {
      if (running.current === 'request' || next.current !== null) {
        outdated.current = true;
        draft.current = null;
        next.current = null;
        setFollowing(false);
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
      next.current = null;
      setStep('read');
    },
    /** s4c 「본인 확인하기」: 새 포트원 인증 → 서명 저장 */
    verify: () => {
      if (blocked || running.current !== null || next.current !== null) return;
      // 누르는 때의 남은 장으로 맞춘다. 읽은 장과 다르면(잠깐 서명할 수 없던 사이 읽은 원문을 버린 것도) 원문부터
      const ready = unsigned();
      if (ready === null) return toRead();
      if (ready.length === 0) return;
      draft.current = ready;
      setDialog(null);
      const generation = sessionGeneration();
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
            done();
            if (!alive.current) return;
            setIdentityOpen(false);
            running.current = null;
            // 인증하는 사이 원문이 바뀌었거나 요청이 끝남, 또는 모바일 웹에서 인증 앱으로 떠남. 서명을 보내지 않는다
            if (draft.current !== ready || outcome.kind === 'away') return;
            // 인증하는 사이 로그아웃하거나 계정이 바뀜(launch 도 다시 본다)
            if (generation !== sessionGeneration()) return;
            const pass: Pass = { identityVerificationId: outcome.identityVerificationId, generation, at: Date.now() };
            const [{ contractId: firstId }] = ready;
            const doubt = ready.find((paper) => paper.contractId === unsure.current);
            if (doubt) readThenQueue(doubt.contractId, pass);
            else queue(firstId, pass);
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
    /** 「다시 시도」: 먼저 약속을 새로 읽고, 저장되지 않았으면 같은 지문, 같은 인증 ID 로 */
    retry: () => {
      const sent = lastSent.current;
      if (blocked || !sent || running.current !== null || next.current !== null) return;
      if (sent.generation !== sessionGeneration()) return forget();
      readThenQueue(sent.contractId, sent);
    },
    /** 알림창 「닫기」. 다시 시도할 값은 버린다(다시 하려면 본인 확인부터) */
    closeDialog: forget,
  };
}
