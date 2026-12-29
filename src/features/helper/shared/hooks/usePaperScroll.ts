// 원문 종이를 끝까지 내렸는지 재는 것: 7m s4b(SignNewPaper)와 묶음 서명(BatchSign)이 같이 쓴다. 주인 탁유진(18번, 27번에서 나눔)
// 종이 묶음의 자리(paperTop)와 그 안 끝 표시의 자리(markerY)가 화면에 들어오면 끝까지 읽은 것이다. 재기 전에는 null.

import { useCallback, useRef, type ComponentRef } from 'react';
import { useWindowDimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView } from 'react-native';

import { reachedEnd } from '@/features/sign/shared/hooks/signSubmit';

/** 펼친 원문을 화면 위에서 조금 띄워 보인다 */
const SCROLL_GAP = 12;
/** 앱바, 진행바 자리(스크롤이 없을 때 화면 높이에서 뺌) */
const TOP_CHROME = 140;

type Options = {
  /** 이미 끝까지 읽음 */
  done: boolean;
  onEnd: () => void;
  /** 종이가 처음 그려지면 그 자리로 내린다(7m 은 s4 아래로 펼친다) */
  jump?: boolean;
};

export function usePaperScroll({ done, onEnd, jump = false }: Options) {
  const { height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const paperTop = useRef<number | null>(null);
  const markerY = useRef<number | null>(null);
  const lastScroll = useRef<{ offsetY: number; viewportHeight: number } | null>(null);

  const scrollToPaper = (animated: boolean) => {
    if (paperTop.current !== null) scrollRef.current?.scrollTo({ y: Math.max(0, paperTop.current - SCROLL_GAP), animated });
  };
  /** 스크롤이 아직 없으면 맨 위에서 화면 높이만큼 보인다고 본다 */
  const judgeEnd = () => {
    if (done || paperTop.current === null || markerY.current === null) return;
    const scroll = lastScroll.current ?? { offsetY: 0, viewportHeight: Math.max(0, windowHeight - TOP_CHROME) };
    if (reachedEnd(scroll, paperTop.current + markerY.current)) onEnd();
  };

  return {
    scrollRef,
    scrollToPaper,
    placePaper: (event: LayoutChangeEvent) => {
      const first = paperTop.current === null;
      paperTop.current = event.nativeEvent.layout.y;
      // 처음 펼쳤거나 s4c 에서 돌아왔을 때 원문 자리로
      if (first && jump) scrollToPaper(true);
      judgeEnd();
    },
    placeEnd: (event: LayoutChangeEvent) => {
      markerY.current = event.nativeEvent.layout.y;
      judgeEnd();
    },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, layoutMeasurement } = event.nativeEvent;
      lastScroll.current = { offsetY: contentOffset.y, viewportHeight: layoutMeasurement.height };
      judgeEnd();
    },
    /** 원문이 바뀌어 처음부터 다시 읽는다. 종이 자리는 그대로다 */
    reread: useCallback(() => {
      markerY.current = null;
      lastScroll.current = null;
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
    /** 화면이 통째로 바뀐다. 다음에 원문이 다시 그려지면 그 자리로 옮기게 잰 값을 비운다 */
    toTop: useCallback(() => {
      paperTop.current = null;
      markerY.current = null;
      lastScroll.current = null;
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
  };
}
