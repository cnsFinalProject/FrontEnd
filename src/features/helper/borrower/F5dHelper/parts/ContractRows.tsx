// 「내가 빌린 약속」 줄 목록: 고르기(s1, b4, b7, b13)는 체크 원이 있고 누를 수 있다, b2 는 보기만. 주인 탁유진
// 연체 회차는 날짜만 빨강, 알약은 갚을 쪽 연체 색(SmallOverduePill). 고를 수 없는 약속은 흐리게 하고 이유를 아래에 적는다.

import { Fragment } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { PickRow } from '@/domain/helper';
import { SmallOverduePill } from '@/features/overdue/shared/parts/SmallOverduePill';
import { Avatar } from '@/ui/Avatar';
import { DashedLine } from '@/ui/DashedLine';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { styles } from './ContractRows.styles';
import { CheckRing, SmallPill } from './HelperTiles';

type Props = {
  rows: readonly PickRow[];
  /** 고르기 목록이면 고른 약속 번호와 누름 */
  picked?: readonly number[];
  onToggle?: (contractId: number) => void;
  disabled?: boolean;
  /** b2: 「괜찮아요」 알약이 한 단계 진한 연두(2444:1763) */
  fine?: boolean;
};

export function ContractRows({ rows, picked, onToggle, disabled = false, fine = false }: Props) {
  return (
    <View style={picked ? styles.list : styles.plain}>
      {rows.map((row, index) => (
        <Fragment key={row.contractId}>
          {index > 0 ? <DashedLine /> : null}
          {picked && onToggle ? (
            <Pressable
              onPress={() => onToggle(row.contractId)}
              disabled={disabled || !row.selectable}
              style={({ pressed }) => [styles.row, pressed && styles.pressed, !row.selectable && styles.off]}
              accessibilityRole="checkbox"
              aria-checked={picked.includes(row.contractId)}
              accessibilityState={{ checked: picked.includes(row.contractId), disabled: disabled || !row.selectable }}
              accessibilityLabel={rowLabel(row)}
            >
              <CheckRing state={picked.includes(row.contractId) ? 'on' : 'off'} />
              <RowBody row={row} fine={fine} />
            </Pressable>
          ) : (
            <View style={styles.row} accessible accessibilityLabel={rowLabel(row)}>
              <RowBody row={row} fine={fine} />
            </View>
          )}
          {row.reason ? (
            <Text style={[styles.reason, keepAll]} {...hangulWord}>
              {row.reason}
            </Text>
          ) : null}
        </Fragment>
      ))}
    </View>
  );
}

const rowLabel = (row: PickRow) => [row.name, row.due, row.pill.tone === 'late' ? `연체 ${row.pill.lateDays}일` : row.pill.text, row.reason].filter(Boolean).join(', ');

function RowBody({ row, fine }: { row: PickRow; fine: boolean }) {
  const { pill } = row;
  // 연체면 「2/28(일) 10만원」에서 날짜만 빨강
  const cut = pill.tone === 'late' && row.due ? row.due.indexOf(' ') : -1;
  return (
    <>
      <Avatar name={row.name} size="md" />
      <View style={styles.texts}>
        <Text style={styles.name}>{row.name}</Text>
        {row.due ? (
          <Text style={[styles.due, keepAll]} {...hangulWord}>
            {cut > 0 ? <Text style={styles.late}>{row.due.slice(0, cut)}</Text> : null}
            {row.due.slice(Math.max(cut, 0))}
          </Text>
        ) : null}
      </View>
      {pill.tone === 'late' ? <SmallOverduePill role="borrower" days={pill.lateDays} /> : <SmallPill text={pill.text} tone={pill.tone === 'fine' ? (fine ? 'olive' : 'quiet') : pill.tone} />}
    </>
  );
}
