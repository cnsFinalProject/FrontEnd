// F5a 받을 약속 상세, 피그마 1208 프론트 12.18 판 2204:23(화면 2204:24), 빌려준 사람 화면, 주인 탁유진
// s1 약속 상세: 머리 말풍선 「하린님과의 약속 / 받을 돈이 13만원 남았어요」, 판(상태 타일, 약속 카드, 다음 받을 날, 회차 원장, 차용증),
// 아래 고정 「일정 바꾸자고 하기」 → 7f. 회차 「영수증 ›」 → 영수증(s2~s4 = /contract/[id]/receipt/[no]), 차용증 「보기 ›」 → F4n.
// 상태: b1 연체(말풍선과 날짜, 상대가 갚을 날을 알렸으면 그 날과 내 답 타일 「보기 ›」 → F8d. 재촉 버튼 없음. 알림을 못 읽었으면 「다시 불러오기」), b2 보낸 변경 요청 답 기다림(버튼 흐림 + 이유), b3 갚기 확인 중(버튼 흐림 + 이유).
// 남은 돈, 회차, 연체 일수, 남은 변경 횟수는 서버 값 그대로다. 예외 a1, a2 는 DetailFallback.

import { Text, View } from 'react-native';

import { changeBlockReason } from '@/domain/contractDetail';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import type { RoleScreenProps } from '@/ui/RoleRoute';
import { roleText } from '@/ui/roleText';

import { DetailFallback } from '../shared/DetailFallback';
import { useDetailData } from '../shared/hooks/useDetailData';
import { useDetailLinks } from '../shared/hooks/useDetailLinks';
import { DetailPlate } from '../shared/parts/DetailPlate';
import { styles } from './F5aLenderDetail.styles';

const TITLE = roleText.lender.detailTitle;

export function F5aLenderDetail({ contract }: RoleScreenProps) {
  const data = useDetailData(contract);
  const links = useDetailLinks(contract.contractId);
  const { view, installments, blocked } = data;
  // 볼 수 없음(403, 404)이 먼저: 예전 data 로 그리지 않는다
  if (blocked || !view) {
    return (
      <DetailFallback
        title={TITLE}
        error={installments.isError ? installments.error : null}
        onRetry={() => void installments.refetch()}
        retrying={installments.isFetching}
      />
    );
  }

  const reason = changeBlockReason({
    role: 'lender',
    peerName: data.peerName,
    confirming: data.confirming,
    change: contract.pendingChange,
    limits: contract.changeLimits,
  });
  const footer = (
    <View style={styles.footer}>
      {reason ? <Text style={styles.reason}>{reason}</Text> : null}
      <Button label="일정 바꾸자고 하기" onPress={links.change} faded={reason !== null} accessibilityHint={reason ?? undefined} />
    </View>
  );

  return (
    <Page title={TITLE} footer={footer} onBack={links.back}>
      <View style={styles.content}>
        <BubbleHeader
          lead={{ kind: 'note', text: `${data.peer}과의 약속` }}
          title={view.headline}
          otter={view.late ? 'scratchSweat' : 'glassesRead'}
          otterSide="right"
        />
        <DetailPlate role="lender" peerName={data.peerName} view={view} links={links} notesRetry={data.notesRetry} />
      </View>
    </Page>
  );
}
