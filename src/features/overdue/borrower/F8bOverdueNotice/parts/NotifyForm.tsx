// s3 입력 타일: 「갚을 수 있는 날」 날짜 칸(누르면 달력 알림창) + 「사정 (선택)」 여러 줄 칸, 주인 탁유진(12번)
// 피그마 12.20 F8b s3 2342:309(342x240). 날짜 칸 306x54 #F4F5EC r16 안쪽 그림자, 값 Bold 17 + 달력 표시 24 올리브.
// 고를 수 있는 날은 오늘부터 30일(가안, domain PAY_DATE_RANGE_DAYS). 날짜를 고르기 전에는 「눌러서 골라요」(F3a 날짜 칸과 같은 글).

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { shortDateWithDay } from '@/domain/dates';
import { OVERDUE_REASON_MAX, payDateRange } from '@/domain/overdue';
import { DateSheet } from '@/ui/DateSheet';
import { Field } from '@/ui/Field';
import { colors, size } from '@/ui/theme';

import { CalendarMark } from '../../../shared/parts/CalendarMark';
import { styles } from './NotifyForm.styles';

const DATE_TITLE = '갚을 수 있는 날';

type Props = {
  today: string;
  payDate: string | null;
  reason: string;
  onPayDate: (date: string) => void;
  onReason: (reason: string) => void;
  /** 보내는 중에는 고치지 않는다 */
  disabled?: boolean;
};

export function NotifyForm({ today, payDate, reason, onPayDate, onReason, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const { min, max } = payDateRange(today);
  const value = payDate ? shortDateWithDay(payDate) : '눌러서 골라요';
  return (
    <View style={styles.root}>
      <View style={styles.group}>
        <Text style={styles.label}>{DATE_TITLE}</Text>
        <Pressable
          onPress={() => setOpen(true)}
          disabled={disabled}
          style={styles.dateBox}
          accessibilityRole="button"
          accessibilityLabel={`${DATE_TITLE}, ${value}`}
          accessibilityHint="달력을 열어요"
        >
          <Text style={[styles.dateText, payDate ? null : styles.dateEmpty]}>{value}</Text>
          <CalendarMark size={size.icon} color={colors.action} />
        </Pressable>
      </View>
      <Field label="사정 (선택)" value={reason} onChangeText={onReason} multiline maxLength={OVERDUE_REASON_MAX} disabled={disabled} />
      <DateSheet
        visible={open}
        title={DATE_TITLE}
        value={payDate}
        min={min}
        max={max}
        onPick={(date) => {
          onPayDate(date);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}
