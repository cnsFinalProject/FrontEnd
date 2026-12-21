// F6a s4 다 갚았어요, 피그마 12.20 F6a 2308:376, 2308:416(F6g 2339:43 s4 같음), 주인 탁유진
// 머리 말풍선 「도윤님과의 약속 / 3만원 보냈어요!⏎2-2회차 다 갚았어요」(만세 수달을 칸 150×140 에 잘라 그림, 2308:408 CROP),
// 판 「다 갚았어요」(4 / 5) 안 「이번에 보낸 돈」 카드, 판 「남은 돈」 안 약속 카드(막대 아래 회차 금액, 「30만원 중 20만원 갚았어요」)와 「다음은 3회차」.
// 아래 고정 흰 「약속 상세로」 124 + 주 「영수증 보기」 216(→ s5 영수증 주소). 뒤로 → s1.
// 영수증은 갚은 뒤 서버가 따로 만들어(EVT-08) 늦을 수 있다. 생기기 전에는(onReceipt null) 「영수증 보기」 없이 「약속 상세로」를 a7(2308:1718)처럼
// 폭 전체 주 버튼 하나로 그리고, 카드의 「영수증이 나왔어요」 줄도 뺀다(글은 domain repayDoneView). 다시 읽기는 hooks/useRepayFlow.
// 보낸 돈, 보낸 시각, 거래번호는 완료된 송금(API-TR-05), 남은 돈과 다음 회차는 완료 뒤 새로 읽은 회차다. 새 값이 오기 전에는 「남은 돈」 판을 그리지 않는다.
// 말풍선 큰 문장은 나눈 회차면 F6a 글 「3만원 보냈어요!⏎2-2회차 다 갚았어요」, 나누지 않은 회차면 피그마 F6g s4 글 「2회차 10만원⏎다 갚았어요」(2339:344) 그대로다.

import { View } from 'react-native';

import type { DetailCardView } from '@/domain/contractDetail';
import type { RepayDoneView } from '@/domain/repay';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';

import { PeerHeader } from '../../../contract/shared/parts/PeerHeader';
import { styles } from './F6aRepay.styles';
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

type Props = {
  title: string;
  view: RepayDoneView;
  remain: RepayRemain | null;
  peerName: string | null;
  /** 「영수증 보기」. 영수증이 아직 없으면 null(버튼을 그리지 않는다) */
  onReceipt: (() => void) | null;
  onDetail: () => void;
};

export function S4Done({ title, view, remain, peerName, onReceipt, onDetail }: Props) {
  const footer = onReceipt ? (
    <View style={styles.buttons}>
      <View style={styles.detailButton}>
        <Button kind="white" compact label="약속 상세로" onPress={onDetail} />
      </View>
      <View style={styles.mainButton}>
        <Button label="영수증 보기" onPress={onReceipt} />
      </View>
    </View>
  ) : (
    <Button label="약속 상세로" onPress={onDetail} />
  );
  return (
    <Page title={title} footer={footer} onBack={onDetail}>
      <View style={styles.content}>
        <BubbleHeader lead={{ kind: 'note', text: view.bubble.lead }} title={view.bubble.title} otter="handsUp" otterSide="right" otterCrop={HANDS_UP_CROP} />
        <View style={styles.plates}>
          <StepCard header={{ index: 4, total: 5, title: '다 갚았어요' }}>
            <SentMoneyCard view={view} />
          </StepCard>
          {remain ? (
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
