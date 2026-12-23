// F5b 갚은 돈이 들어옴(나눈 회차면 F6e 같은 틀), 빌려준 사람 화면, 주인 탁유진
// 피그마 1208 프론트 12.19 F5b 2235:1251(화면 2235:1254), 12.20 F6e 2321:40(화면 2321:43, F5b 틀 그대로).
// 앱바 「상환」, 머리 말풍선 「하린님과의 약속 / 2-1회차 7만원이⏎들어왔어요」(금액만 올리브, 지갑 안은 수달),
// 판 「받은 돈」(이번에 받은 돈 카드 + 영수증 줄 「영수증 보기 ›」), 판 「남은 돈」(약속 카드 + 다음 받을 날),
// 아래 고정 흰 「약속 보기」 124 + 사이 10 + 주 「홈으로」 216.
// 나눈 회차가 있는 약속(F6e)은 막대 아래 회차 금액과, 다음 회차가 나눈 회차면 다음 받을 날 아래 한 줄을 더한다.
// 피그마 F6e 의 단계 배지 「1」, 「1 / 2」와 구역 2 「2-1회차 영수증」은 그리지 않는다(영수증은 「영수증 보기 ›」로 F6f 화면을 연다).
// 감사 인사, 재촉, 입금 기록 고치기, 이자와 지연손해금 줄, 계좌번호는 없다(12.07, 기능명세 1174).
// 상태: 불러오는 중은 빈 틀, a1 불러오지 못함, a2 볼 수 없음(DetailFallback). 회차나 문서 목록 다시 읽기가 볼 수 없음(403, 404)으로
// 실패하면 예전 data 가 남아 있어도 a2 를 먼저 보인다. 영수증이 아직 없으면 영수증 줄 없이 그리고 3초마다 다시 읽는다(10번까지).
// 회차는 들어올 때마다 새로 읽고, 그 전에는 옛 캐시로 그리거나 약속 상세로 보내지 않는다(빈 틀, 실패면 a1, hooks/useMoneyInData).
// 나눈 약속의 마지막 회차를 받아 완납을 기다리며 약속을 다시 읽는 동안은 주 버튼을 처리 중으로 둔다(완납이 되면 「완납 확인서 보기」,
// 다시 읽기가 한도에 닿거나 실패하면 「홈으로」, 13번).
// 머리 수달은 지갑 수달을 칸 122×120 에 잘라 그린다(BubbleHeader otterCrop, F5b 2235:1274, F6e 2321:63 CROP).
// 빌린 사람, 상환 전 약속, 다 받은 회차가 없는 약속은 약속 상세 주소로 바꿔 간다(그 주소가 맞는 화면을 고른다).
// 마지막 회차를 받아 약속이 완납(COMPLETED, 서버 값)이고 회차가 2개 이상이면 주 버튼이 「홈으로」 대신 「완납 확인서 보기」(→ F9c 완납,
// 13번 결정 2 가안 글)다. 한 번에 받는 약속은 그대로 「홈으로」(F9c 를 거치지 않음).

import { router, useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { useContract } from '@/api/contract';
import { awaitsPaidOff, showsPaidOff } from '@/domain/closed';
import { moneyInShown } from '@/domain/moneyIn';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { RoleRoute, type RoleFallbackProps, type RoleScreenProps } from '@/ui/RoleRoute';
import { StepCard } from '@/ui/StepCard';
import { size } from '@/ui/theme';

import { DetailFallback } from '../../contract/shared/DetailFallback';
import { useDetailLinks } from '../../contract/shared/hooks/useDetailLinks';
import { LinkTile } from '../../contract/shared/parts/LinkTile';
import { NextDueTile } from '../../contract/shared/parts/NextDueTile';
import { PeerHeader } from '../../contract/shared/parts/PeerHeader';
import { styles } from './F5bMoneyIn.styles';
import { useMoneyInData } from './hooks/useMoneyInData';
import { MoneyInCard } from './parts/MoneyInCard';

/** 앱바 제목(F5b 2235:1270, F6e 2321:59) */
const TITLE = '상환';

/** 머리 수달: 지갑 수달(원본 298×360)의 왼쪽 위만 칸 122×120 에(F5b 2235:1274, F6e 2321:63 CROP [[0.8133,0,0],[0,0.6622,0]]) */
const OTTER_CROP = { width: size.otterCropWidth, height: size.otterCropHeight, imageWidth: size.otterCropImage } as const;

const detailHref = (contractId: number) => ({ pathname: '/contract/[id]', params: { id: String(contractId) } }) as const;

/** 불러오는 중, 실패, 볼 수 없음: 들어옴 빈 틀 + a1, a2 */
function Fallback(props: RoleFallbackProps) {
  return <DetailFallback {...props} title={TITLE} frame="moneyIn" />;
}

/** 이 화면을 그리지 않는 약속: 빈 틀을 그리며 약속 상세 주소로 바꿔 간다. 보일 때만, 한 번 */
function ToDetail({ contractId }: { contractId: number }) {
  const focused = useIsFocused();
  useEffect(() => {
    if (focused) router.replace(detailHref(contractId));
  }, [focused, contractId]);
  return <Fallback error={null} onRetry={() => undefined} retrying={false} />;
}

/** 빌린 사람이 이 주소를 열면 약속 상세(F5c)로 */
function BorrowerToDetail({ contract }: RoleScreenProps) {
  return <ToDetail contractId={contract.contractId} />;
}

/** 빌려준 사람: 상환 중이거나 마지막 회차를 받아 끝난 약속만 그린다 */
function LenderMoneyIn({ contract }: RoleScreenProps) {
  if (!moneyInShown(contract.status)) return <ToDetail contractId={contract.contractId} />;
  return <MoneyInScreen contract={contract} />;
}

function MoneyInScreen({ contract }: RoleScreenProps) {
  const go = useNavigateOnce();
  const links = useDetailLinks(contract.contractId);
  const data = useMoneyInData(contract);
  const { view, installments, receipt } = data;

  // 볼 수 없음(403, 404)이 먼저: 예전 data 로 그리지 않는다
  if (data.blocked) return <Fallback error={data.blocked} onRetry={() => void installments.refetch()} retrying={installments.isFetching} />;
  if (data.nothingPaid) return <ToDetail contractId={contract.contractId} />;
  if (!view) {
    return (
      <Fallback error={installments.isError ? installments.error : null} onRetry={() => void installments.refetch()} retrying={installments.isFetching} />
    );
  }

  const href = detailHref(contract.contractId);
  // 앱바 뒤로: 연 화면으로 돌아가고, 알림이나 주소로 바로 들어왔으면 그 약속 상세로(F6f 와 같다)
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(href);
  };
  // 「약속 보기」: 스택에 그 약속 상세가 있으면 그리로 돌아가고, 없으면 상세를 연다(F5a s1)
  const toDetail = () => go(() => router.dismissTo(href));
  // 「홈으로」: 홈까지 쌓인 화면을 닫는다
  const toHome = () => go(() => router.dismissTo('/(tabs)/home'));
  // 완납된 나눈 약속: 「완납 확인서 보기」(13번 결정 2)
  const paidOff = showsPaidOff(contract.status, installments.data?.installments);
  // 마지막 회차를 받아 완납을 기다리는 동안은 주 버튼을 처리 중으로(「홈으로」가 누르는 순간 「완납 확인서 보기」로 바뀌지 않게).
  // 다시 읽기가 한도에 닿거나 실패하면 지금 버튼 「홈으로」
  const paidOffWaiting = !paidOff && awaitsPaidOff(data.completeWaiting, installments.data?.installments);

  const footer = (
    <View style={styles.buttons}>
      <View style={styles.detailButton}>
        <Button kind="white" compact label="약속 보기" onPress={toDetail} />
      </View>
      <View style={styles.homeButton}>
        {paidOff || paidOffWaiting ? (
          <Button label="완납 확인서 보기" onPress={paidOff ? links.paidOff : () => undefined} busy={paidOffWaiting} />
        ) : (
          <Button label="홈으로" onPress={toHome} />
        )}
      </View>
    </View>
  );

  return (
    <Page title={TITLE} footer={footer} onBack={goBack}>
      <View style={styles.content}>
        <BubbleHeader
          lead={{ kind: 'note', text: `${data.peer}과의 약속` }}
          title={view.money.title}
          accent={view.money.amount}
          otter="wallet"
          otterSide="right"
          otterCrop={OTTER_CROP}
        />
        <View style={styles.plates}>
          <StepCard header={{ title: '받은 돈' }}>
            <MoneyInCard view={view.money} />
            {receipt ? (
              <LinkTile
                icon="document"
                title="영수증"
                code={receipt.docNo}
                action="영수증 보기 ›"
                actionLabel="영수증 보기"
                onPress={() => links.receipt(view.money.label)}
              />
            ) : null}
          </StepCard>
          <StepCard header={{ title: '남은 돈' }}>
            <PeerHeader role="lender" peerName={data.peerName} card={view.card} barNotes={view.barNotes} />
            {view.next ? <NextDueTile role="lender" next={view.next} note={view.splitNote} /> : null}
          </StepCard>
        </View>
      </View>
    </Page>
  );
}

/**
 * 주소 /contract/[id]/received 의 화면. 약속(API-CTR-02)을 읽어 빌려준 사람이면 이 화면, 빌린 사람이면 약속 상세로.
 * 인터넷이 끊겨도 읽기를 시작해 실패 안내(a1)까지 간다(networkMode always)
 */
export function F5bMoneyIn({ contractId }: { contractId: number | undefined }) {
  const query = useContract(contractId, { networkMode: 'always' });
  return <RoleRoute query={query} lender={LenderMoneyIn} borrower={BorrowerToDetail} fallback={Fallback} />;
}
