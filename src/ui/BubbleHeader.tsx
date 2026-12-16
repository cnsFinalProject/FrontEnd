// 머리 말풍선: 수달 + 말풍선(첫 줄 + 큰 문장), 주인 진성민
// 피그마 1208 머리 말풍선. 말풍선 상자(폭 224, 모서리 18/18/18/6, 흰→#F7F7F1, 그림자)는 옛 머리와 새 머리(12.16)가 같고,
// 다른 것은 첫 줄 종류, 큰 문장 크기, 수달이 판에 걸치는지뿐이라 그 셋을 속성으로 둔다(12.16 비교_옛새말풍선).
// - 옛 12.10 틀(F2a): lead 설명 줄, titleSize 'sm'(Jua 18), overlap(수달이 판 윗선에 걸침)
// - 새 12.16 머리: lead 사람 줄 또는 없음, titleSize 'md'(Jua 21, 폭 196), overlap 없음
// 키는 글에 맞춰 늘어난다(자동 높이). 수달을 판에 걸치려면 이 부품을 판 바로 위에 두고, 판보다 앞(zIndex)으로 그린다.

import { Text, View } from 'react-native';

import { initialOf } from './Avatar';
import { styles } from './BubbleHeader.styles';
import { Otter, type OtterPose } from './Otter';
import { hangulWord, keepAll } from './textWrap';

export type BubbleLead =
  /** 설명 한 줄(Noto Bold 12 올리브). 예: 「도윤님, 편한 방식으로 골라요」 */
  | { kind: 'note'; text: string }
  /** 사람 줄: 이름 원 22 + 이름 Bold 13 + 뒤 글 Bold 12. 예: 「박도윤 님에게 먼저 제안해요」 */
  | { kind: 'person'; name: string; text: string };

type Props = {
  /** 큰 문장. 줄은 화면이 \n 으로 나눠도 된다 */
  title: string;
  /** 첫 줄. 없으면 큰 문장만 */
  lead?: BubbleLead;
  otter: OtterPose;
  /** 수달 폭. 기본 120 */
  otterWidth?: number;
  /** 큰 문장 크기: sm = Jua 18(F2a 12.10 틀), md = Jua 21(새 머리). 기본 md */
  titleSize?: 'sm' | 'md';
  /** 수달이 아래 판 윗선에 걸침(12.10 틀). 기본 false(새 머리) */
  overlap?: boolean;
};

export function BubbleHeader({ title, lead, otter, otterWidth, titleSize = 'md', overlap = false }: Props) {
  return (
    <View style={[styles.root, overlap && styles.overlap]}>
      <View style={[styles.otter, overlap && styles.otterOverlap]}>
        <Otter pose={otter} place="center" width={otterWidth ?? styles.otterSize.width} />
      </View>
      <View style={styles.bubble}>
        {lead?.kind === 'note' ? <Text style={[styles.note, keepAll]}>{lead.text}</Text> : null}
        {lead?.kind === 'person' ? (
          <View style={styles.person} accessible accessibilityLabel={`${lead.name} ${lead.text}`}>
            <View style={styles.personAvatar} aria-hidden>
              <Text style={styles.personInitial}>{initialOf(lead.name)}</Text>
            </View>
            <Text style={styles.personName}>{lead.name}</Text>
            <Text style={styles.personText}>{lead.text}</Text>
          </View>
        ) : null}
        <Text style={[titleSize === 'sm' ? styles.titleSm : styles.title, keepAll]} {...hangulWord} accessibilityRole="header">
          {title}
        </Text>
      </View>
    </View>
  );
}
