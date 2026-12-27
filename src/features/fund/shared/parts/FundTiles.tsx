// 송금 화면(F4f, F4i, F4j)이 같이 쓰는 타일과 진행바, 피그마 「1208 프론트」 F4f s1(긴 화면 1258:31810), F4i s1(1258:5285), 주인 진성민
// 계좌는 은행 이름이나 번호 없이 「주계좌」로만 보인다(F-TR-02).

import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { formatRemaining, parseDeadline } from '@/domain/remaining';
import { Card } from '@/ui/Card';
import { ClockMark } from '@/ui/Marks';
import { Row } from '@/ui/Row';
import { StepProgress } from '@/ui/StepProgress';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';
import { useNow } from '@/ui/useNow';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import { BankIcon } from '../../../sign/shared/parts/SignIcons';
import { styles } from './FundTiles.styles';

/** 빌리는 사람 화면(F4i, F4j) 앱바 제목 */
export const RECEIVE_TITLE = '돈 받기';

/** 진행바 「4 송금」 */
export function FundProgress() {
  return <StepProgress steps={CONNECT_STEPS} current={3} />;
}

function LineIcon({ d }: { d: string }) {
  return (
    <View aria-hidden>
      <Svg width={size.icon} height={size.icon} viewBox="0 0 24 24">
        <Path d={d} fill="none" stroke={colors.action} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/** 돈이 들어옴(아래 화살표). F4f s4, F4i 보내는 중, F4j */
export function InIcon() {
  return <LineIcon d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />;
}

function Account({ label }: { label: string }) {
  return (
    <View style={styles.account}>
      <View style={styles.chip}>
        <BankIcon />
      </View>
      <Text style={[styles.accountName, keepAll]} {...hangulWord}>
        {label}
      </Text>
    </View>
  );
}

/** 보내는 주계좌 → 받는 주계좌와 금액. label 은 「보낼 돈」(F4f), 「받을 돈」(F4i) */
export function RouteCard({ from, to, label, money }: { from: string; to: string; label: string; money: string }) {
  return (
    <Card>
      <View style={styles.route} accessible accessibilityLabel={`${from}에서 ${to}로`}>
        <Account label={from} />
        <View style={styles.arrow}>
          <LineIcon d="M3 12h17M14 6l6 6-6 6" />
        </View>
        <Account label={to} />
      </View>
      <View style={styles.amountRow} accessible accessibilityLabel={`${label} ${money}`}>
        <Text style={styles.amountLabel}>{label}</Text>
        <Text style={styles.amount}>{money}</Text>
      </View>
    </Card>
  );
}

type DeadlineProps = {
  deadline: string | null | undefined;
  /** 기한을 모를 때 제목 */
  unknown: string;
  sub: string;
  /** 기한이 지났는데 약속이 아직 그대로일 때 둘째 줄. 없으면 sub 그대로 */
  lateSub?: string;
};

/** 남은 시간. 기한은 서버 값이고, 지나도 취소는 서버가 정한다(F-CTR-23) */
export function DeadlineRow({ deadline, unknown, sub, lateSub }: DeadlineProps) {
  const now = useNow(30_000);
  const end = parseDeadline(deadline);
  const left = end === null ? null : end - now;
  const late = left !== null && left <= 0;
  return (
    <Card>
      <Row
        tone="warn"
        icon={<ClockMark size={size.icon} color={colors.dueText} />}
        title={left === null ? unknown : late ? '보낼 시간이 지났어요' : `${formatRemaining(left)} 남았어요`}
        sub={late && lateSub ? lateSub : sub}
        subMark="자동으로 취소"
      />
    </Card>
  );
}
