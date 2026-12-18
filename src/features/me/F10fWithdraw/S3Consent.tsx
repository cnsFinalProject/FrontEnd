// F10f s3 보관 동의(3 / 4): 보관하는 것, 보관 기간, 바로 지우는 것 + 동의 체크 → 「동의하고 탈퇴하기」(API-USR-22). 주인 탁유진
// 보관 기간 「서명본은 10년」은 피그마 값이고 근거는 팀 확인 중이다(domain/accountManage.ts RETENTION_YEARS 한 곳에서 바꾼다).

import { Text, View } from 'react-native';

import { RETENTION_ROWS } from '@/domain/accountManage';
import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';

import { styles } from './F10fWithdraw.styles';
import { ConsentCheck } from './parts/ConsentCheck';

type Props = { agreed: boolean; onToggle: () => void; busy: boolean; onWithdraw: () => void };

export function S3Consent({ agreed, onToggle, busy, onWithdraw }: Props) {
  return (
    <StepCard header={{ index: 3, total: 4, title: '보관 동의' }}>
      <View style={[styles.tile, styles.creamTile]}>
        {RETENTION_ROWS.map(({ key, value }, at) => (
          <View key={key}>
            {at > 0 ? <View style={[styles.divider, styles.creamDivider]} /> : null}
            <View style={styles.line}>
              <Text style={styles.lineKey}>{key}</Text>
              <Text style={styles.lineValue}>{value}</Text>
            </View>
          </View>
        ))}
      </View>
      <ConsentCheck checked={agreed} onToggle={onToggle} disabled={busy} label="맺은 차용증은 상대를 위해 보관돼요, 동의해요" />
      <Button label="동의하고 탈퇴하기" onPress={onWithdraw} disabled={!agreed} busy={busy} />
    </StepCard>
  );
}
