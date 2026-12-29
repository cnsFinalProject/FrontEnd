// F8b s2 방법 고르기, 피그마 12.20 F8b 2342:212(2 / 4), b1 2342:559, b3 2342:642, b4 2346:49, 주인 탁유진(12번)
// 머리 글 「2회차 10만원, 연체 1일째 / 어떻게 할까요?」 → 판 「방법 고르기」: 지금 갚기, 회차 나누기 요청, 날짜 미루기 요청, 상환 일정 도우미(AI 도우미), 갚을 날 남기기
// → 안내 「2회차를 다 갚거나 새 일정이 정해지면 연체가 풀려요」. 아래 고정 「2회차 10만원 갚기」.
// 막힘(12-22 총괄 결정 2): 갚기 확인 중(b3)이면 지금 갚기, 나누기, 미루기와 아래 갚기 버튼을 흐리게 + 첫 타일 위에 이유 한 줄.
// 답 기다리는 변경 요청(b1), 변경 3번 다 씀(b4)이면 나누기, 미루기를 흐리게 + 첫 타일과 둘째 타일 사이에 이유 한 줄(피그마 자리).
// 지금 갚기와 아래 갚기 버튼은 서버 payable 이 아니면 흐리게.

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import type { OptionKey, OptionView } from '@/domain/overdue';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';

import { styles } from '../../shared/overdue.styles';
import { OptionTile } from './parts/OptionTile';

type Props = {
  title: string;
  stepCount: number;
  lead: string;
  options: OptionView[];
  /** 갚기 확인 중 이유(b3). 있으면 첫 타일 위 */
  confirmingReason: string | null;
  /** 일정 바꾸기를 못 누르는 이유(b1, b4, b3) */
  changeReason: string | null;
  /** 서버가 지금 갚을 수 있다고 함 */
  payable: boolean;
  clearNote: string;
  payLabel: string;
  onOption: (key: OptionKey) => void;
  onBack: () => void;
};

const CHANGE_KEYS: ReadonlySet<OptionKey> = new Set(['split', 'postpone']);

export function S2Choose({ title, stepCount, lead, options, confirmingReason, changeReason, payable, clearNote, payLabel, onOption, onBack }: Props) {
  const payFaded = !payable || Boolean(confirmingReason);
  const footer = (
    <View style={styles.footer}>
      {confirmingReason ? <Text style={styles.footerReason}>{confirmingReason}</Text> : null}
      <Button label={payLabel} onPress={() => onOption('pay')} faded={payFaded} />
    </View>
  );
  const tiles: ReactNode[] = [];
  options.forEach((option, index) => {
    // b1, b4 이유 줄은 첫 타일 다음(나누기 위). 갚기 확인 중이면 위 한 줄이 모두 말한다
    if (index === 1 && changeReason && !confirmingReason) {
      tiles.push(
        <Text key="change-reason" style={styles.reason}>
          {changeReason}
        </Text>,
      );
    }
    const faded = option.key === 'pay' ? payFaded : CHANGE_KEYS.has(option.key) ? Boolean(changeReason) : false;
    tiles.push(<OptionTile key={option.key} view={option} faded={faded} onPress={() => onOption(option.key)} />);
  });
  return (
    <Page title={title} onBack={onBack} footer={footer}>
      <View style={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.headingLead}>{lead}</Text>
          <Text style={styles.headingTitle} accessibilityRole="header">
            어떻게 할까요?
          </Text>
        </View>
        <StepCard header={{ index: 2, total: stepCount, title: '방법 고르기' }}>
          {confirmingReason ? <Text style={styles.reason}>{confirmingReason}</Text> : null}
          {tiles}
          <Text style={styles.plateNote}>{clearNote}</Text>
        </StepCard>
      </View>
    </Page>
  );
}
