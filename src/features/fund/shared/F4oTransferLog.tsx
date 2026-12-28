// F4o 송금 기록(두 사람), 피그마 1208 F4o 1258:15689(판 2024:25, 확인 중 2024:45, 다시 보냄 2024:122), 주인 진성민(4.4.11)
// 주소 /contract/[id]/fund/transfers. 돈 보내기(F4f) s4 「보낸 기록 보기」와 차용증 보기(F4n) 「송금 기록 ›」에서 온다. 기능명세 F-TR-02, API-TR-06.
// 보기만 한다: 진행바, 알림창, 아래 버튼이 없다. 결과를 모르는 송금은 확인 중으로만 말하고 5초마다 다시 읽는다. 계좌번호는 보이지 않는다.
// 빌린 사람 화면은 피그마에 없어 같은 판을 받는 사람 말로 그린다(docs/frontend.md 「송금 기록」).

import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { apiError } from '@/api/client';
import { contractKeys, useContract } from '@/api/contract';
import { fundKeys, useContractTransfers } from '@/api/fund';
import { peerCall } from '@/domain/contractDetail';
import { type LogStep, type LogTile, transferLogView } from '@/domain/transferLog';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Card } from '@/ui/Card';
import { CheckMark, CrossMark, DotsMark } from '@/ui/Marks';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { DetailFallback } from '../../contract/shared/DetailFallback';
import { useSeenRead } from '../../done/shared/hooks/useSeenRead';
import { styles } from './F4oTransferLog.styles';

export const TRANSFER_LOG_TITLE = '송금 기록';
const BAD_ADDRESS = apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);

/** 단계 하나: 원과 아래로 이어지는 줄기, 글. 다음 단계가 확인 중이면 줄기는 노랑 점선 */
function Step({ step, next }: { step: LogStep; next: LogStep | undefined }) {
  const { mark, title, sub } = step;
  return (
    <View style={styles.step} accessible accessibilityLabel={[title, sub].filter(Boolean).join(', ')}>
      <View style={styles.rail}>
        <View style={[styles.circle, styles[`circle_${mark}`]]}>
          {mark === 'wait' ? (
            <DotsMark size={size.checkIcon} color={colors.dueBadgeText} />
          ) : mark === 'no' ? (
            <CrossMark size={size.checkIcon} color={colors.muted} />
          ) : (
            <CheckMark size={size.checkIcon} color={mark === 'done' ? colors.surface : colors.muted} />
          )}
        </View>
        {next?.mark === 'wait' ? (
          <View style={styles.dots}>
            <View style={styles.dot} />
            <View style={styles.dot} />
            <View style={styles.dot} />
          </View>
        ) : next ? (
          <View style={styles.stem} />
        ) : null}
      </View>
      <View style={[styles.stepText, next && styles.stepGap]}>
        <Text style={[styles.stepTitle, mark === 'wait' && styles.stepWait, (mark === 'no' || mark === 'back') && styles.stepQuiet, keepAll]} {...hangulWord}>
          {title}
        </Text>
        {sub ? (
          <Text style={[styles.stepSub, keepAll]} {...hangulWord}>
            {sub}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function Tile({ tile }: { tile: LogTile }) {
  return (
    <Card padded>
      <View style={styles.head} accessible accessibilityLabel={[tile.label, tile.amount, tile.badge.text].join(', ')}>
        <View style={styles.money}>
          <Text style={styles.label}>{tile.label}</Text>
          <Text style={[styles.amount, tile.strike && styles.amountStrike]}>{tile.amount}</Text>
        </View>
        <View style={[styles.badge, styles[`badge_${tile.badge.tone}`]]}>
          {tile.badge.tone === 'ok' ? <CheckMark size={size.sumCheck} color={colors.labelStrong} /> : null}
          <Text style={[styles.badgeText, styles[`badgeText_${tile.badge.tone}`]]}>{tile.badge.text}</Text>
        </View>
      </View>
      {tile.steps.map((step, index) => (
        <Step key={step.title} step={step} next={tile.steps[index + 1]} />
      ))}
    </Card>
  );
}

export function F4oTransferLog({ contractId }: { contractId: number | undefined }) {
  const router = useRouter();
  const go = useNavigateOnce();
  const contract = useContract(contractId);
  const log = useContractTransfers(contractId);
  const back = () =>
    go(() => {
      if (router.canGoBack()) router.back();
      else if (contractId === undefined) router.dismissTo('/(tabs)/home');
      else router.replace({ pathname: '/contract/[id]', params: { id: String(contractId) } });
    });

  const reads = [contract, log];
  // 볼 수 없음(403, 404)이 한 번 오면 그 뒤 통신 오류로 끝나도 새로 읽힐 때까지 예전 값을 그리지 않는다(FundRoute, F4n 과 같음)
  const seenContract = useSeenRead(contract, contractKeys.detail(contractId ?? 0));
  const seenLog = useSeenRead(log, fundKeys.transfers(contractId ?? 0));
  const denied = seenContract.denied ?? seenLog.denied;
  if (contractId === undefined || denied || !contract.data || !log.data) {
    const failed = reads.find((read) => read.isError && read.data === undefined)?.error;
    return (
      <DetailFallback
        title={TRANSFER_LOG_TITLE}
        error={contractId === undefined ? BAD_ADDRESS : (denied ?? failed ?? null)}
        onRetry={() => reads.forEach((read) => read.isError && void read.refetch())}
        retrying={reads.some((read) => read.isFetching)}
        onBack={back}
      />
    );
  }

  const { peer, myRole, contractNo } = contract.data;
  const view = transferLogView(log.data.items, { mine: myRole, call: peerCall(peer?.name) });
  return (
    <Page title={TRANSFER_LOG_TITLE} onBack={back}>
      <View style={styles.bubble}>
        <BubbleHeader
          otter="peek"
          lead={peer ? { kind: 'person', name: peer.name, text: '님과의 약속' } : undefined}
          title={view.title}
          foot={contractNo ? `차용증 ${contractNo}` : null}
        />
      </View>
      {view.tiles.length > 0 ? (
        <View style={styles.plate}>
          <StepCard>
            {view.tiles.map((tile) => (
              <Tile key={tile.key} tile={tile} />
            ))}
          </StepCard>
        </View>
      ) : null}
      {view.waiting ? (
        <Text style={[styles.note, keepAll]} {...hangulWord}>
          {log.isError ? '새로 확인하지 못했어요. 곧 다시 확인할게요' : '결과가 나오면 알려 드려요'}
        </Text>
      ) : null}
    </Page>
  );
}
