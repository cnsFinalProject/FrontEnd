// F8b 연체 안내, 사정 알리기, 피그마 1208 프론트 12.20 F8b 2342:48, 빌린 사람 화면, 주인 탁유진(12번)
// 기능: F-TR-08 연체 안내, F-TR-10 갚을 날 남기기. API: API-CTR-02 상세(열린 변경 요청, 남은 변경 횟수), API-TR-03 회차, API-TR-08 날짜 알림 보내기.
// 구역: s1 연체 알림(S1Notice) → s2 방법 고르기(S2Choose) → s3 갚을 날 남기기(S3Notify) → a1 확인 → s4 알린 내용(S4Sent).
//   s4 「고쳐서 다시 남기기」 → s3(적은 값 그대로, 새로 보내면 새 줄, 옛 알림은 남음).
// 상태: b1 답 기다리는 변경 요청, b4 변경 3번 다 씀(나누기, 미루기, 일정 바꾸기 요청 흐리게 + 이유),
//   b3 갚기 확인 중(s1 띠, 갚기와 일정 바꾸기 흐리게 + 이유), b2 연체가 풀림(어느 구역에서든 B2Cleared).
//   불러오는 중은 빈 틀, a3 불러오지 못함(DetailFallback). 보내기 실패 a2, 그 밖의 거절은 공통 알림창(dialogs).
// 들어오는 길: 약속 상세 F5c 의 연체 타일 「어떻게 할까요? ›」(연체 알림은 F5c 를 연다, F-NTF-03-2). 뒤로는 F5c. 상대의 답도 F5c 타일이 보인다. 다시 열면 늘 s1 부터(피그마, 결정 6).
// 화면이 다시 보이면(갚기, 일정 바꾸기에서 돌아옴) 상세와 회차를 새로 읽는다. 실시간 신호는 api/repay overdueSignalKeys.
// 금액, 회차, 연체 일수, 갚을 수 있는지, 변경 횟수는 서버 값만 쓴다. 보내는 값은 날짜, 사정, 미리보기 글(금액 없음)뿐이다.

import { useQueryClient } from '@tanstack/react-query';
import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useContext, useState, type ReactNode } from 'react';
import { BackHandler, View } from 'react-native';

import { contractKeys, useInstallments } from '@/api/contract';
import { appToday } from '@/api/repay';
import { useMe } from '@/api/user';
import { detailCard, peerCall } from '@/domain/contractDetail';
import { installmentBarNotes } from '@/domain/moneyIn';
import {
  changeBlock,
  chooseLead,
  clearedBubble,
  clearedNames,
  clearNote,
  confirmingBand,
  greeting,
  isConfirming,
  lateInstallments,
  noteMessage,
  noticeBubble,
  noticeChipText,
  noticeTime,
  optionViews,
  overdueAlertAt,
  overdueView,
  payBlock,
  payDateAllowed,
  payLabel,
  sendLabel,
  sentView,
  type OptionKey,
} from '@/domain/overdue';
import { nextTurnView, remainCard } from '@/domain/repay';
import type { OverdueNote } from '@/types';
import type { RoleScreenProps } from '@/ui/RoleRoute';

import { DetailFallback } from '../../../contract/shared/DetailFallback';
import { useRereadOnFocus } from '../../../contract/shared/hooks/useRereadOnFocus';
import { OverdueDevContext } from '../../shared/OverdueDevContext';
import { styles } from '../../shared/overdue.styles';
import { useOverdueLinks } from '../../shared/useOverdueLinks';
import { B2Cleared } from './B2Cleared';
import { NotifySheets, type NotifyAlert } from './F8bOverdueNotice.dialogs';
import { useNotifySend } from './hooks/useNotifySend';
import { S1Notice } from './S1Notice';
import { S2Choose } from './S2Choose';
import { S3Notify } from './S3Notify';
import { S4Sent } from './S4Sent';

/** 앱바 제목(2342:71) */
export const F8B_TITLE = '연체 안내';
/** 판 수(「n / 4」) */
const STEP_COUNT = 4;

type Step = 's1' | 's2' | 's3' | 's4';

/** 개발 모드 주소 값으로 처음 구역을 고른다(s2, s3). 그 밖에는 s1 */
function firstStep(devState: string | undefined): Step {
  return devState === 's2' || devState === 's3' ? devState : 's1';
}

export function F8bOverdueNotice({ contract }: RoleScreenProps) {
  const { contractId } = contract;
  const devState = useContext(OverdueDevContext);
  const client = useQueryClient();
  const links = useOverdueLinks(contractId);
  const installments = useInstallments(contractId, { networkMode: 'always' });
  const me = useMe();
  const { send, sending } = useNotifySend(contractId);

  const [step, setStep] = useState<Step>(() => firstStep(devState));
  const [payDate, setPayDate] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [sent, setSent] = useState<OverdueNote | null>(null);
  const [alert, setAlert] = useState<NotifyAlert>(null);
  /** 이 화면에서 본 밀린 회차 번호(연체가 풀린 뒤 b2 말풍선: 그 회차를 갚았는지 봄) */
  const [seenIds, setSeenIds] = useState<string | null>(null);

  const peerName = contract.peer?.name ?? null;
  const today = appToday(undefined, contractId);
  const list = installments.data;
  const late = list ? overdueView(list) : null;
  // 밀린 회차 이름을 기억한다(React 「이전 값으로 상태 고치기」, 효과 대신)
  const lateIds = list && late ? lateInstallments(list).map((item) => item.installmentId).join(',') : null;
  if (lateIds && lateIds !== seenIds) setSeenIds(lateIds);

  // 다시 보이면 새로 읽는다(갚기, 일정 바꾸기에서 돌아옴). 상세는 이 화면이 그려질 때 이미 값이 있고, 회차는 첫 값이 오기 전일 수 있다
  useFocusEffect(
    useCallback(() => {
      void client.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
    }, [client, contractId]),
  );
  useRereadOnFocus(contractKeys.installments, contractId);

  const back = useCallback(() => {
    if (sending) return;
    if (step === 's2') setStep('s1');
    else if (step === 's3') setStep(sent ? 's4' : 's2');
    else links.back();
  }, [links, sending, step, sent]);

  // 안드로이드 뒤로 키도 앱바 뒤로와 같게
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );

  const message = payDate && late ? noteMessage(payDate, late.names, reason) : null;

  const doSend = async () => {
    // 고를 수 있는 기간(오늘부터 30일, 가안) 밖이면 보내지 않는다(고쳐서 다시 남기기로 날이 지난 값 등)
    if (!payDate || !payDateAllowed(payDate, today) || !message) return;
    const result = await send({ payDate, reason: reason.trim() || null, message });
    if (result.kind === 'busy') return;
    if (result.kind === 'sent') {
      setSent(result.note);
      setAlert(null);
      setStep('s4');
    } else if (result.kind === 'failed') {
      setAlert({ kind: 'failed' });
    } else if (result.kind === 'blocked') {
      setAlert({ kind: 'blocked', message: result.message });
    } else {
      setAlert(null);
    }
  };

  let body: ReactNode;
  if (!list) {
    body = <DetailFallback error={installments.isError ? installments.error : null} onRetry={() => void installments.refetch()} retrying={installments.isFetching} title={F8B_TITLE} />;
  } else {
    const view = late;
    if (!view) {
      // b2 그 사이 밀린 회차를 다 갚음
      body = (
        <B2Cleared
          title={F8B_TITLE}
          bubble={clearedBubble(peerName, clearedNames(list, seenIds ? seenIds.split(',').map(Number) : null))}
          card={remainCard(list, today, contract.status)}
          barNotes={installmentBarNotes(list.installments)}
          next={nextTurnView(list, today)}
          peerName={peerName}
          onDetail={links.detail}
          onBack={links.back}
        />
      );
    } else {
      const confirming = isConfirming(list);
      const changeReason = changeBlock({ peerName, confirming, change: contract.pendingChange, limits: contract.changeLimits });
      const payReason = payBlock(confirming);
      const payable = view.pay.payable;
      const onOption = (key: OptionKey) => {
        if (key === 'pay') {
          if (payable && !payReason) links.repay();
        } else if (key === 'split' || key === 'postpone') {
          if (!changeReason) links.change(key === 'split' ? 'SPLIT' : 'POSTPONE');
        } else if (key === 'helper') links.helper();
        else setStep('s3');
      };
      if (step === 's1') {
        body = (
          <S1Notice
            title={F8B_TITLE}
            stepCount={STEP_COUNT}
            bubble={noticeBubble(view, greeting(me.data?.name, peerName))}
            chip={{ time: noticeTime(overdueAlertAt(view.dueDate)), text: noticeChipText(view) }}
            band={confirmingBand(list)}
            card={detailCard(list, 'borrower', today)}
            barNotes={installmentBarNotes(list.installments)}
            peerName={peerName}
            view={view}
            onNext={() => setStep('s2')}
            onBack={back}
          />
        );
      } else if (step === 's2') {
        body = (
          <S2Choose
            title={F8B_TITLE}
            stepCount={STEP_COUNT}
            lead={chooseLead(view)}
            options={optionViews(view, peerName)}
            confirmingReason={payReason}
            changeReason={changeReason}
            payable={payable}
            clearNote={clearNote(view)}
            payLabel={payLabel(view)}
            onOption={onOption}
            onBack={back}
          />
        );
      } else if (step === 's3') {
        body = (
          <S3Notify
            title={F8B_TITLE}
            stepCount={STEP_COUNT}
            today={today}
            payDate={payDate}
            reason={reason}
            onPayDate={(date) => {
              if (payDateAllowed(date, today)) setPayDate(date);
            }}
            onReason={setReason}
            previewLabel={`${peerCall(peerName)}께 가는 말`}
            preview={message}
            sendLabel={sendLabel(payDate)}
            sending={sending}
            changeReason={changeReason}
            onSend={() => setAlert({ kind: 'confirm' })}
            onChange={() => {
              if (!changeReason && !sending) links.change();
            }}
            onBack={back}
          />
        );
      } else {
        body = sent ? (
          <S4Sent
            title={F8B_TITLE}
            stepCount={STEP_COUNT}
            view={sentView(sent, peerName)}
            days={view.days}
            payLabel={payLabel(view)}
            payFaded={!payable || Boolean(payReason)}
            payReason={payReason}
            onEdit={() => {
              setPayDate(payDateAllowed(sent.payDate, today) ? sent.payDate : null);
              setReason(sent.reason ?? '');
              setStep('s3');
            }}
            onHome={links.home}
            onPay={() => {
              if (payable && !payReason) links.repay();
            }}
            onBack={back}
          />
        ) : null;
      }
    }
  }

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ gestureEnabled: !sending }} />
      {body}
      <NotifySheets
        alert={alert}
        payDate={payDate}
        peerName={peerName}
        sending={sending}
        onSend={() => void doSend()}
        onClose={() => {
          if (!sending) setAlert(null);
        }}
      />
    </View>
  );
}
