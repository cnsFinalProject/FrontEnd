// F5d 구역들이 같이 쓰는 작은 조각: 흰 타일, 파인 줄, 이름 알약, 작은 알약, 노란 안내, 말 상자, 확인 줄, 아래 버튼들. 주인 탁유진
// 글과 상태는 domain/helper 가 정하고 여기서는 그리기만 한다.

import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Avatar } from '@/ui/Avatar';
import { CheckMark } from '@/ui/Marks';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { styles } from './HelperTiles.styles';

/** 판 안 타일 묶음(사이 14) */
export function Stack({ children }: { children: ReactNode }) {
  return <View style={styles.stack}>{children}</View>;
}

/** 흰 타일. label 은 위 작은 제목 Bold 13 올리브 */
export function Tile({ label, children }: { label?: string; children?: ReactNode }) {
  return (
    <View style={styles.tile}>
      {label ? (
        <Text style={styles.label} accessibilityRole="header">
          {label}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/** 파인 줄 「지금 있는 돈 | 7만 2천원」. children 을 주면 오른쪽 값 대신 그린다 */
export function WellRow({ label, value, small = false, children }: { label: string; value?: string; small?: boolean; children?: ReactNode }) {
  return (
    <View style={styles.well} accessible={children === undefined} accessibilityLabel={value ? `${label}, ${value}` : undefined}>
      <Text style={styles.wellLabel}>{label}</Text>
      {children ?? (
        <Text style={[styles.wellValue, small && styles.wellValueSmall, keepAll]} {...hangulWord}>
          {value}
        </Text>
      )}
    </View>
  );
}

/** 이름 알약 118x46(이름 원 36 + Bold 16) */
export function PersonPill({ name }: { name: string }) {
  return (
    <View style={styles.person} accessible accessibilityLabel={name}>
      <Avatar name={name} size="md" />
      <Text style={styles.personName}>{name}</Text>
    </View>
  );
}

export type PillTone = 'olive' | 'quiet' | 'wait' | 'lack';

const PILL = {
  olive: { box: styles.pillOlive, text: styles.pillOliveText },
  quiet: { box: styles.pillQuiet, text: styles.pillQuietText },
  wait: { box: styles.pillWait, text: styles.pillWaitText },
  lack: { box: styles.pillLack, text: styles.pillLackText },
} as const;

/** 작은 상태 알약 30. back 을 주면 두 칸(「답 기다림 | 20시간 남음」) */
export function SmallPill({ text, tone, back }: { text: string; tone: PillTone; back?: string | null }) {
  const look = PILL[tone];
  return (
    <View style={[styles.pill, look.box]} accessible accessibilityLabel={back ? `${text}, ${back}` : text}>
      <View style={styles.pillCell}>
        <Text style={[styles.pillText, look.text]}>{text}</Text>
      </View>
      {back ? (
        <View style={[styles.pillCell, styles.pillWaitBack]}>
          <Text style={[styles.pillText, look.text]}>{back}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** 노란 안내(b5, b13). quiet 는 회색 줄(b11) */
export function Notice({ title, lines = [], quiet = false }: { title: string; lines?: readonly string[]; quiet?: boolean }) {
  return (
    <View style={[styles.notice, quiet && styles.noticeQuiet]} accessible accessibilityLabel={[title, ...lines].join(', ')}>
      <Text style={[styles.noticeTitle, quiet && styles.noticeQuietTitle, keepAll]} {...hangulWord}>
        {title}
      </Text>
      {lines.map((line) => (
        <Text key={line} style={[styles.noticeLine, quiet && styles.noticeQuietLine, keepAll]} {...hangulWord}>
          {line}
        </Text>
      ))}
    </View>
  );
}

/** 상대에게 보내는 말, 받은 이유 */
export function MessageBubble({ text }: { text: string }) {
  return (
    <View style={styles.message}>
      <Text style={[styles.messageText, keepAll]} {...hangulWord}>
        {text}
      </Text>
    </View>
  );
}

/** 체크 원 22: on 올리브, off 빈 원, bad 안 됨(살구빛 갈색 「!」) */
export function CheckRing({ state }: { state: 'on' | 'off' | 'bad' }) {
  return (
    <View style={[styles.checkRing, state === 'on' && styles.checkOn, state === 'bad' && styles.checkBad]}>
      {state === 'on' ? <CheckMark size={size.checkIcon} color={colors.surface} /> : null}
      {state === 'bad' ? <Text style={styles.checkBadMark}>!</Text> : null}
    </View>
  );
}

/** 보내기 전 확인 한 줄 */
export function CheckLine({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View style={styles.checkRow} accessible accessibilityLabel={`${ok ? '확인됨' : '확인 안 됨'}, ${text}`}>
      <CheckRing state={ok ? 'on' : 'bad'} />
      <Text style={[styles.checkText, !ok && styles.checkBadText, keepAll]} {...hangulWord}>
        {text}
      </Text>
    </View>
  );
}

/** 타일 아래 가운데 안내 글. small 13, muted 회색, strong Bold 15 */
export function CenterNote({ text, small = false, muted = false, strong = false }: { text: string; small?: boolean; muted?: boolean; strong?: boolean }) {
  return (
    <Text style={[styles.note, small && styles.noteSmall, muted && styles.noteMuted, strong && styles.noteStrong, keepAll]} {...hangulWord}>
      {text}
    </Text>
  );
}

/** 아래 버튼 묶음. reason 은 맨 위 이유 한 줄 */
export function Footer({ reason, children }: { reason?: string | null; children: ReactNode }) {
  return (
    <View style={styles.footer}>
      {reason ? (
        <Text style={[styles.reason, keepAll]} accessibilityLiveRegion="polite" {...hangulWord}>
          {reason}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

type ActionProps = { label: string; onPress: () => void; disabled?: boolean };

/** 흰 버튼 48 「고치기」 */
export function SmallButton({ label, onPress, disabled = false }: ActionProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.small, pressed && styles.smallPressed, disabled && styles.off]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <Text style={styles.smallText}>{label}</Text>
    </Pressable>
  );
}

/** 글자 버튼 줄 */
export function LinkRow({ children }: { children: ReactNode }) {
  return <View style={styles.links}>{children}</View>;
}

/** 밑줄 없는 글자 버튼 Bold 14 */
export function LinkButton({ label, onPress, disabled = false }: ActionProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={{ top: 2, bottom: 2, left: 8, right: 8 }}
      style={({ pressed }) => [styles.link, pressed && styles.pressed, disabled && styles.off]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}
