// F6a s4 다 갚았어요, 피그마 12.20 F6a 2308:376, 2308:416(F6g 2339:43 s4 같음), 주인 탁유진
// 머리 말풍선 「도윤님과의 약속 / 3만원 보냈어요!⏎2-2회차 다 갚았어요」(만세 수달을 칸 150×140 에 잘라 그림, 2308:408 CROP),
// 판 「다 갚았어요」(4 / 5) 안 「이번에 보낸 돈」 카드, 판 「남은 돈」 안 약속 카드(막대 아래 회차 금액, 「30만원 중 20만원 갚았어요」)와 「다음은 3회차」.
// 아래 고정 흰 「약속 상세로」 124 + 주 「영수증 보기」 216(→ s5 영수증 주소). 뒤로 → s1.
// 영수증은 갚은 뒤 서버가 따로 만들어(EVT-08) 늦을 수 있다. 생기기 전에는(onReceipt null) 「영수증 보기」 없이 「약속 상세로」를 a7(2308:1718)처럼
// 폭 전체 주 버튼 하나로 그리고, 카드의 「영수증이 나왔어요」 줄도 뺀다(글은 domain repayDoneView). 다시 읽기는 hooks/useRepayFlow.
// 보낸 돈, 보낸 시각, 거래번호는 완료된 송금(API-TR-05), 남은 돈과 다음 회차는 완료 뒤 새로 읽은 회차다. 새 값이 오기 전에는 「남은 돈」 판을 그리지 않는다.
// 말풍선 큰 문장은 나눈 회차면 F6a 글 「3만원 보냈어요!⏎2-2회차 다 갚았어요」, 나누지 않은 회차면 피그마 F6g s4 글 「2회차 10만원⏎다 갚았어요」(2339:344) 그대로다.
// 한 번에 갚는 약속(oneShot, 12.20 F6b s4 2316:270, 2316:295): 두 번째 판은 「남은 돈」 대신 「약속 끝」(번호 없음)이고 약속 카드(0원 남음, 완납 알약,
// 「5만원 다 갚았어요」) 아래 링크 「완납 확인서는 끝난 약속에서 받을 수 있어요 ›」(→ F9e /contract/[id]/done). 약속이 완납(COMPLETED, 서버 값)이
// 된 뒤에만 그린다(그 전에는 끝났다고 말하지 않는다, 글은 domain repayDoneView). 아래 버튼은 흰 「홈으로」 124 + 주 「영수증 보기」 216,
// 영수증이 없으면 「홈으로」 하나. 뒤로 → 홈(피그마 흐름 메모 2316:412, F9c 완납 화면은 거치지 않음).
// 나눈 약속의 마지막 회차를 갚아 약속이 완납(COMPLETED, 서버 값)이고 회차가 2개 이상이면 주 버튼이 「완납 확인서 보기」(→ F9c 완납,
// 13번 결정 2 가안 글)다. 그때 영수증은 F9c 의 「회차별 영수증」에서 연다.
// 마지막 회차를 갚아 모든 회차가 다 받음인데 약속이 아직 완납이 아니면(완납을 기다리며 다시 읽는 중, paidOffWaiting) 주 버튼은 「처리 중」으로 잠근다
// (「영수증 보기」가 누르는 순간 「완납 확인서 보기」로 바뀌지 않게). 다시 읽기가 한도에 닿거나 실패하면 지금 버튼(「영수증 보기」 또는 「약속 상세로」 하나).

import { Pressable, Text, View } from 'react-native';

import type { DetailCardView } from '@/domain/contractDetail';
import type { RepayDoneView } from '@/domain/repay';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';

import { PeerHeader } from '../../../contract/shared/parts/PeerHeader';
import { doneLinkHitSlop, styles } from './F6aRepay.styles';
import { NextTurnTile } from './parts/NextTurnTile';
import { SentMoneyCard } from './parts/SentMoneyCard';

/** 만세 수달(원본 293×320)을 칸 150×140 에, 그림 폭 155 로(2308:408 CROP [[0.97,0,0.015],[0,0.8319,0]]) */
const HANDS_UP_CROP = { width: 150, height: 140, imageWidth: 155 } as const;

/** 「남은 돈」 판에 그릴 값(완료 뒤 새로 읽은 회차) */
export type RepayRemain = {
  card: DetailCardView;
  barNotes: Readonly<Record<string, string>>;
  next: { title: string; date: string; amount: string } | null;
};

/** 한 번에 갚는 약속(F6b). ended: 약속이 완납(COMPLETED)이 됨, onDone: 끝난 약속 F9e 로, onHome: 홈으로 */
export type RepayOneShot = { ended: boolean; onDone: () => void; onHome: () => void };

type Props = {
  title: string;
  view: RepayDoneView;
  remain: RepayRemain | null;
  peerName: string | null;
  /** 「영수증 보기」. 영수증이 아직 없으면 null(버튼을 그리지 않는다) */
  onReceipt: (() => void) | null;
  onDetail: () => void;
  /** 한 번에 갚는 약속이면 값이 있다(「약속 끝」 판, 「홈으로」) */
  oneShot?: RepayOneShot | null;
  /** 완납된 나눈 약속이면 「완납 확인서 보기」(F9c 완납으로). 없으면 지금 그대로 */
  onPaidOff?: (() => void) | null;
  /** 나눈 약속의 회차가 모두 다 받음이고 완납을 기다리는 중이면 true(주 버튼 처리 중) */
  paidOffWaiting?: boolean;
};

export function S4Done({ title, view, remain, peerName, onReceipt, onDetail, oneShot = null, onPaidOff = null, paidOffWaiting = false }: Props) {
  // 왼쪽 흰 버튼(영수증이 없으면 하나뿐인 주 버튼): 한 번에 갚는 약속은 「홈으로」, 아니면 「약속 상세로」
  const leave = oneShot ? { label: '홈으로', onPress: oneShot.onHome } : { label: '약속 상세로', onPress: onDetail };
  // 오른쪽 주 버튼: 완납이면 「완납 확인서 보기」, 아니면 「영수증 보기」(영수증이 없으면 없음)
  // 완납을 기다리는 중이면 처리 중(누르지 않음). 읽기 도구 글은 곧 바뀔 「완납 확인서 보기」
  const main = onPaidOff
    ? { label: '완납 확인서 보기', onPress: onPaidOff, busy: false }
    : paidOffWaiting
      ? { label: '완납 확인서 보기', onPress: () => undefined, busy: true }
      : onReceipt
        ? { label: '영수증 보기', onPress: onReceipt, busy: false }
        : null;
  const footer = main ? (
    <View style={styles.buttons}>
      <View style={styles.detailButton}>
        <Button kind="white" compact label={leave.label} onPress={leave.onPress} />
      </View>
      <View style={styles.mainButton}>
        <Button label={main.label} onPress={main.onPress} busy={main.busy} />
      </View>
    </View>
  ) : (
    <Button label={leave.label} onPress={leave.onPress} />
  );
  return (
    <Page title={title} footer={footer} onBack={leave.onPress}>
      <View style={styles.content}>
        <BubbleHeader lead={{ kind: 'note', text: view.bubble.lead }} title={view.bubble.title} otter="handsUp" otterSide="right" otterCrop={HANDS_UP_CROP} />
        <View style={styles.plates}>
          <StepCard header={{ index: 4, total: 5, title: '다 갚았어요' }}>
            <SentMoneyCard view={view} />
          </StepCard>
          {remain && oneShot ? (
            oneShot.ended ? (
              <StepCard header={{ title: '약속 끝' }}>
                <PeerHeader role="borrower" peerName={peerName} card={remain.card} barNotes={remain.barNotes} />
                <Pressable
                  onPress={oneShot.onDone}
                  accessibilityRole="link"
                  hitSlop={doneLinkHitSlop}
                  style={styles.doneLink}
                >
                  <Text style={styles.doneLinkText}>완납 확인서는 끝난 약속에서 받을 수 있어요 ›</Text>
                </Pressable>
              </StepCard>
            ) : null
          ) : remain ? (
            <StepCard header={{ title: '남은 돈' }}>
              <PeerHeader role="borrower" peerName={peerName} card={remain.card} barNotes={remain.barNotes} />
              {remain.next ? <NextTurnTile next={remain.next} /> : null}
            </StepCard>
          ) : null}
        </View>
      </View>
    </Page>
  );
}
