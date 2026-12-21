// 머리 말풍선: 수달 + 말풍선(첫 줄 + 큰 문장), 주인 진성민
// 기본값 = 피그마 1208 「머리 말풍선 (12.16)」 새 규격(결과_말풍선_1216.md 「옛 말풍선 맞추기」, F2a 1961:327):
// 말풍선 폭 224(큰 문장 폭 196), 모서리 18/18/18/6, 흰→#F7F7F1, 안쪽 11/14/13/14, 사이 4, 키는 글에 맞춰 늘어남(자동 높이).
// 첫 줄 = 이름이 있으면 사람 줄(이름 원 22 + 이름 Bold 13 남색 + 뒤 글 Bold 12 올리브), 이름이 없으면 작은 라벨 줄(Bold 12 올리브), 또는 없음.
// 큰 문장 Jua 21. 수달 128×124 는 머리 아래쪽에 붙고 판과 겹치지 않는다(아래 판까지 16).
// 옛 12.10 틀(Jua 18, 판에 걸친 수달)은 titleSize 'sm', overlap 으로만 그린다(피그마에서 모두 새 규격으로 바뀌어 지금 쓰는 화면은 없음).
// otterSide 'right' = 말풍선 왼쪽, 수달 오른쪽(12.10 F10d 1649:677). 꼬리 모서리(6)도 수달 쪽 아래 오른쪽으로(탁유진 12.17 더함).

import { Text, View } from 'react-native';

import { callName } from '@/domain/people';

import { initialOf } from './Avatar';
import { styles } from './BubbleHeader.styles';
import { Otter, type OtterPose } from './Otter';
import { hangulWord, keepAll } from './textWrap';

export type BubbleLead =
  /** 설명 한 줄(Noto Bold 12 올리브). 예: 「도윤님, 편한 방식으로 골라요」 */
  | { kind: 'note'; text: string }
  /** 사람 줄: 이름 원 22(부름말 첫 글자, 「박도윤」 → 「도」, 피그마와 같게) + 이름 Bold 13 + 뒤 글 Bold 12. 예: 「박도윤 님에게 먼저 제안해요」 */
  | { kind: 'person'; name: string; text: string };

type Props = {
  /** 큰 문장. 줄은 화면이 \n 으로 나눠도 된다 */
  title: string;
  /** 첫 줄. 없으면 큰 문장만 */
  lead?: BubbleLead;
  /** 큰 문장 아래 작은 줄(Noto Medium 12.5). 예: F3e, F3f 「11월 19일 18:40에 끝났어요」 */
  foot?: string | null;
  otter: OtterPose;
  /** 수달 폭. 기본 128(키 124) */
  otterWidth?: number;
  /** 큰 문장 크기: md = Jua 21(새 규격, 기본), sm = Jua 18(옛 12.10 F2a 틀) */
  titleSize?: 'sm' | 'md';
  /** 수달이 아래 판 윗선에 걸침(옛 12.10 틀). 기본 false(새 규격: 판과 안 겹침, 아래 판까지 16) */
  overlap?: boolean;
  /** 수달 자리. 기본 left. right 면 말풍선이 왼쪽 */
  otterSide?: 'left' | 'right';
};

export function BubbleHeader({ title, lead, foot, otter, otterWidth, titleSize = 'md', overlap = false, otterSide = 'left' }: Props) {
  const right = otterSide === 'right';
  return (
    <View style={[styles.root, right && styles.rootRight, overlap && styles.overlap]}>
      <View style={[styles.otter, overlap && styles.otterOverlap]}>
        <Otter pose={otter} place="center" width={otterWidth ?? styles.otterSize.width} />
      </View>
      <View style={[styles.bubble, right && styles.bubbleRight]}>
        {lead?.kind === 'note' ? <Text style={[styles.note, keepAll]}>{lead.text}</Text> : null}
        {lead?.kind === 'person' ? (
          <View style={styles.person} accessible accessibilityLabel={`${lead.name} ${lead.text}`}>
            <View style={styles.personAvatar} aria-hidden>
              <Text style={styles.personInitial}>{initialOf(callName(lead.name))}</Text>
            </View>
            <Text style={styles.personName}>{lead.name}</Text>
            <Text style={styles.personText}>{lead.text}</Text>
          </View>
        ) : null}
        <Text style={[titleSize === 'sm' ? styles.titleSm : styles.title, keepAll]} {...hangulWord} accessibilityRole="header">
          {title}
        </Text>
        {foot ? <Text style={[styles.foot, keepAll]}>{foot}</Text> : null}
      </View>
    </View>
  );
}
