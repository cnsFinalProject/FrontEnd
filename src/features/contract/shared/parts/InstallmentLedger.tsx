// 회차 원장 타일: 회차마다 세로 막대, 회차 이름과 날짜, 금액, 오른쪽 배지(「영수증 ›」, 「이번 차례」, 「예정」, 「확인 중」), 주인 탁유진
// 피그마 12.18 F5a 2204:85(빌려준 사람), 12.19 F5c 2243:1618(빌린 사람), 연체 F5a b1 2204:497, 확인 중 F5a b3 2204:590.
// 줄 글과 배지는 domain(ledgerRows)이 정한다. 「영수증 ›」 만 누를 수 있고 영수증 화면(/contract/[id]/receipt/[no])으로 간다.
// 연체 회차는 날짜만 빨강(디자인 규칙 3.6). 빌린 사람은 피그마 F5c b2 대로 원장 날짜를 칠하지 않는다(row.late, 12-21 결정).
// 날짜 줄(「1/31 다 받음」)은 좁은 화면에서 낱말 중간이 아니라 낱말 사이에서 줄을 바꾼다(keepAll, hangulWord). 390 폭은 피그마 그대로 한 줄.

import { Fragment } from 'react';
import { Text, View } from 'react-native';

import { LEDGER_BADGE_TEXT, type LedgerBadge, type LedgerRow } from '@/domain/contractDetail';
import { Badge, type BadgeTone } from '@/ui/Badge';
import { DashedLine } from '@/ui/DashedLine';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { styles } from './InstallmentLedger.styles';

type Props = { rows: readonly LedgerRow[]; onReceipt: (row: LedgerRow) => void };

const BADGE_TONE: Record<LedgerBadge, BadgeTone> = { receipt: 'soft', current: 'due', planned: 'quiet', confirming: 'due' };

export function InstallmentLedger({ rows, onReceipt }: Props) {
  return (
    <View style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        회차 원장
      </Text>
      <View>
        {rows.map((row, index) => (
          <Fragment key={row.installmentId}>
            {index > 0 ? <DashedLine /> : null}
            <View style={styles.row}>
              <View style={styles.main} accessible accessibilityLabel={row.accessibilityLabel}>
                <View style={[styles.bar, row.state === 'current' && styles.barCurrent]}>
                  {row.state === 'paid' ? <View style={styles.fill} /> : null}
                </View>
                <View style={styles.names}>
                  <Text style={styles.name}>{row.name}</Text>
                  <Text style={[styles.sub, keepAll]} {...hangulWord}>
                    <Text style={row.late ? styles.late : null}>{row.date}</Text>
                    {row.tail}
                  </Text>
                </View>
                <Text style={styles.amount}>{row.amount}</Text>
              </View>
              <View style={styles.badge}>
                {row.badge ? (
                  <Badge
                    label={LEDGER_BADGE_TEXT[row.badge]}
                    tone={BADGE_TONE[row.badge]}
                    onPress={row.badge === 'receipt' ? () => onReceipt(row) : undefined}
                    accessibilityLabel={row.badge === 'receipt' ? `${row.name} 영수증 보기` : undefined}
                  />
                ) : null}
              </View>
            </View>
          </Fragment>
        ))}
      </View>
    </View>
  );
}
