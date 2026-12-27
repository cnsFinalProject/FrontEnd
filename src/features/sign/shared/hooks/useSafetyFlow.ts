// 서명 단계 흐름: 고른 답, 알림창(멈춤 확인, 약속 취소, 다시 협상), 요청과 실패 안내, 주인 진성민
// F4a, F4c, F4e, F4h 가 같이 쓴다. 원문 화면은 질문 없이(questions 빈 목록) 취소와 다시 협상만 쓴다.
// 빌리는 사람 셋째 질문 「잘 모르겠어요」는 다시 협상 알림창(F4h a4)을 띄우고 API-CTR-21 하나만 보낸다. 안전 확인(API-CTR-20)에 UNSURE 를 먼저
// 보내면 되돌릴 수 없는 요청이 둘로 나뉘어, 앞의 것만 되고 끊기면 합의가 풀렸는지 알 수 없기 때문이다(12.23 이우진 답: 이대로, 「잘 모르겠어요」는 서버에 남기지 않음).
// 요청은 한 번에 하나(useSingleFlight + 화면을 나갔다 와도 남는 useSignSending). 성공, 실패 모두 상세를 다시 읽고, 다음 화면은 SignRoute 가 상세로 고른다.
// 결과를 모르면(시간 초과, 연결 끊김) 저절로 다시 보내지 않는다. 다시 읽은 상세가 그대로면 토스트로 알리고 사용자가 다시 누르게 한다.
// 그때 서버가 이미 받았으면 SAFETY_ALREADY_ANSWERED 라 두 번 저장되지 않는다.
// 안전 확인과 다시 협상에는 사용자가 보고 답한 합의안의 번호(offerId)를 싣는다. 합의안이 바뀌면 SignRoute 가 화면을 새로 만들어(key) 답과 알림창이
// 지워지므로, 한 화면의 답과 번호는 늘 같은 합의안의 것이다. 보내기 직전에 저장소의 새 상세에서 번호를 읽지 않는다(옛 답이 새 합의에 적용됨).
// 답은 이 훅 안에만 있다. 화면을 나가면 지워지고 처음부터 다시 묻는다. 보낼 때는 sealOnce 로 감싸 요청 기록에도 남지 않는다.

import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { contractKeys } from '@/api/contract';
import { signKeys, useQuitSigning, useReopenSigning, useSafetyCheck } from '@/api/sign';
import { callName } from '@/domain/people';
import {
  allAnswered,
  answerList,
  hasRenegotiateAnswer,
  hasStopAnswer,
  nextQuestionIndex,
  outcomeOf,
  passingAnswers,
  type SafetyAnswers,
  type SafetyQuestion,
} from '@/domain/safetyQuestions';
import { sealOnce } from '@/lib/sealOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { Contract, SafetyAnswerValue } from '@/types';
import { toast } from '@/ui/toast';

import { toastConnectError } from '../../../connect/shared/connectErrors';
import { toastNewOffer, toastReopened, type Undone } from './newOfferToast';
import { quitFailure, signFailure } from './signErrors';
import { isLiveSignStage, signStage } from './signStage';

export type QuitFailure = 'concluded' | 'unread';

type Options = {
  contractId: number;
  /** 이 화면이 보여 주는 합의안(상세의 latestOffer). 없으면 안전 확인과 다시 협상을 보내지 않는다(SignRoute 가 「불러오지 못했어요」를 그림) */
  offerId: number | undefined;
  /** 물을 질문. 처음 맺는 약속이 아니면 빈 목록 */
  questions: readonly SafetyQuestion[];
  /** 요청 중이거나 상세를 새로 읽지 못해 잠김 */
  locked: boolean;
  /** 역제안을 다 써서 다시 협상할 수 없음. 「잘 모르겠어요」를 골라도 알림창을 띄우지 않고 「서명하기」도 켜지 않는다 */
  reopenBlocked?: boolean;
  /** 답한 뒤 다음 질문으로 화면을 옮긴다 */
  onNext: (index: number) => void;
  /** 「약속 취소」가 되지 않음. concluded = 다시 읽으니 이미 체결됨, unread = 상세를 다시 읽지 못해 아직 모름 */
  onQuitFailed?: (found: QuitFailure) => void;
};

/** 되지 않은 요청이 있는데 합의가 풀림. 이 기기가 그 합의안에 보낸 다시 협상의 기록이 남아 있으면 상대가 풀었다고 하지 않는다 */
function toastUndoneReopened(queryClient: QueryClient, contractId: number, offerId: number | undefined, undone: Undone): void {
  const fresh = queryClient.getQueryData<Contract>(contractKeys.detail(contractId));
  const byMe = offerId !== undefined && queryClient.getQueryData<number>(signKeys.reopenSent(contractId)) === offerId;
  toastReopened(callName(fresh?.peer?.name ?? '상대'), undone, byMe);
}

export function useSafetyFlow({ contractId, offerId, questions, locked, reopenBlocked = false, onNext, onQuitFailed }: Options) {
  const queryClient = useQueryClient();
  const single = useSingleFlight();
  const [answers, setAnswers] = useState<SafetyAnswers>({});
  const [dialog, setDialog] = useState<'stop' | 'cancel' | 'reopen' | null>(null);

  /**
   * 다시 읽은 뒤에도 보낸 단계 그대로면 왜 넘어가지 못했는지 알린다. 안전 확인은 아직 안전 확인 단계일 때, 취소는 아직 서명 단계일 때.
   * 화면이 바뀌었으면 그 화면이 답이고, 못 읽었으면 「불러오지 못했어요」가 뜬다
   */
  const explain = (error: unknown, request: 'check' | 'stop' | 'quit' | 'reopen') => {
    const failure = request === 'quit' ? quitFailure(error) : signFailure(error);
    const fresh = queryClient.getQueryData<Contract>(contractKeys.detail(contractId));
    const stage = fresh ? signStage(fresh) : null;
    // 다시 읽은 상세가 아직 끝나지 않았을 때만 「멈추지 않았다」, 「취소하지 못했다」고 말한다. 끝났으면 그 화면이 답이다.
    // 취소는 서버가 거절했을 때만 그렇게 말하고, 결과를 모르면 「응답을 받지 못했어요」(newOfferToast.ts)
    const reread = queryClient.getQueryData<number | null>(signKeys.unread(contractId)) == null;
    let undone: Undone | undefined;
    if (reread && request === 'stop') undone = 'stop';
    if (reread && request === 'quit') undone = failure === 'unknown' ? 'quitUnknown' : 'quit';
    // 합의안이 바뀜(VERSION_CONFLICT 등): 답은 이미 지워졌고 새 조건을 보고 있다
    if (stage !== null && isLiveSignStage(stage) && fresh?.latestOffer && fresh.latestOffer.offerId !== offerId) {
      return toastNewOffer(undone === 'stop' && stage !== 'safety' ? 'stopPassed' : undone);
    }
    if (stage === 'negotiating' && undone) return toastUndoneReopened(queryClient, contractId, offerId, undone);
    if (failure === 'answered' && stage === 'sign') {
      // 다른 기기에서 먼저 통과함. 멈추려던 사람을 말없이 서명 화면으로 보내지 않는다
      if (request === 'stop') toast('이미 안전 확인을 마쳤어요', { sub: '멈추려면 약속을 취소해 주세요' });
      return;
    }
    if (request === 'quit' && fresh?.status === 'CONCLUDED') return onQuitFailed?.('concluded');
    if (request === 'quit' && !reread) onQuitFailed?.('unread');
    const stuck = stage !== null && (request === 'quit' || request === 'reopen' ? isLiveSignStage(stage) : stage === 'safety');
    if (!stuck || !reread) return;
    if (failure === 'unknown') toast('응답을 받지 못했어요', { sub: '지금 상태를 다시 불러왔어요' });
    else if (failure === 'changed') toast('그사이 내용이 바뀌었어요', { sub: '지금 상태를 다시 불러왔어요' });
    else toastConnectError(error);
  };
  // 안내는 요청 훅에 건다. mutate 의 콜백은 다시 읽은 상세로 화면이 먼저 바뀌면 불리지 않아, 멈추려던 사람이 말없이 넘어간다
  const check = useSafetyCheck(contractId, (error, { stopping }) => explain(error, stopping ? 'stop' : 'check'));
  const quitting = useQuitSigning(contractId, (error) => explain(error, 'quit'));
  const reopening = useReopenSigning(contractId, (error) => explain(error, 'reopen'));

  // a1 이 떠 있는데 합의안이 바뀌거나 합의가 풀려 저절로 닫히면 멈추지 않았다고 알린다(SignRoute 의 안내보다 먼저라 그것은 다시 띄우지 않는다).
  // 「멈추기」를 눌렀으면 explain 이 알린다
  const stopSent = useRef(false);
  useEffect(() => {
    if (dialog !== 'stop') return undefined;
    stopSent.current = false;
    return () => {
      if (stopSent.current) return;
      const fresh = queryClient.getQueryData<Contract>(contractKeys.detail(contractId));
      const stage = fresh ? signStage(fresh) : null;
      if (stage === 'negotiating') return toastUndoneReopened(queryClient, contractId, offerId, 'stop');
      if (stage === null || !isLiveSignStage(stage) || !fresh?.latestOffer || fresh.latestOffer.offerId === offerId) return;
      toastNewOffer(stage === 'safety' ? 'stop' : 'stopPassed');
    };
  }, [dialog, contractId, offerId, queryClient]);

  /** 알림창의 되돌릴 수 없는 요청(약속 취소, 다시 협상). 한 번에 하나, 끝나면 알림창을 닫는다 */
  const runDialogRequest = (mutate: (options: { onSettled: () => void }) => void) => {
    if (locked) return;
    single((done) =>
      mutate({
        onSettled: () => {
          setDialog(null);
          done();
        },
      }),
    );
  };

  const send = (stopping: boolean) => {
    if (locked || offerId === undefined) return;
    stopSent.current = stopping;
    single((done) =>
      check.mutate({ offerId, answers: sealOnce(questions.length > 0 ? answerList(questions, answers) : null), stopping }, {
        onSettled: () => {
          setDialog(null);
          done();
        },
      }),
    );
  };

  const wantsReopen = hasRenegotiateAnswer(questions, answers);

  const choose = (code: string, answer: SafetyAnswerValue) => {
    if (locked) return;
    const next = { ...answers, [code]: answer };
    setAnswers(next);
    const question = questions.find((item) => item.code === code);
    const outcome = question && outcomeOf(question, next);
    // 앞의 「네」가 남아 있으면(멈추기 요청이 실패한 뒤) 방금 고른 답이 「잘 모르겠어요」여도 멈춤이 먼저다(F-CTR-15)
    if (hasStopAnswer(questions, next)) return setDialog('stop');
    if (outcome === 'renegotiate') return reopenBlocked ? undefined : setDialog('reopen');
    const index = nextQuestionIndex(questions, next, code);
    if (index !== null) onNext(index);
  };

  /** 알림창에서 답을 다시 고르기로 함: 통과하지 않는 답을 비운다 */
  const rechoose = () => {
    setAnswers(passingAnswers(questions, answers));
    setDialog(null);
  };

  return {
    answers,
    choose,
    dialog,
    /** 「잘 모르겠어요」를 골랐는지 */
    wantsReopen,
    /** 답을 다 골라야 「서명하기」가 켜진다 */
    ready: allAnswered(questions, answers) && !(wantsReopen && reopenBlocked),
    /** 「서명하기」. 멈추거나 다시 협상할 답이 남아 있으면(그 요청이 실패한 뒤) 안전 확인을 보내지 않고 알림창을 다시 띄운다 */
    submit: () => (hasStopAnswer(questions, answers) ? setDialog('stop') : wantsReopen ? setDialog('reopen') : send(false)),
    /** a1 「멈추기」 */
    stop: () => send(true),
    /** a1 「답 다시 고르기」, F4h a4 「그대로 두기」 */
    rechoose,
    askCancel: () => setDialog('cancel'),
    closeDialog: () => setDialog(null),
    /** a2 「약속 취소」 */
    quit: () => runDialogRequest((options) => quitting.mutate(undefined, options)),
    /** F4c, F4h 「고칠 곳이 있어요, 다시 협상」 → F4c a3, F4h a4 */
    askReopen: () => setDialog('reopen'),
    /** 「고쳐서 다시 보내기」 */
    reopen: () => (offerId === undefined ? undefined : runDialogRequest((options) => reopening.mutate(offerId, options))),
    checking: check.isPending,
    quitting: quitting.isPending,
    reopening: reopening.isPending,
  };
}
