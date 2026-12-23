// 끝난 약속 문서 줄 타일: 아이콘 원 + 제목(+ 「지금 판」, 「대체됨」 알약) + 문서 번호 + 설명 + 「보기 ›」. 주인 탁유진(13번)
// 피그마 12.20 F9e 2370:338(차용증 원문, 예전 차용증, 완납 확인서, 거래 내역 증명서), s2 2370:505(취소: 보기만 설명),
// F9c 빌린 사람 2362:652(완납 확인서와 거래 내역 증명서 두 줄 + 「도윤님과 같은 문서예요」). 배지만 누를 수 있다(약속 상세 LinkTile 과 같게).
// 줄은 domain/closed(closedDocRows)가 문서 목록(API-DOC-02)에서 고른다.

import { Fragment } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import type { DocRowView } from '@/domain/closed';
import { Badge } from '@/ui/Badge';
import { DashedLine } from '@/ui/DashedLine';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { FitText } from '../../../contract/shared/parts/FitText';
import { DocumentIcon } from '../../../contract/shared/parts/LinkTile';
import { CODE_MIN_FONT } from '../../../contract/shared/parts/LinkTile.styles';
import { styles } from './DocumentRows.styles';

type Props = {
  rows: readonly Pick<DocRowView, 'key' | 'title' | 'docNo' | 'pill' | 'desc'>[];
  onOpen: (key: string) => void;
  /** 타일 아래 한 줄(F9c 빌린 사람 「도윤님과 같은 문서예요」) */
  foot?: string | null;
  /** 여는 중인 줄(차용증 PDF 주소를 읽는 중). 그 줄 「보기 ›」 자리에 도는 표시 + 잠금 */
  busyKey?: string | null;
};

export function DocumentRows({ rows, onOpen, foot, busyKey = null }: Props) {
  return (
    <View style={styles.root}>
      {rows.map((row, index) => (
        <Fragment key={row.key}>
          {index > 0 ? <DashedLine /> : null}
          <View style={styles.row}>
            <View style={styles.icon}>
              <DocumentIcon />
            </View>
            <View style={styles.texts} accessible accessibilityLabel={[row.title, row.pill?.text, row.docNo, row.desc?.replace(/\n/g, ' ')].filter(Boolean).join(', ')}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>{row.title}</Text>
                {row.pill ? (
                  <View style={[styles.pill, row.pill.tone === 'done' ? styles.pillDone : styles.pillQuiet]}>
                    <Text style={[styles.pillText, row.pill.tone === 'done' ? styles.pillTextDone : styles.pillTextQuiet]}>{row.pill.text}</Text>
                  </View>
                ) : null}
              </View>
              {row.docNo ? (
                <FitText style={styles.line} minFontSize={CODE_MIN_FONT} wrapAfter="-">
                  {row.docNo}
                </FitText>
              ) : null}
              {row.desc ? (
                <Text style={[styles.line, keepAll]} {...hangulWord}>
                  {row.desc}
                </Text>
              ) : null}
            </View>
            {busyKey === row.key ? (
              <View style={styles.busy} accessible accessibilityRole="button" accessibilityLabel={`${row.title} 보기`} accessibilityState={{ disabled: true, busy: true }}>
                <ActivityIndicator size="small" color={colors.action} />
              </View>
            ) : (
              <Badge label="보기 ›" onPress={() => onOpen(row.key)} accessibilityLabel={`${row.title} 보기`} />
            )}
          </View>
        </Fragment>
      ))}
      {foot ? <Text style={styles.foot}>{foot}</Text> : null}
    </View>
  );
}
