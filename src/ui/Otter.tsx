// 수달 자리: 큰 문장 오른쪽(side) 또는 끝 화면 가운데(center), 말풍선 없음, 주인 진성민
// 결 규칙 1절: ① 끝, 결과 화면 = 가운데 큰 수달 + 아래 큰 제목, ② 입력 화면 = 큰 문장 오른쪽 수달(판 앞, 앞발이 판 윗선에 걸침),
// ③ 판단 화면 = 수달 없음. 그림은 assets/otter 32장(피그마 NOD 목업 수달 29종 + 12.09 에 내보낸 악수 그림자 판 + 12.20 돈 건네는 수달 + F5f 달력 보는 수달,
// 목록은 src/ui/README.md). 포즈는 35개: peekHome, sad, pinky 는 옛 이름을 남긴 것으로 각각 peek, comfort, pinkyFull 과 같은 파일을 쓴다
// (옛 sad, pinky 판은 아래가 잘리고 떨어진 조각이 있어 12.15 판으로 바꿈).
// side 로 판 윗선에 걸치려면 수달을 담은 줄(큰 문장 줄)에 zIndex 를 줘 다음 판보다 앞에 그린다(갤러리 headlineRow).

import { Image, type ImageSourcePropType } from 'react-native';

import { styles } from './Otter.styles';
import { size } from './theme';

/**
 * 포즈 이름 = assets/otter 파일 이름(otter- 뒤, 낱말은 대문자로 이음). ratio = @2x 폭 / 높이.
 * 이름 규칙 예외: handshake = otter-handshake-duo(그림자 포함), handshakeFlat = otter-handshake-duo-flat(그림자 없음),
 * 옛 이름 peekHome, sad, pinky 는 파일이 따로 없고 peek, comfort, pinkyFull 의 파일을 함께 쓴다.
 */
const SOURCES = {
  /** 판 위로 고개 내밈, 체크 배지(기본). 7번, F1~F10 대부분 */
  peek: { source: require('../../assets/otter/otter-peek.png'), ratio: 320 / 310 },
  /** 옛 이름. peek 와 같은 파일 */
  peekHome: { source: require('../../assets/otter/otter-peek.png'), ratio: 320 / 310 },
  /** 판 위로 고개, 땀 흘리는 아쉬운 얼굴. 7b, F1, F10 */
  peekSweat: { source: require('../../assets/otter/otter-peek-sweat.png'), ratio: 320 / 310 },
  /** 옛 이름. comfort 와 같은 파일 */
  sad: { source: require('../../assets/otter/otter-comfort.png'), ratio: 254 / 320 },
  /** 걱정스런 얼굴로 두 손 모음, 전신. 7c, F3c, F3d, F3f, F4b, F4m, F8, F10f */
  comfort: { source: require('../../assets/otter/otter-comfort.png'), ratio: 254 / 320 },
  /** 옛 이름. pinkyFull 과 같은 파일 */
  pinky: { source: require('../../assets/otter/otter-pinky-full.png'), ratio: 290 / 320 },
  /** 새끼손가락 약속, 전신. 7d, F2a, F4c, F4e, F4h */
  pinkyFull: { source: require('../../assets/otter/otter-pinky-full.png'), ratio: 290 / 320 },
  /** 악수하는 두 수달, 그림자 포함. F1a */
  handshake: { source: require('../../assets/otter/otter-handshake-duo.png'), ratio: 704 / 576 },
  /** 악수하는 두 수달, 그림자 없음 */
  handshakeFlat: { source: require('../../assets/otter/otter-handshake-duo-flat.png'), ratio: 704 / 572 },
  /** 종이와 연필. 7a s1 s2, 7b s2 */
  paper: { source: require('../../assets/otter/otter-paper.png'), ratio: 308 / 320 },
  /** 종이와 돋보기(입금 확인). F6c */
  paperMagnifier: { source: require('../../assets/otter/otter-paper-magnifier.png'), ratio: 307 / 320 },
  /** 휴대폰 들기, 전신. 7a s3, 7b s1, F2, F3, F4e, F4f */
  phone: { source: require('../../assets/otter/otter-phone.png'), ratio: 255 / 320 },
  /** 서명된 서류와 통장. 7d, F10b, F1c */
  document: { source: require('../../assets/otter/otter-document.png'), ratio: 285 / 320 },
  /** 안경 쓰고 서류 읽기 */
  glassesRead: { source: require('../../assets/otter/otter-glasses-read.png'), ratio: 307 / 320 },
  /** 만세(기쁨). F1, F4f, F6b, F9c */
  handsUp: { source: require('../../assets/otter/otter-hands-up.png'), ratio: 293 / 320 },
  /** 손 흔들기(인사). F1b, F2c */
  wave: { source: require('../../assets/otter/otter-wave.png'), ratio: 268 / 320 },
  /** 지갑. F1c, F4j */
  wallet: { source: require('../../assets/otter/otter-wallet.png'), ratio: 265 / 320 },
  /** 돋보기 들고 반짝. F1h, F2b */
  magnifier: { source: require('../../assets/otter/otter-magnifier.png'), ratio: 272 / 320 },
  /** 카드와 엄지척. F3a, F3b, F6a */
  card: { source: require('../../assets/otter/otter-card.png'), ratio: 276 / 320 },
  /** 턱 괴고 생각. F3a, F3b, F5d */
  chin: { source: require('../../assets/otter/otter-chin.png'), ratio: 252 / 320 },
  /** 머리 긁적이며 땀(곤란), 전신. F5a, F5c, F5d, F8b */
  scratchSweat: { source: require('../../assets/otter/otter-scratch-sweat.png'), ratio: 266 / 320 },
  /** 금색 동전 */
  coin: { source: require('../../assets/otter/otter-coin.png'), ratio: 317 / 320 },
  /** 서류와 돈다발을 건네는 수달(12.20 F6a 「수달 돈 건네는 (3D 변형)」 2308:135, 2308:255, 140x140). 원본 300x300(@3x 그대로, @2x 200) */
  handMoney: { source: require('../../assets/otter/otter-hand-money.png'), ratio: 200 / 200 },
  /** 종 울리는 수달, 전신 */
  bell: { source: require('../../assets/otter/otter-bell.png'), ratio: 284 / 320 },
  /** 종과 수달 상반신(알림함). F9a, F9b */
  bellHalf: { source: require('../../assets/otter/otter-bell-half.png'), ratio: 480 / 359 },
  /** 달력 28일 → 9일. 7j */
  calendar: { source: require('../../assets/otter/otter-calendar.png'), ratio: 400 / 302 },
  /** 달력을 보며 돈다발을 든 수달(피그마 F5f 2301:206, 140x140 안 가운데). 오른쪽과 아래가 캔버스 끝. F5f */
  calendarMoney: { source: require('../../assets/otter/otter-calendar-money.png'), ratio: 600 / 565 },
  /** 엎드려 나는 전신, 가로로 긴 그림. F4c, F4h */
  dash: { source: require('../../assets/otter/otter-dash.png'), ratio: 480 / 287 },
  /** 카카오톡 폰 들고 윙크. F10c */
  kakao: { source: require('../../assets/otter/otter-kakao.png'), ratio: 400 / 347 },
  /** 프로필 배지와 연필. F10a */
  profile: { source: require('../../assets/otter/otter-profile.png'), ratio: 400 / 388 },
  /** 노트북 + 아이디 말풍선(책상 포함). F1h */
  laptopId: { source: require('../../assets/otter/otter-laptop-id.png'), ratio: 480 / 319 },
  /** 노트북 + 비밀번호 말풍선. F10d, F10g, F1h, F1i */
  laptopPassword: { source: require('../../assets/otter/otter-laptop-password.png'), ratio: 480 / 359 },
  /** 파란 통장과 돈다발. F1c. 원본 잘림 */
  bankbook: { source: require('../../assets/otter/otter-bankbook.png'), ratio: 320 / 317 },
  /** 자물쇠 PIN 폰과 돈다발. F1d. 원본 잘림 */
  pin: { source: require('../../assets/otter/otter-pin.png'), ratio: 320 / 318 },
  /** 돋보기 화면 폰과 돈다발. F1h. 원본 잘림 */
  findId: { source: require('../../assets/otter/otter-find-id.png'), ratio: 320 / 318 },
} satisfies Record<string, { source: ImageSourcePropType; ratio: number }>;

export type OtterPose = keyof typeof SOURCES;

/** 모든 포즈(갤러리용) */
export const OTTER_POSES = Object.keys(SOURCES) as OtterPose[];

/**
 * 원본 그림 자체가 잘린 포즈. 다시 받기 전까지 판 뒤에 걸치는 자리(side)에만 쓴다.
 * calendarMoney 는 오른쪽과 아래, bankbook, pin, findId 는 위, 아래, 오른쪽, pinkyFull(과 같은 파일인 pinky)은 아래가 캔버스 끝에서 평평하게 잘림(목록.md 「아래가 잘린 구도」)
 */
export const CROPPED_POSES: readonly OtterPose[] = ['calendarMoney', 'bankbook', 'pin', 'findId', 'pinkyFull', 'pinky'];

type Props = {
  pose: OtterPose;
  /** side = 큰 문장 오른쪽, 판 윗선에 걸침. center = 끝 화면 가운데. 기본 side */
  place?: 'side' | 'center';
  /** 폭. 기본 side 104, center 120 */
  width?: number;
};

export function Otter({ pose, place = 'side', width }: Props) {
  const w = width ?? (place === 'center' ? size.otterCenter : size.otterSide);
  const { source, ratio } = SOURCES[pose];
  return (
    <Image
      source={source}
      style={[place === 'center' ? styles.center : styles.side, { width: w, height: w / ratio }]}
      resizeMode="contain"
      aria-hidden
    />
  );
}
