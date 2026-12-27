// 머리 말풍선: 수달 + 말풍선(첫 줄 + 큰 문장), 주인 진성민
// 기본값 = 피그마 1208 「머리 말풍선 (12.16)」 새 규격(결과_말풍선_1216.md 「옛 말풍선 맞추기」, F2a 1961:327):
// 말풍선 폭 224(큰 문장 폭 196), 모서리 18/18/18/6, 흰→#F7F7F1, 안쪽 11/14/13/14, 사이 4, 키는 글에 맞춰 늘어남(자동 높이).
// 첫 줄 = 이름이 있으면 사람 줄(이름 원 22 + 이름 Bold 13 남색 + 뒤 글 Bold 12 올리브), 이름이 없으면 작은 라벨 줄(Bold 12 올리브), 또는 없음.
// 큰 문장 Jua 21. 수달 128×124 는 머리 아래쪽에 붙고 판과 겹치지 않는다(아래 판까지 16).
// 옛 12.10 틀(Jua 18, 판에 걸친 수달)은 titleSize 'sm', overlap 으로만 그린다(피그마에서 모두 새 규격으로 바뀌어 지금 쓰는 화면은 없음).
// otterSide 'right' = 말풍선 왼쪽, 수달 오른쪽(12.10 F10d 1649:677). 꼬리 모서리(6)도 수달 쪽 아래 오른쪽으로(탁유진 12.17 더함).
// accent = 큰 문장 안에서 올리브로 칠할 글 한 곳(12.19 F5b 2235:1273 「1회차 10만원이⏎들어왔어요」의 금액, 탁유진 12.21 더함).
// otterCrop = 수달을 칸에 맞춰 잘라 그림(탁유진 12.21 더함). 12.19 F5b 2235:1274, 12.20 F6e 2321:63 은 지갑 수달(원본 298×360)을
// 칸 122×120 에 CROP [[0.8133,0,0],[0,0.6622,0]] 으로 넣어 왼쪽 위(머리, 지갑, 배지)만 보이고 꼬리와 발은 안 보인다.
// 칸은 말풍선 오른쪽에 사이 8(피그마 말풍선 2321:60 끝 217 → 수달 226)로 붙고, 위끝은 말풍선 위끝보다 8 위(106 대 114),
// 아래끝은 아래 판 위끝(226)에 닿는다(판까지 띄우지 않음). 그래서 판 위끝 = 말풍선 위끝 + 112.
// 피그마 그림자 DROP_SHADOW(0,6 b6 #4E5738@0.28)는 그리지 않는다(Otter 는 그림자가 없다, design-tokens 「수달 자리」).
// 넘기지 않으면 지금 그대로다(수달 128 전체, 아래 판까지 16).

import type { ReactNode } from 'react';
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
  /** 큰 문장에서 올리브(colors.action)로 칠할 글. 처음 나오는 한 곳만, 없으면 칠하지 않는다. 예: 금액 「7만원」 */
  accent?: string;
  /** 수달을 칸에 맞춰 잘라 그림(12.19 F5b). 없으면 지금 그대로. 위 머리 주석 참고 */
  otterCrop?: OtterCrop;
  /** 수달 위끝을 말풍선 위끝보다 이만큼 아래에(12.16 7k, 7l 은 8: 말풍선 10, 수달 18). 기본 0(탁유진 12.24 더함) */
  otterTop?: number;
  /** 수달을 왼쪽에서 이만큼 띄워(12.16 7m 은 폭 98 수달을 128 자리 가운데에). 기본 0(탁유진 12.24 더함) */
  otterLeft?: number;
  /** 말풍선 바로 아래 오른쪽에 놓는 것(12.16 7m 「변경 3번 남음」 알약, 사이 8). 없으면 지금 그대로(탁유진 12.24 더함) */
  under?: ReactNode;
};

/**
 * 잘라 그릴 수달 칸. width × height 칸 안에 그림을 폭 imageWidth 로 그려 왼쪽 위에 맞추고 칸 밖은 자른다.
 * 예: F5b 지갑 수달 = 칸 122×120, 그림 폭 150(size.otterCropWidth, otterCropHeight, otterCropImage)
 */
export type OtterCrop = { width: number; height: number; imageWidth: number };

/** 큰 문장을 칠할 곳 앞, 칠할 곳, 뒤로 나눈다. 칠할 글이 없거나 문장에 없으면 null */
function splitAccent(title: string, accent: string | undefined): [string, string, string] | null {
  if (!accent) return null;
  const at = title.indexOf(accent);
  if (at < 0) return null;
  return [title.slice(0, at), accent, title.slice(at + accent.length)];
}

export function BubbleHeader({ title, lead, foot, otter, otterWidth, titleSize = 'md', overlap = false, otterSide = 'left', accent, otterCrop, otterTop = 0, otterLeft = 0, under }: Props) {
  const right = otterSide === 'right';
  const parts = splitAccent(title, accent);
  const crop = otterCrop ?? null;
  const bubble = (
    <View style={[styles.bubble, right && styles.bubbleRight, crop && styles.bubbleCrop, under != null && styles.bubbleFull]}>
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
        {parts ? (
          <>
            {parts[0]}
            <Text style={styles.accent}>{parts[1]}</Text>
            {parts[2]}
          </>
        ) : (
          title
        )}
      </Text>
      {foot ? <Text style={[styles.foot, keepAll]}>{foot}</Text> : null}
    </View>
  );
  return (
    <View style={[styles.root, right && styles.rootRight, overlap && styles.overlap, crop && (right ? styles.cropRight : styles.crop)]}>
      {crop ? (
        <View style={[styles.otterCrop, { width: crop.width, height: crop.height }]}>
          <View style={[styles.otterCropImage, { width: crop.imageWidth }]}>
            <Otter pose={otter} place="center" width={crop.imageWidth} />
          </View>
        </View>
      ) : (
        <View style={[styles.otter, overlap && styles.otterOverlap, under != null && styles.otterUnder, otterTop > 0 && { marginTop: otterTop }, otterLeft > 0 && { marginLeft: otterLeft }]}>
          <Otter pose={otter} place="center" width={otterWidth ?? styles.otterSize.width} />
        </View>
      )}
      {under == null ? (
        bubble
      ) : (
        <View style={[styles.column, right && styles.columnRight]}>
          {bubble}
          {/* 알약이 제 정렬(왼쪽)을 갖고 있어도 말풍선 끝에 맞게 한 겹 감싼다 */}
          <View>{under}</View>
        </View>
      )}
    </View>
  );
}
