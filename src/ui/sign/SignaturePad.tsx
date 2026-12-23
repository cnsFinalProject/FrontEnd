// 손서명칸, 피그마 「1208 프론트」 F4c s2 1860:2153(서명칸 「여기에 손으로 이름을 써 주세요」), s2 켜짐 1860:2237(「다시 쓰기」), 주인 진성민
// 새 패키지 없이 그린다: 손가락 움직임은 react-native 의 PanResponder, 선은 이미 있는 react-native-svg 의 Path(둘 다 Expo Go 에 들어 있음).
// 선은 이 부품 안 ref 에 바로 쌓는다. 움직임은 다시 그리기를 기다리지 않고 연달아 오므로, 그린 뒤에야 바뀌는 state 로 쌓으면 점이 빠지거나
// 앞 선에 붙는다(독립 점검). 그리기는 이 부품만 다시 그리고(화면 전체를 다시 그리지 않게), 손가락을 뗄 때와 「다시 쓰기」 때만 onCommit 으로
// 화면에 넘긴다. 화면은 받은 선을 들고 있다가 본인 확인(s5)에서 돌아오면 initialStrokes 로 다시 넘긴다. 화면이 지우려면 key 를 바꾼다.
// 그리는 동안은 바깥 스크롤을 멈춰야 한다(onDrawingChange). 손가락을 대고 있는 채로 이 부품이 사라지면 false 를 한 번 알린다.
// 서명 그림은 PNG 로 만들어(react-native-svg 의 toDataURL. 앱은 네이티브 모듈 RNSVGSvgViewModule, 웹은 canvas) 서명 요청(API-CTR-22)에 싣는다.
// 바탕은 칠하지 않는다(투명 PNG, 선만). 그림은 메모리에만 두고 저장소, 로그에 남기지 않는다.
// 선 좌표는 서명칸 폭이 아니라 PAD_VIEW_WIDTH 기준이다(viewBox). 서명한 뒤 칸 폭이 바뀌어도 서명 전체가 칸에 맞춰 보인다(signatureStrokes.ts).

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { type GestureResponderEvent, PanResponder, Platform, Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '../theme';
import { keepAll } from '../textWrap';
import { styles, webPadStyle } from './SignaturePad.styles';
import { PAD_VIEW_WIDTH, type SignPoint, type SignStroke, strokePath, toViewPoint } from './signatureStrokes';

export type SignaturePadHandle = {
  /** 지금 그림을 PNG base64(앞의 data: 없이)로. 못 만들면 null(시간 제한 3초) */
  toPngBase64: () => Promise<string | null>;
};

type Props = {
  /** 서명칸 위 이름 줄. 예: 「채권자 박도윤」 */
  label: string;
  /** 처음 그려 둘 선(본인 확인에서 돌아왔을 때) */
  initialStrokes?: SignStroke[];
  /** 손가락을 뗄 때, 「다시 쓰기」 때 지금 선 전체 */
  onCommit: (strokes: SignStroke[]) => void;
  /** 손가락을 대고 있는 동안 true. 화면이 바깥 스크롤을 멈춘다 */
  onDrawingChange?: (drawing: boolean) => void;
  disabled?: boolean;
};

/** PNG 를 만들 때 기다리는 시간. 웹 canvas 가 그림을 못 읽으면 콜백이 오지 않는다 */
const PNG_TIMEOUT_MS = 3_000;

/** 그림 크기(서명칸 안). 높이는 styles.pad 와 같다 */
export const PAD_HEIGHT = 112;

/** 「다시 쓰기」 누르는 자리를 넓힌다(글자 13 이라 작음) */
const AGAIN_HIT = { top: 12, bottom: 12, left: 12, right: 12 };

type SvgWithDataUrl = { toDataURL: (callback: (base64: string) => void, options?: { width?: number; height?: number }) => void };

export const SignaturePad = forwardRef<SignaturePadHandle, Props>(function SignaturePad({ label, initialStrokes, onCommit, onDrawingChange, disabled }, ref) {
  const svgRef = useRef<SvgWithDataUrl | null>(null);
  const width = useRef(0);
  /** 지금 선. 움직임마다 바로 쌓는다 */
  const live = useRef<SignStroke[]>(initialStrokes ?? []);
  const drawing = useRef(false);
  const [strokes, setStrokes] = useState<SignStroke[]>(live.current);
  // 응답자(PanResponder)는 한 번만 만들므로 최신 콜백은 ref 로 읽는다
  const latest = useRef({ onCommit, onDrawingChange, disabled });
  latest.current = { onCommit, onDrawingChange, disabled };

  const pointOf = (event: GestureResponderEvent): SignPoint => {
    const { locationX, locationY } = event.nativeEvent;
    return toViewPoint({ x: locationX, y: locationY }, width.current, PAD_HEIGHT);
  };
  const draw = (next: SignStroke[]) => {
    live.current = next;
    setStrokes(next);
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    latest.current.onDrawingChange?.(false);
    latest.current.onCommit(live.current);
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !latest.current.disabled,
        onMoveShouldSetPanResponder: () => !latest.current.disabled,
        // 그리는 중에 바깥 스크롤이 손가락을 가져가지 않게(안드로이드. iOS 는 화면이 스크롤을 멈춤)
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (event) => {
          drawing.current = true;
          latest.current.onDrawingChange?.(true);
          draw([...live.current, [pointOf(event)]]);
        },
        onPanResponderMove: (event) => {
          const all = live.current;
          if (!drawing.current || all.length === 0) return;
          draw([...all.slice(0, -1), [...all[all.length - 1], pointOf(event)]]);
        },
        onPanResponderRelease: end,
        onPanResponderTerminate: end,
      }),
    // pointOf, draw, end 는 ref 만 읽는다
    [],
  );

  // 그리는 도중 사라지면(원문 다시 받기 등) 바깥 스크롤이 멈춘 채 남지 않게
  useEffect(
    () => () => {
      if (drawing.current) latest.current.onDrawingChange?.(false);
    },
    [],
  );

  useImperativeHandle(ref, () => ({
    toPngBase64: () =>
      new Promise<string | null>((resolve) => {
        const svg = svgRef.current;
        if (!svg || live.current.length === 0) return resolve(null);
        const timer = setTimeout(() => resolve(null), PNG_TIMEOUT_MS);
        try {
          svg.toDataURL((base64) => {
            clearTimeout(timer);
            resolve(typeof base64 === 'string' && base64.length > 0 ? base64 : null);
          });
        } catch {
          clearTimeout(timer);
          resolve(null);
        }
      }),
  }));

  const drawn = strokes.length > 0;
  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.label}>{label}</Text>
        {drawn && !disabled ? (
          <Pressable
            onPress={() => {
              draw([]);
              onCommit([]);
            }}
            hitSlop={AGAIN_HIT}
            accessibilityRole="button"
            accessibilityLabel="다시 쓰기"
          >
            <Text style={styles.again}>다시 쓰기</Text>
          </Pressable>
        ) : null}
      </View>
      <View
        style={[styles.pad, Platform.OS === 'web' && webPadStyle]}
        onLayout={(event) => {
          width.current = event.nativeEvent.layout.width;
        }}
        accessible
        accessibilityLabel={drawn ? `${label} 서명칸, 서명했어요` : `${label} 서명칸, 손가락으로 이름을 써 주세요`}
        {...responder.panHandlers}
      >
        <Svg
          ref={svgRef as never}
          width="100%"
          height={PAD_HEIGHT}
          viewBox={`0 0 ${PAD_VIEW_WIDTH} ${PAD_HEIGHT}`}
          preserveAspectRatio="none"
          pointerEvents="none"
        >
          {strokes.map((stroke, index) => (
            // 가로만 늘이거나 줄이므로 선 굵기는 늘이지 않는다(non-scaling-stroke)
            <Path
              key={index}
              d={strokePath(stroke)}
              fill="none"
              stroke={colors.ink}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </Svg>
        {drawn ? null : (
          <View style={styles.placeholderBox} pointerEvents="none">
            <Text style={[styles.placeholder, keepAll]}>여기에 손으로 이름을 써 주세요</Text>
          </View>
        )}
      </View>
      <View style={styles.baseline} />
    </View>
  );
});
