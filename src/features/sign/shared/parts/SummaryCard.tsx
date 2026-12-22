// 차용증 요약본(F4c s1, F4h s2 도 쓸 자리), 피그마 「1208 프론트」 F4c s1 1860:2123(12.15 A3), 주인 진성민
// 위: 수달(왼쪽) + 흰 말풍선(사람 줄 「도 박도윤 → 하 이하린」, 큰 금액 Jua 28, 「이자 없이 빌려줘요」 Jua 21).
// 판 안 흰 타일에 회차 세로 목록(「1회차 / 1월 31일」 + 오른쪽 「10만 원」). 글은 모두 원문 조건(API-DOC-01 terms)에서 뽑는다.
// 버튼(「원문 보고 서명하기」, 「고칠 곳이 있어요, 다시 협상」)은 화면이 아래에 둔다.

import { Text, View } from 'react-native';

import { callName } from '@/domain/people';
import { moneyText } from '@/domain/money';
import { summaryLines } from '@/domain/originalPaper';
import type { OriginalTerms, PartyRole } from '@/types';
import { initialOf } from '@/ui/Avatar';
import { Card } from '@/ui/Card';
import { Otter } from '@/ui/Otter';
import { StepCard } from '@/ui/StepCard';
import { keepAll } from '@/ui/textWrap';

import { styles } from './SummaryCard.styles';

type Props = {
  terms: OriginalTerms;
  myRole: PartyRole;
  myName: string;
  peerName: string;
};

function Person({ name }: { name: string }) {
  return (
    <View style={styles.person}>
      <View style={styles.personAvatar} aria-hidden>
        <Text style={styles.personInitial}>{initialOf(callName(name))}</Text>
      </View>
      <Text style={styles.personName}>{name}</Text>
    </View>
  );
}

export function SummaryCard({ terms, myRole, myName, peerName }: Props) {
  const lender = myRole === 'LENDER' ? myName : peerName;
  const borrower = myRole === 'LENDER' ? peerName : myName;
  const amount = moneyText(terms.amount);
  const verb = myRole === 'LENDER' ? '이자 없이 빌려줘요' : '이자 없이 빌려요';
  const lines = summaryLines(terms);
  return (
    <View>
      <View style={styles.head}>
        <View style={styles.otter}>
          <Otter pose="peek" place="center" width={styles.otterSize.width} />
        </View>
        <View style={styles.bubble} accessible accessibilityRole="header" accessibilityLabel={`${lender}님이 ${borrower}님에게 ${amount}, ${verb}`}>
          <View style={styles.people}>
            <Person name={lender} />
            <Text style={styles.arrow}>→</Text>
            <Person name={borrower} />
          </View>
          <Text style={styles.amount}>{amount}</Text>
          <Text style={[styles.verb, keepAll]}>{verb}</Text>
        </View>
      </View>
      <StepCard>
        <Card divided>
          {lines.map((line) => (
            <View key={line.key} style={styles.line} accessible accessibilityLabel={`${line.name} ${line.date} ${line.amount}`}>
              <View style={styles.lineLeft}>
                <Text style={styles.lineName}>{line.name}</Text>
                <Text style={styles.lineDate}>{line.date}</Text>
              </View>
              <Text style={styles.lineAmount}>{line.amount}</Text>
            </View>
          ))}
        </Card>
      </StepCard>
    </View>
  );
}
