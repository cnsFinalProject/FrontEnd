// F1b s2 약관 동의 판(2 / 5), 주인 탁유진
// 피그마 1208 F1b 새 판 1648:90 s2: 「약관에 동의해 주세요」, 「모두 동의해요」 줄, 약관 줄마다 「필수」 배지와 「›」(F1m 원문).
// 「개인정보 수집과 이용」 줄 아래에 모으는 것, 쓰는 곳, 보관, 상대에게 보이는 것 요약 상자.
// 약관 목록은 서버(API-USR-03)가 준다. 필수 3개(12.18 결정: 기능명세 v0.21, API 명세 v0.6, 피그마와 같게).

import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { SIGNUP_STEP_TITLE } from '@/domain/signup';
import type { Terms } from '@/types';
import { Button } from '@/ui/Button';
import { CheckMark } from '@/ui/Marks';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { styles } from './SignupParts.styles';

/** 개인정보 요약 상자를 붙일 약관 종류(목업 code, 실제 값은 백엔드와 맞춤, src/api/MISSING.md) */
export const PRIVACY_TERMS_CODE = 'PRIVACY';

const PRIVACY_SUMMARY: readonly { key: string; value: string }[] = [
  { key: '모으는 것', value: '이름, 생년월일, 휴대폰 번호, 계좌' },
  { key: '쓰는 곳', value: '본인 확인, 약속 기록, 갚은 돈 확인' },
  { key: '보관', value: '서명본은 10년,\n나머지는 탈퇴 때 지움' },
];

type Props = {
  terms: Terms[] | undefined;
  loading: boolean;
  failed: boolean;
  onReload: () => void;
  agreed: ReadonlySet<string>;
  onToggle: (termsId: string) => void;
  onToggleAll: () => void;
  onOpen: (terms: Terms) => void;
  disabled: boolean;
};

function Box({ on }: { on: boolean }) {
  return <View style={[styles.box, on && styles.boxOn]}>{on ? <CheckMark size={size.checkIcon} color={colors.surface} /> : null}</View>;
}

export function TermsStep({ terms, loading, failed, onReload, agreed, onToggle, onToggleAll, onOpen, disabled }: Props) {
  const allOn = (terms ?? []).length > 0 && (terms ?? []).every((item) => agreed.has(item.termsId));
  return (
    <StepCard header={{ index: 2, total: 5, title: SIGNUP_STEP_TITLE.terms }} title="약관에 동의해 주세요">
      {loading ? <ActivityIndicator color={colors.action} accessibilityLabel="약관을 불러오는 중" /> : null}
      {failed ? (
        <View style={styles.tile}>
          <Text style={styles.tileText}>약관을 불러오지 못했어요.</Text>
          <Button label="다시 불러오기" kind="white" onPress={onReload} />
        </View>
      ) : null}
      {terms ? (
        <View style={styles.tile}>
          <Pressable
            onPress={onToggleAll}
            disabled={disabled}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: allOn, disabled }}
            style={({ pressed }) => [styles.allRow, pressed && styles.pressed]}
          >
            <Box on={allOn} />
            <Text style={styles.allText}>모두 동의해요</Text>
          </Pressable>
          {terms.map((item) => {
            const on = agreed.has(item.termsId);
            return (
              <View key={item.termsId}>
                <View style={styles.termsRow}>
                  <Pressable
                    onPress={() => onToggle(item.termsId)}
                    disabled={disabled}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${item.required ? '필수, ' : ''}${item.title}`}
                    accessibilityState={{ checked: on, disabled }}
                    style={({ pressed }) => [styles.termsCheck, pressed && styles.pressed]}
                  >
                    <Box on={on} />
                    {item.required ? (
                      <View style={styles.requiredBadge}>
                        <Text style={styles.requiredText}>필수</Text>
                      </View>
                    ) : null}
                    <Text style={styles.termsTitle}>{item.title}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onOpen(item)}
                    accessibilityRole="link"
                    accessibilityLabel={`${item.title} 원문 보기`}
                    hitSlop={8}
                    style={({ pressed }) => [styles.chevronButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.chevron}>›</Text>
                  </Pressable>
                </View>
                {item.code === PRIVACY_TERMS_CODE ? (
                  <View style={styles.summary}>
                    {PRIVACY_SUMMARY.map(({ key, value }) => (
                      <View key={key} style={styles.summaryRow}>
                        <Text style={styles.summaryKey}>{key}</Text>
                        <Text style={styles.summaryValue}>{value}</Text>
                      </View>
                    ))}
                    <Text style={styles.summaryNote}>{'약속 상대에게는 이름, 휴대폰 뒤 4자리,\n서명본의 실명과 서명만 보여요'}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </StepCard>
  );
}
