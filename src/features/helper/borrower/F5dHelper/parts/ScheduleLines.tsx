// 회차 줄(높이 60): 세로 막대 + 회차 이름과 날짜 + 금액 + 배지. 약속 상세 회차 원장(InstallmentLedger)과 같은 모양을 쓴다. 주인 탁유진
// 배지가 없어도 배지 자리(82)는 비워 둬 금액이 늘 같은 세로줄이다(s4 2444:276, s5 2444:361, b9 2444:2403 모두 오른쪽 끝 x 232).
// 12.22 F5d s4 2444:272(배지 있음), s5 2444:357(배지 없고 막대도 빈 막대), b9 2444:2399(배지 없고 첫 줄 노란 고리).

import { Fragment } from 'react';
import { Text, View } from 'react-native';

import { styles as ledger } from '@/features/contract/shared/parts/InstallmentLedger.styles';
import type { ScheduleRow } from '@/domain/helper';
import { Badge } from '@/ui/Badge';
import { DashedLine } from '@/ui/DashedLine';

type Props = {
  rows: readonly ScheduleRow[];
  badges?: boolean;
  /** 이번 차례 노란 고리. 보낸 요청에서는 그리지 않는다 */
  ring?: boolean;
};

export function ScheduleLines({ rows, badges = false, ring = false }: Props) {
  return (
    <View>
      {rows.map((row, index) => (
        <Fragment key={row.key}>
          {index > 0 ? <DashedLine /> : null}
          <View style={ledger.row} accessible accessibilityLabel={[row.name, row.date, row.amount, badges ? row.badge : null].filter(Boolean).join(', ')}>
            <View style={ledger.main}>
              <View style={[ledger.bar, ring && row.current && ledger.barCurrent]} />
              <View style={ledger.names}>
                <Text style={ledger.name}>{row.name}</Text>
                <Text style={ledger.sub}>{row.date}</Text>
              </View>
              <Text style={ledger.amount}>{row.amount}</Text>
            </View>
            <View style={ledger.badge}>{badges ? <Badge label={row.badge} tone={row.current ? 'due' : 'quiet'} /> : null}</View>
          </View>
        </Fragment>
      ))}
    </View>
  );
}
