// 7m 구역들이 같이 쓰는 조각: 화면 틀(앱바, 진행바, 뒤로), 머리 말풍선, 회차 칸, 바뀐 곳, 합계, 보낸 말. 주인 탁유진(18번)
// 글과 셈은 domain/bundleReceived 가 정하고 여기서는 그리기만 한다. 7b(진성민)도 회차 칸, 바뀐 곳, 합계, 보낸 말을 그대로 쓸 수 있다.

import { useFocusEffect } from 'expo-router';
import { useCallback, type ComponentProps, type ReactNode } from 'react';
import { BackHandler, Text, View } from 'react-native';

import { changedLines, changedTotal, quotaPill, requestRows, type ChangedLine } from '@/domain/bundleReceived';
import type { ChangeLimits, ChangeRequest } from '@/types';
import { BubbleHeader, type BubbleLead } from '@/ui/BubbleHeader';
import { Card } from '@/ui/Card';
import { InfoPill } from '@/ui/InfoPill';
import { InstallmentList } from '@/ui/InstallmentList';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { SumRow } from '@/ui/SumRow';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';

import { NameCircle } from '../../../borrower/parts/BundleParts';
import { styles } from './ReceivedParts.styles';

const STEPS = ['제안 보기', '답하기', '새 차용증'] as const;

/** 진행바에서 지금 칸 */
export const RECEIVED_STEP = { view: 0, answer: 1, paper: 2 } as const;

type PageProps = Pick<ComponentProps<typeof Page>, 'children' | 'scrollRef' | 'onScroll'> & {
  step: number;
  onBack: () => void;
  /** 앱바 글과 진행바 칸. 기본은 받은 쪽(7b, 7m). 보낸 쪽 7a 가 바꾼다(진성민 12.28) */
  title?: string;
  steps?: readonly string[];
};

/** 앱바 「일정 바꾸기 요청」과 진행바. 안드로이드 뒤로 키도 앱바 뒤로와 같다 */
export function ReceivedPage({ step, onBack, title = '일정 바꾸기 요청', steps = STEPS, children, ...scroll }: PageProps) {
  useFocusEffect(
    useCallback(() => {
      const listening = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => listening.remove();
    }, [onBack]),
  );
  return (
    <Page title={title} onBack={onBack} progress={<StepProgress steps={steps} current={step} />} {...scroll}>
      {children}
    </Page>
  );
}

/**
 * 수달 폭, 왼쪽, 말풍선 위끝보다 아래로(피그마 1971:72, 1971:216, 1971:824).
 * 종이 수달은 자리(128x117)보다 그림이 작다. 피그마 그림에서 잰 보이는 크기 102x106, 자리 안 왼쪽 13 위 4
 */
const OTTER = {
  phone: { otter: 'phone', otterWidth: 98, otterLeft: 15, otterTop: 19 },
  paper: { otter: 'paper', otterWidth: 102, otterLeft: 13, otterTop: 30 },
  paperOnly: { otter: 'paper', otterWidth: 102, otterLeft: 13, otterTop: 12 },
} as const;

type HeadProps = {
  /** paperOnly 는 사람 줄도 알약도 없는 s4 */
  look: keyof typeof OTTER;
  title: string;
  lead?: BubbleLead;
  limits?: ChangeLimits | null;
};

/** 머리 말풍선과 그 아래 「변경 3번 남음」. 남은 횟수를 못 읽으면 알약이 없다 */
export function ReceivedHead({ look, title, lead, limits }: HeadProps) {
  const pill = quotaPill(limits);
  return (
    <View style={styles.head}>
      <BubbleHeader {...OTTER[look]} title={title} lead={lead} under={pill ? <InfoPill text={pill} strong={pill.split(' ')[1]} /> : undefined} />
    </View>
  );
}

/** 판 하나 */
export function ReceivedPlate({ children }: { children: ReactNode }) {
  return <View style={styles.plate}>{children}</View>;
}

type ScheduleProps = {
  change: ChangeRequest;
  /** 바뀌는 회차만(서명함) */
  changedOnly?: boolean;
  /** 「바뀐 곳」 카드 */
  withChanges?: boolean;
  /** 합계 칸 */
  withTotal?: boolean;
};

/** 회차 칸 묶음. 원래 금액은 줄을 긋고 새 일정을 노랑 줄기로 매단다 */
export function RequestSchedule({ change, changedOnly = false, withChanges = false, withTotal = false }: ScheduleProps) {
  const rows = requestRows(change).filter((row) => !changedOnly || row.badge !== null);
  const total = withTotal ? changedTotal(change) : null;
  return (
    <View style={styles.schedule}>
      <InstallmentList
        look="change"
        items={rows.map(({ key, name, date, amount, badge, rows: next }) =>
          badge === null
            ? { key, name, date, amount, same: '그대로예요' }
            : { key, name, date, amount, strike: true, badge: { label: badge, tone: 'split' as const }, children: next },
        )}
      />
      {withChanges ? <ChangedCard lines={changedLines(change)} /> : null}
      {total ? (
        <Card>
          <View style={styles.sum}>
            <SumRow label="합계" amount={total.amount} ok={total.same} okText="그대로예요" badText="합계가 달라요" />
          </View>
        </Card>
      ) : null}
    </View>
  );
}

function ChangedCard({ lines }: { lines: readonly ChangedLine[] }) {
  if (lines.length === 0) return null;
  return (
    <Card>
      <View style={styles.changed}>
        <Text style={styles.changedHead} accessibilityRole="header">
          바뀐 곳
        </Text>
        {lines.map(({ key, label, lead, old, next, tail, spoken }, index) => (
          <View key={key} style={[styles.changedLine, index > 0 && styles.changedNext]} accessible accessibilityLabel={spoken}>
            <Text style={styles.changedLabel}>{label}</Text>
            <View style={styles.changedValues}>
              {lead ? <Text style={styles.changedText}>{keepUnits(lead)}</Text> : null}
              {old ? (
                <>
                  <Text style={[styles.changedOld, styles.strike]}>{keepUnits(old)}</Text>
                  <Text style={styles.changedOld}>→</Text>
                </>
              ) : null}
              <Text style={styles.changedMark}>{keepUnits(next)}</Text>
              {tail ? <Text style={styles.changedText}>{keepUnits(tail)}</Text> : null}
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** 「하린님이 보낸 말」. 길어도 자르지 않는다 */
export function SentMessage({ name, call, text }: { name: string; call: string; text: string }) {
  const label = `${call}이 보낸 말`;
  return (
    <Card>
      <View style={styles.message} accessible accessibilityLabel={`${label}, ${text}`}>
        <View style={styles.messageHead}>
          <NameCircle name={name} size="xs" />
          <Text style={styles.messageLabel}>{label}</Text>
        </View>
        <View style={styles.messageBox}>
          <Text style={[styles.messageText, keepAll]} {...hangulWord}>
            {keepUnits(text)}
          </Text>
        </View>
      </View>
    </Card>
  );
}
