// 수달 자리: 큰 문장 오른쪽(side) 또는 끝 화면 가운데(center), 말풍선 없음, 주인 진성민
// 결 규칙 1절: ① 끝, 결과 화면 = 가운데 큰 수달 + 아래 큰 제목, ② 입력 화면 = 큰 문장 오른쪽 수달(판 앞, 앞발이 판 윗선에 걸침),
// ③ 판단 화면 = 수달 없음. 그림은 assets/otter 에 있는 것만 쓴다. 12.15 피그마의 새 포즈 중 assets 에 없는 것은
// 같은 크기 빈 자리로 두고(MISSING_POSES), 그림이 들어오면 SOURCES 에 한 줄 더한다.
// side 로 판 윗선에 걸치려면 수달을 담은 줄(큰 문장 줄)에 zIndex 를 줘 다음 판보다 앞에 그린다(갤러리 headlineRow).

import { Image, View, type ImageSourcePropType } from 'react-native';

import { styles } from './Otter.styles';
import { size } from './theme';

/** assets/otter 에 있는 포즈 */
export type OtterPose = 'peek' | 'peekHome' | 'sad' | 'pinky' | 'handshake';

/** 12.15 피그마에 있지만 assets 에 아직 없는 포즈(피그마 노드) */
export type MissingOtterPose =
  /** 종이와 연필 S22-A 678:245 (F7a s1 s2, F7b s2) */
  | 'paper'
  /** 휴대폰 D1 882:750 (F7a s3, F7b s1) */
  | 'phone'
  /** 토닥 comfort 1663:869 (F3c, F4b, F4m) */
  | 'comfort'
  /** 서류 든 1611:41 (F4h) */
  | 'document';

const SOURCES: Record<OtterPose, { source: ImageSourcePropType; ratio: number }> = {
  peek: { source: require('../../assets/otter/otter-peek.png'), ratio: 256 / 248 },
  peekHome: { source: require('../../assets/otter/otter-peek-home.png'), ratio: 264 / 256 },
  sad: { source: require('../../assets/otter/otter-sad.png'), ratio: 238 / 200 },
  pinky: { source: require('../../assets/otter/otter-pinky.png'), ratio: 272 / 244 },
  handshake: { source: require('../../assets/otter/otter-handshake-duo.png'), ratio: 704 / 576 },
};

/** 빈 자리 크기(피그마 폭 x 높이 비율) */
const MISSING_RATIO: Record<MissingOtterPose, number> = {
  paper: 112 / 103,
  phone: 84 / 106,
  comfort: 118 / 149,
  document: 104 / 109,
};

export const MISSING_POSES = Object.keys(MISSING_RATIO) as MissingOtterPose[];

type Props = {
  pose: OtterPose | MissingOtterPose;
  /** side = 큰 문장 오른쪽, 판 윗선에 걸침. center = 끝 화면 가운데. 기본 side */
  place?: 'side' | 'center';
  /** 폭. 기본 side 104, center 120 */
  width?: number;
};

function isMissing(pose: Props['pose']): pose is MissingOtterPose {
  return pose in MISSING_RATIO;
}

export function Otter({ pose, place = 'side', width }: Props) {
  const w = width ?? (place === 'center' ? size.otterCenter : size.otterSide);
  const placeStyle = place === 'center' ? styles.center : styles.side;
  if (isMissing(pose)) {
    const h = w / MISSING_RATIO[pose];
    return <View style={[placeStyle, styles.missing, __DEV__ && styles.missingDev, { width: w, height: h }]} aria-hidden />;
  }
  const { source, ratio } = SOURCES[pose];
  return <Image source={source} style={[placeStyle, { width: w, height: w / ratio }]} resizeMode="contain" aria-hidden />;
}
