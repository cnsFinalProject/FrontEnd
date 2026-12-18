// F10f s1 탈퇴 안내(1 / 4), 주인 탁유진
// 진행 중인 약속(API-CTR-01 ACTIVE)이 있으면 「지금은 탈퇴할 수 없어요」 + 약속 줄 + 꺼진 「탈퇴하기」.
// 0건이면 「이제 탈퇴할 수 있어요」 + 「진행 중인 약속 0건」 + 「확인」(→ a1), 「그대로 쓰기」(→ F10a). 피그마 1649:1370 「다른 상태」.
// 목록을 못 읽으면 탈퇴를 잠그고 다시 불러오게 한다(모르는 채로 막지도 열지도 않는다).

import { ActivityIndicator, Text, View } from 'react-native';

import type { WithdrawGuide } from '@/domain/accountManage';
import type { HomeCardView } from '@/domain/homeCards';
import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';
import { colors } from '@/ui/theme';

import { styles } from './F10fWithdraw.styles';
import { BlockingRow } from './parts/BlockingRow';

type Props = {
  guide: WithdrawGuide;
  views: readonly HomeCardView[];
  onOpen: (view: HomeCardView) => void;
  onReload: () => void;
  onConfirm: () => void;
  onKeep: () => void;
};

const HEADER = { index: 1, total: 4, title: '탈퇴 안내' };

export function S1Guide({ guide, views, onOpen, onReload, onConfirm, onKeep }: Props) {
  if (guide === 'open') {
    return (
      <StepCard header={HEADER} title="이제 탈퇴할 수 있어요">
        <View style={styles.tile}>
          <View style={styles.line}>
            <Text style={styles.lineKey}>진행 중인 약속</Text>
            <Text style={styles.countValue}>0건</Text>
          </View>
        </View>
        <View style={styles.stack}>
          <Button label="확인" onPress={onConfirm} />
          <Button kind="white" label="그대로 쓰기" onPress={onKeep} />
        </View>
      </StepCard>
    );
  }
  return (
    <StepCard header={HEADER} title={guide === 'blocked' ? '지금은 탈퇴할 수 없어요' : undefined}>
      {guide === 'loading' ? (
        <ActivityIndicator color={colors.action} accessibilityLabel="진행 중인 약속을 불러오는 중" style={styles.loading} />
      ) : guide === 'error' ? (
        <View style={styles.message}>
          <Text style={styles.messageText}>진행 중인 약속을 불러오지 못했어요</Text>
          <Button kind="text" label="다시 불러오기" onPress={onReload} />
        </View>
      ) : (
        <>
          <View style={styles.tile}>
            {views.map((view, at) => (
              <View key={view.contractId}>
                {at > 0 ? <View style={styles.divider} /> : null}
                <BlockingRow view={view} onPress={() => onOpen(view)} />
              </View>
            ))}
          </View>
          <Text style={styles.note}>약속을 모두 끝내면 탈퇴할 수 있어요</Text>
        </>
      )}
      <Button label="탈퇴하기" onPress={onConfirm} disabled />
    </StepCard>
  );
}
