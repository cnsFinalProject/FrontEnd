// F1c 「은행 연결 동의」 타일(오픈뱅킹 조회, 출금이체 2개), 주인 탁유진
// 피그마 1208 F1c 새 판 1648:492: 머리 「은행 연결 동의」 + 오른쪽 「모두 동의」, 줄마다 상자 + 이름 + 한 줄 설명 + 「›」.
// 상자를 누르면 동의를 켜고 끈다. 줄의 나머지(이름, 「›」)를 누르면 F1m 원문(피그마 「줄 전체 눌러 원문 보기」).
// 약관 이름은 서버 값(API-USR-03 scope=OPENBANKING), 한 줄 설명은 피그마 글(code 로 고름, 모르는 code 면 설명 없음).

import { Pressable, Text, View } from 'react-native';

import type { Terms } from '@/types';
import { CheckMark } from '@/ui/Marks';
import { colors, size } from '@/ui/theme';

import { styles } from './SignupFinishParts.styles';

const SUBTITLE: Record<string, string> = {
  OPENBANKING_INQUIRY: '이름과 잔액만 확인해요',
  OPENBANKING_WITHDRAW: '약속한 돈만 보내요',
};

type Props = {
  items: readonly Terms[];
  agreed: ReadonlySet<string>;
  onToggle: (termsId: string) => void;
  onToggleAll: () => void;
  onOpen: (item: Terms) => void;
  disabled?: boolean;
};

function Box({ on }: { on: boolean }) {
  return <View style={[styles.box, on && styles.boxOn]}>{on ? <CheckMark size={size.checkIcon - 1} color={colors.surface} /> : null}</View>;
}

export function BankConsentTile({ items, agreed, onToggle, onToggleAll, onOpen, disabled }: Props) {
  const all = items.length > 0 && items.every((item) => agreed.has(item.termsId));
  return (
    <View style={styles.consent}>
      <View style={styles.consentHead}>
        <Text style={styles.consentTitle} accessibilityRole="header">
          은행 연결 동의
        </Text>
        <Pressable
          onPress={onToggleAll}
          disabled={disabled}
          accessibilityRole="checkbox"
          aria-checked={all}
          accessibilityLabel="모두 동의"
          style={({ pressed }) => [styles.allRow, pressed && styles.pressed]}
        >
          <Box on={all} />
          <Text style={styles.allText}>모두 동의</Text>
        </Pressable>
      </View>
      {items.map((item) => {
        const on = agreed.has(item.termsId);
        const sub = SUBTITLE[item.code];
        return (
          <View key={item.termsId} style={styles.row}>
            <Pressable
              onPress={() => onToggle(item.termsId)}
              disabled={disabled}
              accessibilityRole="checkbox"
              aria-checked={on}
              accessibilityLabel={`${item.title} 동의`}
              hitSlop={4}
              style={({ pressed }) => [styles.boxButton, pressed && styles.pressed]}
            >
              <Box on={on} />
            </Pressable>
            <Pressable
              onPress={() => onOpen(item)}
              accessibilityRole="link"
              accessibilityLabel={`${item.title} 원문 보기`}
              style={({ pressed }) => [styles.rowText, pressed && styles.pressed]}
            >
              <View style={styles.rowWords}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
              </View>
              <Text style={styles.chevron} aria-hidden>
                ›
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
