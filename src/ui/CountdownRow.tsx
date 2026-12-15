// 남은 시간 행: 「23시간 55분 남았어요 / 2월 11일 20:14까지 답이 없으면 지금 일정대로예요」, 주인 진성민
// 행 타일(Row) 모양 그대로, 왼쪽 시계 칩. F4f 송금 기한은 노랑 칩(tone warn), F7 은 노랑을 새 일정에 쓰므로 기본 칩.
// 기한은 서버가 준 만료 시각을 그대로 받고 글만 바꾼다(src/domain/remaining.ts, 테스트 있음). clock 이면 「2:59」 짧은 표시.
// 둘째 줄은 Row 가 낱말 중간에서 끊지 않게 그린다(textWrap.ts). 기한 값이 잘못 오면 화면을 멈추지 않고 「남은 시간을 알 수 없어요」.

import { Row } from './Row';
import { ClockMark } from './Marks';
import { colors, size } from './theme';
import { useNow } from './useNow';
import { formatClock, formatDeadline, formatRemaining, parseDeadline } from '../domain/remaining';

type Props = {
  /** 서버가 준 기한(ISO 문자열). 비었거나 날짜가 아니면 「남은 시간을 알 수 없어요」 */
  deadline: string | null | undefined;
  /** 「…까지」 뒤에 붙는 말. 예: 「답이 없으면 지금 일정대로예요」 */
  note?: string;
  /** warn = 노랑 칩(F4f 송금 기한) */
  tone?: 'default' | 'warn';
  /** true 면 「2:59 남았어요」 짧은 표시(초마다 바뀜) */
  clock?: boolean;
  /** 기한이 지났을 때 제목. 기본 「시간이 지났어요」 */
  expiredTitle?: string;
  /** 시험용 지금 시각(갤러리). 주지 않으면 실제 시계 */
  now?: number;
};

export function CountdownRow({ deadline, note, tone = 'default', clock, expiredTitle = '시간이 지났어요', now }: Props) {
  const ticking = useNow(clock ? 1000 : 30_000);
  const end = parseDeadline(deadline);
  const left = end == null ? null : Math.max(0, end - (now ?? ticking));
  const title =
    left == null ? '남은 시간을 알 수 없어요' : left > 0 ? `${clock ? formatClock(left) : formatRemaining(left)} 남았어요` : expiredTitle;
  const sub = end == null ? note : `${formatDeadline(end)}까지${note ? ` ${note}` : ''}`;
  return (
    <Row
      tone={tone}
      icon={<ClockMark size={size.icon} color={tone === 'warn' ? colors.dueText : colors.action} />}
      title={title}
      sub={sub}
    />
  );
}
