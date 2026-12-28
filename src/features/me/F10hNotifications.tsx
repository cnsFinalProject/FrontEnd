// F10h 알림 설정, 피그마 1208 프론트 2188:3391 「새 시안 (12.18)」(화면 2188:3394, s1 꺼짐 2188:3466, 켤 때 2188:3494), 주인 탁유진
// 기능: F-NTF-01 상환 알림 설정. API-NTF-05, 06(src/api/notice.ts). 켜고 끄기만 한다. 며칠 전에 알릴지는 서버 값이라 보여 주기만 한다.
// 판 ① 상환 알림(스위치, 「이렇게 알려요」) → ② 미리 보기 → ③ 약속 알림(늘 켜짐, 끌 수 없음).
// 스위치는 F10a 「상환 알림」 줄과 같은 값(hooks/useRepaymentAlert). 저장 버튼 없이 바로 저장하고 토스트로 알린다.
// ② 미리 보기는 예시라 누르지 않는다. 피그마 「알림 누름 → F5c 갚을 약속 상세」는 실제로 온 알림(카카오톡, 알림함)을 눌렀을 때 이야기다. 1차에는 휴대폰 푸시가 없다(docs/frontend.md).
// 들어오는 곳: F10a 「상환 알림」 줄 글 자리, F5c 「상환 알림 설정은 내 정보에서 ›」(주소 값 contractId). 뒤로 가면 들어온 화면으로.

import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, BackHandler, Pressable, Text, useWindowDimensions, View } from 'react-native';

import { ALERT_READ_FAILED, alertDays } from '@/domain/me';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { LockMark } from '@/ui/Marks';
import { Otter } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';
import { Toggle } from '@/ui/Toggle';

import { otterWidth, styles } from './F10hNotifications.styles';
import { useRepaymentAlert } from './hooks/useRepaymentAlert';
import { AlertDays } from './parts/AlertDays';
import { MePlate } from './parts/MePlate';

const TITLE = '상환 알림';
const SUB = '갚는 날이 다가오면 알려 드려요';

/** 들어온 약속 상세로, 아니면 내 정보로 */
function leave(contractId: number | undefined) {
  if (contractId === undefined) router.dismissTo('/(tabs)/me');
  else router.dismissTo({ pathname: '/contract/[id]', params: { id: String(contractId) } });
}

export function F10hNotifications({ contractId }: { contractId?: number }) {
  const alert = useRepaymentAlert({ announce: true });
  const { width } = useWindowDimensions();
  const go = useNavigateOnce();
  const back = useCallback(() => go(() => leave(contractId)), [go, contractId]);
  const days = alertDays(alert.daysBefore ?? []);

  // 안드로이드 뒤로 키도 앱바 뒤로와 같은 곳으로(그냥 두면 약속 상세에서 왔을 때 아래에 깔린 내 정보로 간다)
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );

  return (
    <>
      {/* 약속 상세에서 왔으면 밀어서 뒤로를 끈다. 밀기는 back 을 거치지 않아 아래에 깔린 내 정보가 나온다(PR #85 코드래빗). 위 뒤로와 뒤로 키는 약속 상세로 */}
      <Stack.Screen options={{ gestureEnabled: contractId === undefined }} />
      <Page title="알림 설정" onBack={back}>
        <View style={styles.hero}>
          <View style={styles.bubble}>
            <Text style={styles.bubbleLabel}>내 정보</Text>
            <Text style={[styles.bubbleText, keepAll]} {...hangulWord}>
              {'갚는 날을 놓치지 않게\n미리 알려 드릴게요'}
            </Text>
          </View>
          <Otter pose="phone" place="center" width={otterWidth(width)} />
        </View>

        <View style={styles.plates}>
          <MePlate index={1} title="상환 알림">
            <View style={styles.tiles}>
              {alert.failed ? (
                <Pressable
                  onPress={alert.reload}
                  accessibilityRole="button"
                  accessibilityLabel={`${TITLE}, ${ALERT_READ_FAILED}, 다시 불러오기`}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <View style={styles.words}>
                    <Text style={styles.rowTitle}>{TITLE}</Text>
                    <Text style={styles.rowSub}>{ALERT_READ_FAILED}</Text>
                  </View>
                  <Text style={styles.reload}>다시 불러오기</Text>
                </Pressable>
              ) : (
                <View style={styles.row}>
                  <View style={styles.words}>
                    <Text style={styles.rowTitle}>{TITLE}</Text>
                    <Text style={[styles.rowSub, keepAll]} {...hangulWord}>
                      {SUB}
                    </Text>
                  </View>
                  <Toggle value={alert.on} onValueChange={alert.change} accessibilityLabel={TITLE} disabled={alert.locked} />
                </View>
              )}
              {/* 읽는 동안(다시 읽기도)에는 카드 자리만 둔다. 알림 날이 없으면(빈 목록, 못 읽음) 카드와 아래 한 줄을 그리지 않는다 */}
              {alert.loading ? (
                <View style={[styles.row, styles.daysLoading]}>
                  <ActivityIndicator color={colors.action} accessibilityLabel="상환 알림을 불러오는 중" />
                </View>
              ) : null}
              {days.length > 0 ? (
                <>
                  <AlertDays days={days} on={alert.on} />
                  <Text style={[styles.note, keepAll]} {...hangulWord}>
                    갚는 날 사이가 짧으면 그 안쪽 날만 알려요
                  </Text>
                </>
              ) : null}
            </View>
          </MePlate>

          <MePlate index={2} title="미리 보기">
            <View
              style={styles.preview}
              accessible
              accessibilityLabel="알림 예시. 바로바로, 3일 뒤 갚는 날이에요, 눌러서 갚을 약속을 확인해 보세요"
            >
              <View style={styles.app}>
                <Text style={styles.appText}>바</Text>
              </View>
              <View style={styles.previewWords}>
                <View style={styles.previewHead}>
                  <Text style={styles.previewApp}>바로바로</Text>
                  <Text style={styles.previewTime}>지금</Text>
                </View>
                <Text style={styles.rowTitle}>3일 뒤 갚는 날이에요</Text>
                <Text style={[styles.previewText, keepAll]} {...hangulWord}>
                  눌러서 갚을 약속을 확인해 보세요
                </Text>
              </View>
            </View>
          </MePlate>

          <MePlate index={3} title="약속 알림">
            <View style={[styles.row, styles.fixedRow]} accessible accessibilityLabel="약속 알림, 늘 켜짐. 초대부터 체결까지, 약속 알림은 꺼지지 않아요">
              <View style={styles.words}>
                <Text style={styles.rowTitle}>약속 알림</Text>
                <Text style={[styles.rowSub, keepAll]} {...hangulWord}>
                  {'초대부터 체결까지,\n약속 알림은 꺼지지 않아요'}
                </Text>
              </View>
              <View style={styles.fixed}>
                <LockMark size={size.backIcon} color={colors.mutedSoft} />
                <Text style={styles.fixedText}>늘 켜짐</Text>
              </View>
            </View>
          </MePlate>
        </View>

        <Text style={[styles.foot, keepAll]} {...hangulWord}>
          상대에게는 내 알림 설정이 보이지 않아요
        </Text>
      </Page>
    </>
  );
}
