// 갚는 중 변경(7a, 7b, 7c)이 같이 쓰는 작은 조각: 가운데 수달 머리, 말 상자, 알림창 글. 주인 진성민(4.6.1)
// 알림창 글은 domain/changeRequest 와 domain/bundleReceived 가 정하고 여기서는 그리기만 한다.

import { useState, type ComponentProps } from 'react';
import { Text, View } from 'react-native';

import type { DialogCopy } from '@/domain/bundleReceived';
import { NameCircle } from '@/features/helper/borrower/parts/BundleParts';
import { Card } from '@/ui/Card';
import { Otter } from '@/ui/Otter';
import { Sheet, type SheetAction } from '@/ui/Sheet';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';

import { styles } from './ChangeParts.styles';

/** 보낸 쪽 앱바 글과 진행바(7a, 7c) */
export const SEND_TITLE = '일정 바꾸기';
export const SEND_STEPS = ['고치기', '확인', '답 기다림', '새 차용증'] as const;

/** 가운데 수달과 큰 문장(7a s3 phone, 7c s1 comfort) */
export function CenterHead({ pose, width, title, sub, large = false }: { pose: ComponentProps<typeof Otter>['pose']; width: number; title: string; sub: string | null; /** 7d 의 큰 제목 */ large?: boolean }) {
  return (
    <View style={styles.center}>
      <Otter pose={pose} place="center" width={width} />
      <Text style={[styles.centerTitle, large && styles.centerTitleLg, keepAll]} accessibilityRole="header" {...hangulWord}>
        {title}
      </Text>
      {sub ? (
        <Text style={[styles.centerSub, keepAll]} {...hangulWord}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

/** 말 상자 「보낸 말」, 「도윤님이 남긴 이유」(이유 칩과 말). 둘 다 없으면 부르지 않는다 */
export function MessageCard({ label, name, chip, text }: { label: string; name?: string; chip?: string | null; text: string | null }) {
  return (
    <Card>
      <View style={styles.message} accessible accessibilityLabel={[label, chip, text].filter(Boolean).join(', ')}>
        <View style={styles.messageHead}>
          {name ? <NameCircle name={name} size="xs" /> : null}
          <Text style={styles.messageLabel}>{label}</Text>
        </View>
        {chip ? (
          <View style={styles.reasonChip}>
            <Text style={styles.reasonText}>{chip}</Text>
          </View>
        ) : null}
        {text ? (
          <View style={styles.messageBox}>
            <Text style={[styles.messageText, keepAll]} {...hangulWord}>
              {keepUnits(text)}
            </Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

export type DialogSpec = DialogCopy & {
  /** 머리 글. 없으면 그리지 않는다 */
  tag?: '확인' | '예외';
  primary: SheetAction & { busy?: boolean; danger?: boolean };
  secondary?: SheetAction & { danger?: boolean };
  onClose: () => void;
};

/** 약속을 다시 못 읽음. 버튼을 잠근 채 다시 불러오게 한다 */
export const unreadSpec = (act: { reread: () => void; reading: boolean; home: () => void }): DialogSpec => ({
  title: '불러오지 못했어요',
  lines: [{ text: '최신 내용을 불러오지 못했어요.' }, { text: '잠시 후 다시 눌러 주세요.' }],
  primary: { label: '다시 불러오기', onPress: act.reread, busy: act.reading },
  secondary: { label: '홈으로', onPress: act.home },
  onClose: act.reread,
});

/** 한 번에 하나만 뜨는 알림창. iOS 는 창 하나가 닫히는 동안 다른 창을 열지 못해 Sheet 하나에 글과 버튼만 바꿔 넣고, 닫히는 동안에는 앞 글을 그대로 보인다 */
export function ChangeSheet({ spec }: { spec: DialogSpec | null }) {
  const [last, setLast] = useState(spec);
  if (spec !== null && spec.title !== last?.title) setLast(spec);
  const drawn = spec ?? last;
  if (drawn === null) return null;
  const { title, lines, tag, primary, secondary, onClose } = drawn;
  return (
    <Sheet
      visible={spec !== null}
      tag={tag ?? null}
      title={title}
      body={
        <View style={styles.dialogBody}>
          {lines.map(({ text, strong }) => (
            <Text key={text} style={[styles.dialogLine, strong && styles.dialogStrong, keepAll]} {...hangulWord}>
              {keepUnits(text)}
            </Text>
          ))}
        </View>
      }
      primary={primary}
      secondary={secondary}
      onClose={onClose}
    />
  );
}
