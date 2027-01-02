// F10c 카카오 연결, 피그마 1208 프론트 12.10 판 1649:408(화면 1649:411), 주인 탁유진
// s1 「지금 상태」(내 아이디 ⊂⊃ 카카오 계정 「아직 비어 있어요」) + 「카카오 계정 연결하기」
// → 카카오 로그인(SDK, src/lib/kakao.ts) → a1 「이 카카오 계정을 연결할까요?」 → 「연결하기」(API-USR-15) → F10a + 토스트 「카카오를 연결했어요」.
// 이미 다른 아이디에 붙은 카카오면(KAKAO_ALREADY_LINKED) a2. 카카오 로그인 창을 닫으면 그대로 s1.
// 연결 끊기는 없다(12.08 결정, 명세에도 끊기 API 없음). 이미 연결된 상태의 F10c 는 피그마에 없어 카카오 칸을 「연결됨」으로 두고 버튼을 뺀다.
// 목업 모드에서는 판 위에 「테스트 연결, 실제 카카오 계정이 아니에요」를 보인다(AGENTS.md, 모의 인증은 화면에 표시).
// 들어오는 길: F10a 「카카오 연결」, 가입 끝 F1d a3 「카카오톡 연동하시겠어요?」(F1d 를 만들 때 잇는다).

import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { isApiError, USE_MOCK } from '@/api/client';
import { useLinkKakao, useMe } from '@/api/user';
import { requestKakaoAuth } from '@/lib/kakao';
import { sealOnce } from '@/lib/sealOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { KakaoLinkRequest } from '@/types';
import { initialOf } from '@/ui/Avatar';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { colors } from '@/ui/theme';
import { toast } from '@/ui/toast';

import KakaoMark from '../../../assets/icons/icon-kakao.svg';
import { A1LinkKakao, A2KakaoTaken } from './F10cKakao.dialogs';
import { styles } from './F10cKakao.styles';
import { LinkIcon } from './parts/MeIcons';
import { MePlate } from './parts/MePlate';

export function F10cKakao() {
  const me = useMe();
  const link = useLinkKakao();
  const once = useSingleFlight();
  const [authorizing, setAuthorizing] = useState(false);
  const [auth, setAuth] = useState<KakaoLinkRequest | null>(null);
  const [takenOpen, setTakenOpen] = useState(false);

  const linked = me.data?.kakaoLinked ?? false;
  const name = me.data?.name ?? '';

  // F10a 로 돌아간다. 주소로 바로 열어 스택에 F10a 가 없으면 F10a 로 바꾼다(dismissTo)
  const backToMe = () => router.dismissTo('/(tabs)/me');

  const startKakao = async () => {
    if (authorizing) return;
    setAuthorizing(true);
    try {
      const result = await requestKakaoAuth();
      if (result) setAuth(result);
    } catch (error) {
      toast(isApiError(error) ? error.message : '카카오 로그인을 하지 못했어요');
    } finally {
      setAuthorizing(false);
    }
  };

  const confirmLink = () => {
    if (!auth) return;
    once((done) => {
      // 화면이 가려져 아래 콜백이 불리지 않아도 잠금은 풀리게, 요청 자체가 끝날 때 done
      void link
        .mutateAsync(sealOnce(auth), {
          onSuccess: () => {
            setAuth(null);
            backToMe();
            toast('카카오를 연결했어요');
          },
          onError: (error) => {
            setAuth(null);
            if (isApiError(error) && error.code === 'KAKAO_ALREADY_LINKED') setTakenOpen(true);
            else toast('카카오를 연결하지 못했어요', { sub: '잠시 뒤 다시 해 주세요' });
          },
        })
        .then(done, done);
    });
  };

  return (
    <Page title="카카오 연결">
      <View style={styles.head}>
        <BubbleHeader otter="kakao" lead={{ kind: 'note', text: '내 정보' }} title={'카카오로도 바로\n들어올 수 있어요'} />
      </View>
      <MePlate title="지금 상태">
        {USE_MOCK ? <Text style={styles.testNote}>테스트 연결, 실제 카카오 계정이 아니에요</Text> : null}
        <View style={styles.tile}>
          <View style={styles.cell} accessible accessibilityLabel={`내 아이디, ${me.data?.loginId ?? ''}`}>
            <View style={styles.avatar} aria-hidden>
              <Text style={styles.initial}>{initialOf(name)}</Text>
            </View>
            <Text style={styles.cellLabel}>내 아이디</Text>
            <Text style={styles.cellValue} numberOfLines={1}>
              {me.data?.loginId ?? ''}
            </Text>
          </View>
          <View style={styles.link}>
            <LinkIcon color={colors.muted} />
          </View>
          <View style={styles.cell} accessible accessibilityLabel={`카카오 계정, ${linked ? '연결됨' : '아직 비어 있어요'}`}>
            <View style={styles.kakaoCircle} aria-hidden>
              <KakaoMark width={20} height={20} />
            </View>
            <Text style={styles.cellLabel}>카카오 계정</Text>
            <Text style={linked ? styles.cellValue : styles.cellEmpty}>{linked ? '연결됨' : '아직 비어 있어요'}</Text>
          </View>
        </View>
      </MePlate>
      {me.data && !linked ? (
        <View style={styles.bottom}>
          <Pressable
            onPress={() => void startKakao()}
            disabled={authorizing}
            accessibilityRole="button"
            accessibilityLabel="카카오 계정 연결하기"
            accessibilityState={{ disabled: authorizing, busy: authorizing }}
            style={({ pressed }) => [styles.kakaoButton, pressed && !authorizing && styles.kakaoPressed]}
          >
            {authorizing ? (
              <ActivityIndicator color={colors.kakaoText} accessibilityLabel="카카오 로그인 중" />
            ) : (
              <>
                <KakaoMark width={20} height={20} />
                <Text style={styles.kakaoLabel}>카카오 계정 연결하기</Text>
              </>
            )}
          </Pressable>
        </View>
      ) : null}
      {/* 내 정보 카드(F10a), 계좌 관리(F10b)와 같은 글과 버튼 */}
      {me.isError && !me.data ? (
        <View style={styles.message}>
          <Text style={styles.messageText}>내 정보를 불러오지 못했어요</Text>
          <Button kind="text" label="다시 불러오기" onPress={() => void me.refetch()} />
        </View>
      ) : null}
      <A1LinkKakao visible={auth !== null} busy={link.isPending} onClose={() => setAuth(null)} onLink={confirmLink} />
      <A2KakaoTaken visible={takenOpen} onClose={() => setTakenOpen(false)} />
    </Page>
  );
}
