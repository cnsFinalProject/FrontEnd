// 손서명칸, 피그마 「1208 프론트」 F4c s2 1860:2153(서명칸 「여기에 손으로 이름을 써 주세요」), s2 켜짐 1860:2237(「다시 쓰기」), 주인 진성민
// 새 패키지 없이 그린다: 손가락 움직임은 react-native 의 PanResponder, 선은 이미 있는 react-native-svg 의 Path(둘 다 Expo Go 에 들어 있음).
// 선(strokes)은 화면이 들고 있어(제어 부품) 본인 확인(s5)으로 갔다가 「원문으로 돌아가기」로 와도 남는다.
// 그리는 동안은 바깥 스크롤을 멈춰야 한다(onDrawingChange). 안 멈추면 세로로 긋는 선이 스크롤로 넘어간다.
// 서명 그림은 PNG 로 만들어(react-native-svg 의 toDataURL. 앱은 네이티브 모듈 RNSVGSvgViewModule, 웹은 canvas) 서명 요청(API-CTR-22)에 싣는다.
// 그림은 메모리에만 두고 저장소, 로그에 남기지 않는다.

import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { type GestureResponderEvent, PanResponder, Platform, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { colors } from '../theme';
import { keepAll } from '../textWrap';
import { styles, webPadStyle } from './SignaturePad.styles';
import { type SignPoint, type SignStroke, strokePath } from './signatureStrokes';

export type SignaturePadHandle = {
  /** 지금 그림을 PNG base64(앞의 data: 없이)로. 못 만들면 null(시간 제한 3초) */
  toPngBase64: () => Promise<string | null>;
};

type Props = {
  /** 서명칸 위 이름 줄. 예: 「채권자 박도윤」 */
  label: string;
  strokes: SignStroke[];
  onChange: (strokes: SignStroke[]) => void;
  /** 손가락을 대고 있는 동안 true. 화면이 바깥 스크롤을 멈춘다 */
  onDrawingChange?: (drawing: boolean) => void;
  disabled?: boolean;
};

/** PNG 를 만들 때 기다리는 시간. 웹 canvas 가 그림을 못 읽으면 콜백이 오지 않는다 */
const PNG_TIMEOUT_MS = 3_000;

/** 그림 크기(서명칸 안). 높이는 styles.pad 와 같다 */
export const PAD_HEIGHT = 112;

type SvgWithDataUrl = { toDataURL: (callback: (base64: string) => void, options?: { width?: number; height?: number }) => void };

export const SignaturePad = forwardRef<SignaturePadHandle, Props>(function SignaturePad({ label, strokes, onChange, onDrawingChange, disabled }, ref) {
  const svgRef = useRef<SvgWithDataUrl | null>(null);
  const width = useRef(0);
  // 응답자(PanResponder)는 한 번만 만들므로 최신 값은 ref 로 읽는다
  const latest = useRef({ strokes, onChange, onDrawingChange, disabled });
  latest.current = { strokes, onChange, onDrawingChange, disabled };

  const pointOf = (event: GestureResponderEvent): SignPoint => {
    const { locationX, locationY } = event.nativeEvent;
    return { x: Math.max(0, Math.min(width.current || locationX, locationX)), y: Math.max(0, Math.min(PAD_HEIGHT, locationY)) };
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !latest.current.disabled,
        onMoveShouldSetPanResponder: () => !latest.current.disabled,
        // 그리는 중에 바깥 스크롤이 손가락을 가져가지 않게
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (event) => {
          latest.current.onDrawingChange?.(true);
          latest.current.onChange([...latest.current.strokes, [pointOf(event)]]);
        },
        onPanResponderMove: (event) => {
          const all = latest.current.strokes;
          if (all.length === 0) return;
          const last = all[all.length - 1];
          latest.current.onChange([...all.slice(0, -1), [...last, pointOf(event)]]);
        },
        onPanResponderRelease: () => latest.current.onDrawingChange?.(false),
        onPanResponderTerminate: () => latest.current.onDrawingChange?.(false),
      }),
    [],
  );

  useImperativeHandle(ref, () => ({
    toPngBase64: () =>
      new Promise<string | null>((resolve) => {
        const svg = svgRef.current;
        if (!svg || latest.current.strokes.length === 0) return resolve(null);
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
          <Text style={styles.again} onPress={() => onChange([])} accessibilityRole="button" suppressHighlighting>
            다시 쓰기
          </Text>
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
        <Svg ref={svgRef as never} width="100%" height={PAD_HEIGHT} pointerEvents="none">
          <Rect x={0} y={0} width="100%" height={PAD_HEIGHT} fill={colors.surface} />
          {strokes.map((stroke, index) => (
            <Path key={index} d={strokePath(stroke)} fill="none" stroke={colors.ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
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
