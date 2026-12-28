// F6a + F6g + F6b 앱으로 갚기(회차 하나), 피그마 1208 프론트 12.20 F6a 2308:26(2-2회차 3만원), F6g 2339:43(나누지 않은 2회차 10만원),
// F6b 2316:31(한 번에 갚는 약속 5만원), 빌린 사람 화면, 주인 탁유진
// 기능: F-TR-04 갚기, F-TR-05 송금 결과. API: API-TR-03 회차, API-USR-09 PIN 승인(F1i), API-TR-04 갚기 요청, API-TR-05 송금 상태.
// 구역: s1 약속 상세(F5c, 「2-2회차 3만원 갚기」로 이 주소를 연다) → s2 보낼 돈 확인(S2Confirm) → s3 PIN(F1i 갚기 모양, 6자리면 바로 보냄)
//   → s4 다 갚았어요(S4Done) → s5 영수증(/contract/[id]/receipt/[no], F6f 화면). 영수증이 늦게 생기면 s4 는 생길 때까지 「영수증 보기」 없이 다시 읽는다.
// 예외: a1, a2 PIN 틀림과 잠김(F1i), a3 잔액 부족, a4 은행 점검, a5 앞의 갚기 처리 중, a6 돈이 돌아옴, a8 같은 계좌, a9 은행 연결 안 됨(지금은 띄우는 곳 없음, #112),
//   피그마에 없는 막힘(이미 갚은 회차 포함)은 공통 알림창 하나(F6aRepay.dialogs). a7 확인 중은 화면(A7Checking). 상태가 바뀌면 알림창 없이 s1.
// 단계와 보내기는 hooks/useRepayFlow, 보내기와 결과 확인 순서는 domain/repayFlow, 글은 domain/repay.
// 뒤로: s2, a7, s4 는 s1 약속 상세로. s3 은 s2 로(보내는 중에는 막힘, F1i). 보내는 중과 a7 에서 PIN 이나 s2 로 돌아가 다시 보내는 길은 없다.
// 상태: 불러오는 중은 빈 틀, a1 불러오지 못함, a2 볼 수 없음(DetailFallback). 빌려준 사람이 이 주소를 열면 약속 상세로.
// 개발 모드 목업에서는 주소 값 devState 로 다음 갚기 요청이 어떻게 끝날지 고른다(api/repay setRepayDevState, docs/frontend.md 목록).
// F6b 한 번에 갚기(11번): 같은 주소, 같은 단계, 같은 돈 안전 규칙. 살아 있는 회차가 하나인 약속이면(domain/contractDetail isOneShot, 서버 회차 목록)
//   글만 「한 번에 갚기」 갈래(domain/repay oneShot)이고, s4 는 「남은 돈」 대신 「약속 끝」 판과 「홈으로」(뒤로도 홈, iOS 밀어서 뒤로는 끔),
//   이미 다 갚아 막히면(INSTALLMENT_NOT_PAYABLE + 다시 읽은 약속이 완납) s2 위에 a10 「이미 다 갚은 약속이에요」(→ F9e 또는 홈).
//   s5 는 같은 영수증 화면(F6f)이 「완납 영수증」으로 그린다.

import { router, Stack, useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, type ReactNode } from 'react';
import { BackHandler, View } from 'react-native';

import { useContract } from '@/api/contract';
import { appToday, setRepayDevState } from '@/api/repay';
import { awaitsPaidOff, showsPaidOff } from '@/domain/closed';
import { isOneShot } from '@/domain/contractDetail';
import { installmentBarNotes } from '@/domain/moneyIn';
import {
  checkingView,
  confirmBubble,
  doneLabel,
  doneReceiptGoal,
  nextTurnView,
  remainCard,
  repayDoneView,
  sendButtonText,
  sendCardLabel,
  sendSummaryView,
} from '@/domain/repay';
import { F1iConfirmPin } from '@/features/auth/F1iConfirmPin/F1iConfirmPin';
import { RoleRoute, type RoleFallbackProps, type RoleScreenProps } from '@/ui/RoleRoute';
import { roleText } from '@/ui/roleText';

import { DetailFallback } from '../../../contract/shared/DetailFallback';
import { useDetailLinks } from '../../../contract/shared/hooks/useDetailLinks';
import { A7Checking } from './A7Checking';
import { RepayAlertSheet } from './F6aRepay.dialogs';
import { styles } from './F6aRepay.styles';
import { useRepayFlow } from './hooks/useRepayFlow';
import { S2Confirm } from './S2Confirm';
import { S4Done, type RepayRemain } from './S4Done';

/**
 * 앱바 제목. s2, s4, 불러오는 중과 실패는 약속 상세와 같은 「갚을 약속 상세」(12.20 F6a 2308:42, 2308:1272, F6g 2339:59, 2339:836,
 * F6b 2316:50, 2316:835, 2316:1334), a7 화면만 「갚기」(F6a 2308:1734, F6g 2339:1181, F6b 2316:1180). s3 PIN 은 F1i 제목 규칙(PR #69)
 */
const TITLE = roleText.borrower.detailTitle;
const CHECKING_TITLE = '갚기';

/** 갚기 판 수(s1~s5, 「n / 5」) */
const STEP_COUNT = 5;

const detailHref = (contractId: number) => ({ pathname: '/contract/[id]', params: { id: String(contractId) } }) as const;

/** 불러오는 중, 실패, 볼 수 없음: 약속 상세 빈 틀 + a1, a2 */
function Fallback(props: RoleFallbackProps) {
  return <DetailFallback {...props} title={TITLE} />;
}

/** 빌려준 사람이 이 주소를 열면 빈 틀을 그리며 약속 상세 주소로 바꿔 간다. 보일 때만, 한 번 */
function LenderToDetail({ contract }: RoleScreenProps) {
  const focused = useIsFocused();
  const { contractId } = contract;
  useEffect(() => {
    if (focused) router.replace(detailHref(contractId));
  }, [focused, contractId]);
  return <Fallback error={null} onRetry={() => undefined} retrying={false} />;
}

function RepayScreen({ contract }: RoleScreenProps) {
  const flow = useRepayFlow(contract);
  const links = useDetailLinks(contract.contractId);
  const { step, target, installments, toDetail } = flow;
  const peer = contract.peer ?? null;
  const peerName = peer?.name ?? null;
  const list = installments.data;
  const today = appToday(undefined, contract.contractId);
  const pinStep = step === 'pin' || step === 'sending';
  /** 한 번에 갚는 약속(F6b). 지금 회차 목록(완료 뒤에는 새로 읽은 목록)의 살아 있는 회차가 하나 */
  const oneShot = flow.oneShot;
  /** F6b s4: 뒤로(앱바, 안드로이드 뒤로 키)는 홈으로. iOS 밀어서 뒤로는 아래 약속 상세를 꺼내므로 이 단계에서만 끈다 */
  const homeOnBack = step === 'done' && oneShot;
  /** s1 약속 상세로. a7 에서는 새로 읽게 하고 간다(상세가 「확인 중」을 보이게). F6b s4 는 홈으로 */
  const leave = step === 'waiting' ? flow.leaveChecking : homeOnBack ? flow.toHome : toDetail;

  // 안드로이드 뒤로 키: s3 은 F1i 가 맡고(보내는 중이면 막음), 나머지 단계는 약속 상세로
  useFocusEffect(
    useCallback(() => {
      if (pinStep) return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        leave();
        return true;
      });
      return () => sub.remove();
    }, [pinStep, leave]),
  );

  let body: ReactNode;
  if (pinStep && target) {
    body = (
      <F1iConfirmPin
        target={{ purpose: 'REPAY', installmentId: target.installmentId }}
        amount={target.amount}
        peerName={peerName ?? ''}
        onApproved={flow.onApproved}
        sending={step === 'sending'}
        onBack={flow.backToConfirm}
        swipeBack={false}
        stepPlate={{ index: 3, total: STEP_COUNT, cardLabel: sendCardLabel(target, oneShot) }}
      />
    );
  } else if (step === 'waiting') {
    const amount = flow.checking?.amount ?? target?.amount ?? 0;
    body = <A7Checking title={CHECKING_TITLE} view={checkingView({ amount, peerName, sentAt: flow.checking?.sentAt })} onDetail={flow.leaveChecking} />;
  } else if (step === 'done' && flow.done) {
    const { transfer } = flow.done;
    // 완료된 송금의 회차 이름. 들어올 때 지켜본 갚기라 회차를 몰랐으면 새로 읽은 목록에서 찾는다
    const label = doneLabel(target?.label, list, transfer.installmentId);
    const receipt = doneReceiptGoal(label);
    // 완료 뒤 새로 읽은 회차로만 남은 돈을 그린다(그 전 값은 이번 회차가 아직 안 갚은 모습). 마지막 회차면 약속 상태로 「완납」
    const fresh = flow.doneList;
    const remain: RepayRemain | null = fresh
      ? { card: remainCard(fresh, today, flow.contractStatus), barNotes: installmentBarNotes(fresh.installments), next: nextTurnView(fresh, today) }
      : null;
    // F6b: 약속이 완납(COMPLETED, 서버 값)이 된 뒤에만 「약속 끝」 판과 「약속이 끝났어요」 글(그 전에는 completePollOn 으로 다시 읽는다)
    const freshOneShot = fresh ? isOneShot(fresh.installments) : oneShot;
    const ended = flow.contractStatus === 'COMPLETED';
    body = (
      <S4Done
        title={TITLE}
        view={repayDoneView(transfer, label, peer, flow.receiptReady, freshOneShot ? { ended } : null)}
        remain={remain}
        peerName={peerName}
        oneShot={freshOneShot ? { ended, onDone: flow.toDone, onHome: flow.toHome } : null}
        // 영수증은 갚은 뒤 따로 만들어져 늦을 수 있다. 생기기 전에는 「영수증 보기」를 그리지 않는다(onReceipt null).
        // 회차 이름을 모르면(목록에서도 못 찾음) 빈 번호 영수증 주소 대신 약속 상세로(상세 회차 원장에서 영수증을 연다)
        onReceipt={!flow.receiptReady ? null : receipt.kind === 'receipt' ? () => links.receipt(receipt.no) : toDetail}
        onDetail={toDetail}
        // 나눈 약속이 완납(COMPLETED, 서버 값)되면 「완납 확인서 보기」 → F9c(13번 결정 2)
        onPaidOff={!freshOneShot && fresh && showsPaidOff(flow.contractStatus, fresh.installments) ? links.paidOff : null}
        // 마지막 회차를 갚아 완납을 기다리는 동안은 주 버튼을 「처리 중」으로(글이 손가락 밑에서 바뀌지 않게). 다시 읽기가 끝나면 지금 버튼으로
        paidOffWaiting={!freshOneShot && fresh !== null && awaitsPaidOff(flow.completeWaiting, fresh.installments)}
      />
    );
  } else if (step === 'confirm' && target && list) {
    body = (
      <S2Confirm
        title={TITLE}
        bubble={confirmBubble(target, peerName, isOneShot(list.installments))}
        summary={sendSummaryView(list, target, peer)}
        sendLabel={sendButtonText(target)}
        waiting={flow.rereading}
        onSend={flow.toPin}
        onBack={toDetail}
      />
    );
  } else {
    // 들어올 때 읽는 중, 실패(a1), 볼 수 없음(a2)
    // 내 정보(계정 번호)를 못 읽어도 끝나지 않은 갚기 시도를 확인할 수 없어 같은 실패 안내
    body = <Fallback error={installments.isError ? installments.error : (flow.entryError ?? null)} onRetry={flow.retry} retrying={installments.isFetching} />;
  }

  return (
    <View style={styles.root}>
      {/* iOS 밀어서 뒤로: s3 은 F1i 가 끈다(같은 주소 안의 s2 를 건너뛰지 않게). F6b s4 도 끈다(밀면 홈이 아니라 약속 상세가 나와서,
          완료 화면 F1d 와 같은 방식. 홈은 「홈으로」와 앱바 뒤로). 나머지 단계는 켠다 */}
      {pinStep ? null : <Stack.Screen options={{ gestureEnabled: !homeOnBack }} />}
      {body}
      <RepayAlertSheet
        shown={flow.alert}
        amount={target?.amount ?? flow.checking?.amount ?? 0}
        peerName={peerName}
        label={target?.label ?? ''}
        oneShot={oneShot}
        onClose={flow.closeAlert}
      />
    </View>
  );
}

/**
 * 주소 /contract/[id]/repay 의 화면. 약속(API-CTR-02)을 읽어 빌린 사람이면 갚기, 빌려준 사람이면 약속 상세로.
 * 인터넷이 끊겨도 읽기를 시작해 실패 안내(a1)까지 간다(networkMode always). devState 는 개발 모드 목업 상황(실제 빌드는 무시)
 */
export function F6aRepay({ contractId, devState }: { contractId: number | undefined; devState?: string }) {
  useEffect(() => {
    setRepayDevState(devState);
  }, [devState]);
  const query = useContract(contractId, { networkMode: 'always' });
  return <RoleRoute query={query} lender={LenderToDetail} borrower={RepayScreen} fallback={Fallback} />;
}
