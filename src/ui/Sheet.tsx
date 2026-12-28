// 알림창: 머리 「확인」/「예외」 + 제목 + 본문 + 주 버튼 + 보조 글자 버튼. 캐릭터 없음(12.10 결정), 주인 진성민
// otter 를 넘기면 카드 위로 수달이 고개를 내민다(12.20 F6a a3~a9 「수달 상반신 아쉬움」 124x120, 카드 윗선에 18 걸침, 카드 앞에 그림.
// 제목은 카드 위끝에서 42 아래). 넘기지 않으면 지금 그대로다(탁유진 12.21 더함).
// 화면마다 .dialogs.tsx 에 문구와 버튼만 쓰고 모양은 이 부품 하나로(structure.md 5-3).
// 덮개를 누르거나 안드로이드 뒤로 버튼, 웹 Esc 를 누르면 onClose. 버튼 하나라도 처리 중(busy)이면 닫히지 않고 모든 버튼이 잠긴다.
// 처리 중 표시(돌기)는 요청을 보낸 버튼에 붙는다(주 버튼 primary.busy, 보조 버튼 secondary.busy, 예: 거절 확인창 「거절하고 끝내기」).

import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { Otter, type OtterPose } from './Otter';
import { styles } from './Sheet.styles';
import { hangulWord, keepAll } from './textWrap';
import { colors, size } from './theme';
import { useToastStore } from './toast';
import { ToastHost } from './ToastHost';

export type SheetTone = 'confirm' | 'warn' | 'done';

export type SheetAction = { label: string; onPress: () => void };

type Props = {
  visible: boolean;
  title: string;
  body: string | ReactNode;
  /** 머리 글: confirm 「확인」, warn 「예외」, done 은 머리 글 없음. 기본 confirm */
  tone?: SheetTone;
  /** 머리 글을 직접 정한다(tone 보다 먼저). F2 피그마 「되돌리기」, 「거절」, 「시간 지남」, 「열 수 없음」. null 이면 머리 글 없음 */
  tag?: string | null;
  primary: SheetAction & { danger?: boolean; busy?: boolean };
  /** danger 는 글자만 빨강(7o a1 「버리고 나가기」) */
  secondary?: SheetAction & { busy?: boolean; danger?: boolean };
  tertiary?: SheetAction & { busy?: boolean; danger?: boolean };
  onClose: () => void;
  /** 카드 위로 고개 내민 수달(피그마 F6a 알림창은 peekSweat). 없으면 수달 없음(기본) */
  otter?: OtterPose;
};

const TAG: Record<SheetTone, string | undefined> = { confirm: '확인', warn: '예외', done: undefined };

export function Sheet({ visible, title, body, tone = 'confirm', tag: tagProp, primary, secondary, tertiary, onClose, otter }: Props) {
  const tag = tagProp === undefined ? TAG[tone] : tagProp;
  const busy = Boolean(primary.busy || secondary?.busy || tertiary?.busy);
  const single = !secondary && !tertiary;
  const pushOverlay = useToastStore((state) => state.pushOverlay);
  const popOverlay = useToastStore((state) => state.popOverlay);
  // 열려 있는 동안 토스트를 이 Modal 안에서 그리게 한다(toast.ts)
  useEffect(() => {
    if (!visible) return;
    pushOverlay();
    return popOverlay;
  }, [visible, pushOverlay, popOverlay]);
  // 처리 중에는 닫지 않는다(요청 결과를 모른 채 화면을 떠나지 않게). 웹 Esc 도 onRequestClose 로 온다
  const requestClose = () => {
    if (!busy) onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={requestClose} statusBarTranslucent>
      {/* 읽기 도구 범위(accessibilityViewIsModal)는 dim 전체: 덮개 「알림창 닫기」와 알림창 위 토스트 버튼도 읽힌다.
          RN Modal 이 iOS 에서 따로 뜬 화면이라 앱 바깥은 어차피 읽히지 않는다 */}
      <View style={styles.dim} accessibilityViewIsModal>
        {/* 덮개와 카드를 형제로 두어 카드 안을 눌러도 닫히지 않고, 카드 안 버튼을 읽기 도구가 하나씩 읽는다 */}
        <Pressable
          style={styles.backdrop}
          onPress={requestClose}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="알림창 닫기"
          accessibilityState={{ disabled: busy }}
        />
        {/* 수달은 카드 앞(zIndex)에 그리고 누름은 덮개로 흘려보낸다. 카드와 한 줄로 가운데 놓여 함께 위아래 가운데에 선다 */}
        {otter ? (
          <View style={styles.otter} pointerEvents="none" aria-hidden>
            <Otter pose={otter} place="center" width={size.otterDialog} />
          </View>
        ) : null}
        <View style={[styles.card, otter && styles.cardOtter]} accessibilityRole="alert">
          {/* 큰 글자나 작은 화면에서도 마지막 버튼까지 닿게, 내용과 버튼을 함께 스크롤(frontend.md 「시안과 접근성」) */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[styles.content, otter && styles.contentOtter, single && styles.contentSingle]}
            bounces={false}
            keyboardShouldPersistTaps="handled"
          >
            {tag ? <Text style={styles.tag}>{tag}</Text> : null}
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            {typeof body === 'string' ? (
              <Text style={[styles.body, keepAll]} {...hangulWord}>
                {body}
              </Text>
            ) : (
              body
            )}
            <Pressable
              onPress={primary.onPress}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={primary.label}
              accessibilityState={{ disabled: busy, busy: Boolean(primary.busy) }}
              style={({ pressed }) => [
                styles.primary,
                primary.danger && styles.primaryDanger,
                busy && !primary.busy && styles.primaryOff,
                pressed && !busy && styles.primaryPressed,
              ]}
            >
              {primary.busy ? (
                <ActivityIndicator color={colors.surface} accessibilityLabel="처리 중" />
              ) : (
                <Text style={styles.primaryLabel}>{primary.label}</Text>
              )}
            </Pressable>
            {[secondary, tertiary].map((action) =>
              action ? (
                <Pressable
                  key={action.label}
                  onPress={action.onPress}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={action.label}
                  accessibilityState={{ disabled: busy, busy: Boolean(action.busy) }}
                  style={({ pressed }) => [styles.secondary, busy && !action.busy && styles.secondaryOff, pressed && !busy && styles.secondaryPressed]}
                >
                  {action.busy ? (
                    <ActivityIndicator color={colors.muted} accessibilityLabel="처리 중" />
                  ) : (
                    <Text style={[styles.secondaryLabel, action.danger && styles.secondaryDanger]}>{action.label}</Text>
                  )}
                </Pressable>
              ) : null,
            )}
          </ScrollView>
        </View>
        <ToastHost layer="overlay" />
      </View>
    </Modal>
  );
}
