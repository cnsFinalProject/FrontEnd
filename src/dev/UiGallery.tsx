// 공통 부품 갤러리(개발용), 주인 진성민
// src/ui 부품을 상태별로 한 화면에 세로로 늘어놓는다. 피그마 「1208 프론트」 12.15 결과 나란히 비교할 때 쓴다.
// 주소 app/dev/ui.tsx 가 __DEV__ 에서만 그린다. 이름은 가상 인물(이하린, 박도윤)만 쓴다.

import { useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import Bell from '../../assets/icons/bell.svg';
import DocumentIcon from '../../assets/icons/icon-document.svg';
import ReceiveIcon from '../../assets/icons/icon-receive.svg';
import type { BarView } from '@/domain/homeCards';
import { AccountChip } from '@/ui/AccountChip';
import { Avatar } from '@/ui/Avatar';
import { Badge } from '@/ui/Badge';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Choice } from '@/ui/Choice';
import { CountStepper } from '@/ui/CountStepper';
import { DateSheet } from '@/ui/DateSheet';
import { ContextBand } from '@/ui/ContextBand';
import { CountdownRow } from '@/ui/CountdownRow';
import { Field } from '@/ui/Field';
import { DashedLine } from '@/ui/DashedLine';
import { Highlight } from '@/ui/Highlight';
import { InfoPill } from '@/ui/InfoPill';
import { InstallmentBar } from '@/ui/InstallmentBar';
import { InstallmentEditor } from '@/ui/InstallmentEditor';
import { InstallmentList, type ScheduleItem } from '@/ui/InstallmentList';
import { EyeMark } from '@/ui/Marks';
import { MoneyTile } from '@/ui/MoneyTile';
import { NoticeBar } from '@/ui/NoticeBar';
import { CROPPED_POSES, OTTER_POSES, Otter } from '@/ui/Otter';
import { ProfilePill } from '@/ui/ProfilePill';
import { Segmented } from '@/ui/Segmented';
import { Page } from '@/ui/Page';
import { PinDots } from '@/ui/PinDots';
import { PinPad } from '@/ui/PinPad';
import { Row, RowPill } from '@/ui/Row';
import { Sheet } from '@/ui/Sheet';
import { StatusPill } from '@/ui/StatusPill';
import { StepCard } from '@/ui/StepCard';
import { StepProgress } from '@/ui/StepProgress';
import { SumRow } from '@/ui/SumRow';
import { TabIcon } from '@/ui/TabIcons';
import { toast } from '@/ui/toast';
import { Toggle } from '@/ui/Toggle';
import { usePinInput } from '@/ui/usePinInput';
import { colors, layout, radius, size, spacing, typography } from '@/ui/theme';

const FLOW = ['연결', '협상', '서명', '송금'];
const CHANGE = ['고치기', '확인', '답 기다림', '새 차용증'];
const REVIEW = ['보기', '답하기', '새 차용증'];
/** 12회차 막대 예: 7회차 이상은 이번 차례만 날짜. 날짜 없는 칸도 한 줄 높이, 「11/30」은 칸보다 길어 오른쪽으로 넘친다 */
const GALLERY_MANY_BARS: BarView[] = Array.from({ length: 12 }, (_, index) => ({
  key: String(index + 1),
  state: index < 10 ? 'paid' : index === 10 ? 'current' : 'future',
  date: index === 10 ? '11/30' : null,
}));
/** 12회차 연체가 연달아 있을 때: 오른쪽부터 남긴 날짜와 겹치는 앞 날짜(11회차 「11/30」)만 비운다. 막대 색은 그대로 */
const GALLERY_OVERDUE_BARS: BarView[] = Array.from({ length: 12 }, (_, index) => ({
  key: String(index + 1),
  state: index < 9 ? 'paid' : 'overdue',
  date: index === 9 ? '10/31' : index === 10 ? '11/30' : index === 11 ? '12/31' : null,
}));
/** 회차 막대 예: 낸 회차 둘, 연체 하나, 남은 하나 */
const GALLERY_BARS: BarView[] = [
  { key: '1', state: 'paid', date: '1/31' },
  { key: '2-1', state: 'paid', date: '2/28' },
  { key: '2-2', state: 'overdue', date: '2/28' },
  { key: '3', state: 'future', date: '3/31' },
];

// 나눈 회차가 있는 약속의 막대 아래 글(12.20 F6e 2321:334~337). 이번 차례 칸이 없어 모두 #5B6150
const GALLERY_BAR_NOTES: Record<string, string> = { '1': '1회 10만원', '2-1': '2-1회 7만원', '2-2': '2-2회 3만원', '3': '3회 10만원' };

type SheetCase = 'confirm' | 'warn' | 'danger' | 'dangerText' | 'one' | 'three' | 'tag' | null;

// 남은 시간 행을 늘 같은 글로 보이게 하는 고정 시각(2027-02-10 20:14 한국 시간)
const FIXED_NOW = Date.parse('2027-02-10T11:14:00Z');
const REASONS = [
  { value: 'MORE_INSTALLMENTS', label: '회차가 늘어나요' },
  { value: 'DATE', label: '날짜' },
  { value: 'AMOUNT', label: '금액' },
  { value: 'OTHER', label: '기타' },
] as const;
type Reason = (typeof REASONS)[number]['value'];

const SPLIT: ScheduleItem[] = [
  { key: '1', name: '1회차', date: '1월 31일', amount: '10만 원', paid: '냈어요' },
  {
    key: '2',
    name: '2회차',
    date: '2월 28일',
    amount: '10만 원',
    strike: true,
    badge: { label: '둘로 나눠요', tone: 'split' },
    children: [
      { key: '2-1', name: '2-1회차', date: '2월 28일', amount: '7만 2천 원' },
      { key: '2-2', name: '2-2회차', date: '3월 5일', amount: '2만 8천 원' },
    ],
  },
  { key: '3', name: '3회차', date: '3월 31일', amount: '10만 원' },
];

// 빌려준 사람(받은 쪽) 화면: 「받았어요」, 살구 칸 = 바꾸려는 회차(F7a s1 고른 회차)
const CHANGE_PICK: ScheduleItem[] = [
  { key: '1', name: '1회차', date: '1월 31일', amount: '10만 원', paid: '받았어요' },
  { key: '2', name: '2회차', date: '2월 28일', amount: '10만 원', tone: 'change', badge: { label: '바꿀 회차', tone: 'change' } },
  { key: '3', name: '3회차', date: '3월 31일', amount: '10만 원' },
];

// F7c 지금 일정: 거절된 안은 흰 칸 + 회색 줄기 + 나뉜 금액 줄 긋기
const REJECTED: ScheduleItem[] = [
  {
    key: '2',
    name: '2회차',
    date: '2월 28일',
    amount: '10만 원',
    badge: { label: '거절된 안', tone: 'rejected' },
    childTone: 'rejected',
    children: [
      { key: '2-1', name: '2-1회차', date: '2월 28일', amount: '7만 2천 원' },
      { key: '2-2', name: '2-2회차', date: '3월 5일', amount: '2만 8천 원' },
    ],
  },
  { key: '3', name: '3회차', date: '3월 31일', amount: '10만 원' },
];

/** buttons 면 버튼처럼 화면 좌우 20(layout.bottomButtonX), 아니면 판처럼 좌우 12(layout.plateX) */
function Section({ title, children, buttons }: { title: string; children: ReactNode; buttons?: boolean }) {
  // 제목은 모든 구역에서 같은 왼쪽 여백, 버튼 구역은 내용만 좌우 20
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={[styles.sectionBody, buttons ? styles.buttonX : null]}>{children}</View>
    </View>
  );
}

function Caption({ children }: { children: string }) {
  return <Text style={styles.caption}>{children}</Text>;
}

export function UiGallery() {
  const router = useRouter();
  const [sheet, setSheet] = useState<SheetCase>(null);
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<'lend' | 'borrow'>('lend');
  const [message, setMessage] = useState('나머지 2만 8천 원은 3월 2일까지 보내 주세요.');
  const [userId, setUserId] = useState('');
  const [reasons, setReasons] = useState<Reason[]>(['DATE']);
  // 짧은 남은 시간(QR)은 실제 시계로 3분
  const [qrDeadline] = useState(() => new Date(Date.now() + 3 * 60_000).toISOString());
  const [pressed, setPressed] = useState('');
  const [alarm, setAlarm] = useState(true);
  const [pinLocked, setPinLocked] = useState(false);
  // 회차 고치기(InstallmentEditor), 수 고르기(CountStepper), 날짜 고르기(DateSheet) 예시. 30만 원 3회, 4월 30일까지
  const [editorAmounts, setEditorAmounts] = useState([100_000, 100_000, 100_000]);
  const [count, setCount] = useState(3);
  const [dueOpen, setDueOpen] = useState(false);
  const [due, setDue] = useState('2027-04-30');
  // 누른 숫자는 보이지 않고 「다 눌렀어요」만 알린다(PIN 은 어디에도 남기지 않는다)
  const pin = usePinInput(useCallback(() => setPressed('PIN 6자리 다 누름'), []));
  const close = () => setSheet(null);
  const tap = (what: string) => () => setPressed(what);
  // 주소로 바로 열면 돌아갈 화면이 없어 원형 뒤로 버튼이 숨으므로, 갤러리는 늘 보이게 홈으로 보낸다
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/home'));

  return (
    <Page title="공통 부품 (개발용)" onBack={back} progress={<StepProgress steps={FLOW} current={2} />}>
      <View style={styles.body}>
        <Caption>{pressed ? `누름: ${pressed}` : '부품을 누르면 여기에 이름이 나와요'}</Caption>

        <Section title="Button" buttons>
          <Caption>주 버튼</Caption>
          <Button label="서명하기" onPress={tap('주 버튼')} />
          <Caption>처리 중(누르면 2초)</Caption>
          <Button
            label="30만 원 보내기"
            busy={busy}
            onPress={() => {
              setBusy(true);
              setTimeout(() => setBusy(false), 2000);
            }}
          />
          <Caption>꺼짐</Caption>
          <Button label="서명하기" disabled onPress={tap('꺼진 버튼')} />
          <Caption>흰 입체 버튼, 그림 있음 / 위험 글자 / 꺼짐</Caption>
          <Button kind="white" label="홈에서 기다리기" icon={<DocumentIcon width={size.icon} height={size.icon} />} onPress={tap('흰 버튼')} />
          <Button kind="white" danger label="연결 끊기" onPress={tap('흰 버튼 위험')} />
          <Button kind="white" disabled label="홈에서 기다리기" onPress={tap('흰 버튼 꺼짐')} />
          <Caption>흐림(이유 글과 같이, 12.18 F5a b2) / 좁은 흰 버튼(두 버튼 나란히, 12.19 F5c)</Caption>
          <Button label="일정 바꾸자고 하기" faded onPress={tap('흐린 버튼')} />
          <View style={styles.inline}>
            <View style={styles.flex}>
              <Button kind="white" compact label="일정 바꾸기 요청" onPress={tap('좁은 흰 버튼')} />
            </View>
            <View style={styles.flex}>
              <Button label="갚기" onPress={tap('주 버튼')} />
            </View>
          </View>
          <Caption>밑줄 글자 버튼 / 위험 / 꺼짐</Caption>
          <Button kind="text" label="질문으로 돌아가기" onPress={tap('글자 버튼')} />
          <Button kind="text" danger label="약속 취소" onPress={tap('글자 버튼 위험')} />
          <Button kind="text" disabled label="취소 요청 거두기" onPress={tap('글자 버튼 꺼짐')} />
        </Section>

        <Section title="StepProgress">
          <Caption>4칸, 첫 칸</Caption>
          <StepProgress steps={FLOW} current={0} />
          <Caption>4칸, 셋째 칸</Caption>
          <StepProgress steps={FLOW} current={2} />
          <Caption>4칸, 모두 끝</Caption>
          <StepProgress steps={FLOW} current={4} />
          <Caption>F7a 라벨</Caption>
          <StepProgress steps={CHANGE} current={1} />
          <Caption>3칸</Caption>
          <StepProgress steps={REVIEW} current={1} />
        </Section>

        <Section title="StepCard (판) + Card + Row">
          <Caption>판 머리 글 + 행 타일 오른쪽 다섯 가지(체크, 기다림, ›, 알약, 멈춤)</Caption>
          <StepCard label="서명 상태">
            <Card>
              <Row icon={<DocumentIcon width={size.icon} height={size.icon} />} title="박도윤 서명" sub="11월 19일 18:42:10" right="check" />
            </Card>
            <Card>
              <Row icon={<DocumentIcon width={size.icon} height={size.icon} />} title="이하린 서명" sub="기다리는 중" right="wait" />
            </Card>
            <Card>
              <Row
                icon={<DocumentIcon width={size.icon} height={size.icon} />}
                title="차용증"
                sub="이제 내려받을 수 있어요"
                right="chevron"
                onPress={tap('행 타일 ›')}
              />
            </Card>
            <Card>
              <Row
                icon={<DocumentIcon width={size.icon} height={size.icon} />}
                title="박도윤 서명"
                sub="먼저 서명해요"
                right={<RowPill label="내 차례" />}
              />
            </Card>
            <Card>
              <Row icon={<ReceiveIcon width={size.icon} height={size.icon} />} title="송금 멈춤" sub="취소 요청을 보냈어요" right="x" />
            </Card>
          </StepCard>

          <Caption>판 제목 + 체크, 노랑 칩, 오른쪽 큰 값</Caption>
          <StepCard title="앱이 확인한 것" checked>
            <Card>
              <Row
                tone="warn"
                icon={<Bell width={size.icon} height={size.icon} />}
                title="23시간 55분 남았어요"
                sub="11월 20일 18:53까지"
              />
            </Card>
            <Card>
              <Row title="빌릴 돈" sub="3번에 나눠 갚아요" right={<Text style={styles.value}>30만 원</Text>} />
            </Card>
          </StepCard>

          <Caption>나눈 타일(divided), 아이콘 없는 줄</Caption>
          <StepCard>
            <Card divided>
              <Row title="본인인증" sub="이하린, 11월 19일" right="check" />
              <Row title="주계좌" sub="모의은행" right="check" />
              <Row title="차용증 원문" sub="제1조~제6조" right="chevron" onPress={tap('나눈 줄 ›')} />
            </Card>
          </StepCard>

          <Caption>옛 머리줄(header, F2 12.10 틀) 끝남 / 아직 / 진한 번호(strong, F1m)</Caption>
          <StepCard header={{ index: 1, total: 5, title: '상대 확인', done: true }}>
            <Card padded>
              <Text style={styles.text}>머리줄은 선택이에요. 기본은 없음.</Text>
            </Card>
          </StepCard>
          <StepCard header={{ index: 2, total: 5, title: 'QR 보여 주기' }}>
            <Card padded>
              <Text style={styles.text}>배지에 번호, 오른쪽에 「2 / 5」.</Text>
            </Card>
          </StepCard>
          <StepCard header={{ index: 3, total: 5, title: '전자서명 약관', strong: true }}>
            <Card padded>
              <Text style={styles.text}>올리브 배지에 굵은 번호.</Text>
            </Card>
          </StepCard>
        </Section>

        <Section title="Sheet (알림창)" buttons>
          <Button kind="white" label="확인 알림창" onPress={() => setSheet('confirm')} />
          <Button kind="white" label="예외 알림창" onPress={() => setSheet('warn')} />
          <Button kind="white" label="위험 버튼 알림창" onPress={() => setSheet('danger')} />
          <Button kind="white" label="위험 보조 버튼 알림창" onPress={() => setSheet('dangerText')} />
          <Button kind="white" label="버튼 1개" onPress={() => setSheet('one')} />
          <Button kind="white" label="버튼 3개, 머리 없음" onPress={() => setSheet('three')} />
          <Button kind="white" label="머리 글 직접(tag), 위에 토스트" onPress={() => setSheet('tag')} />
        </Section>

        <Section title="NoticeBar (도착 띠)">
          <NoticeBar text="하린님이 QR을 찍었어요" onPress={tap('도착 띠')} />
          <NoticeBar text="도윤님이 서명했어요" progress={0.58} onPress={tap('도착 띠, 남은 시간')} />
          <NoticeBar text="하린님이 조건을 보냈어요" icon={<Bell width={size.icon} height={size.icon} />} onPress={tap('도착 띠, 종')} />
        </Section>

        <Section title="toast (토스트)" buttons>
          <Button kind="white" label="글만" onPress={() => toast('저장했어요')} />
          <Button
            kind="white"
            label="두 줄"
            onPress={() => toast('거절을 보냈어요', { sub: '하린님은 2월 27일까지 고쳐서 다시 보낼 수 있어요' })}
          />
          <Button
            kind="white"
            label="누를 것(4초)"
            onPress={() => toast('새 차용증 PDF가 준비됐어요', { action: { label: 'PDF 보기', onPress: () => setPressed('토스트 PDF 보기') } })}
          />
          <Button kind="white" label="되돌리기" onPress={() => toast('지웠어요', { undo: () => setPressed('토스트 되돌리기') })} />
        </Section>

        <Section title="Avatar, ProfilePill">
          <View style={styles.inline}>
            <Avatar name="이하린" />
            <Avatar name="박도윤" size="md" />
            <Avatar name="이하린" size="lg" />
          </View>
          <ProfilePill name="이하린" after="님에게 먼저 제안해요" />
          <ProfilePill name="박도윤" right={<InfoPill text="변경 3번 남음" strong="3번" />} />
        </Section>

        <Section title="ContextBand (맥락 띠)">
          <View style={styles.fullWidth}>
            <ContextBand name="이하린" line="30만 원 빌려주는 약속" tag="처음 맺는 약속" />
          </View>
          <View style={styles.fullWidth}>
            <ContextBand name="박도윤" line="30만 원 빌리는 약속" />
          </View>
        </Section>

        <Section title="InfoPill (정보 알약)">
          <InfoPill text="변경 3번 남음" strong="3번" />
          <InfoPill text="요청 1번 씀" />
        </Section>

        <Section title="Segmented (고르기 탭)">
          <Segmented
            options={[
              { value: 'lend', label: '나는 빌려줘요' },
              { value: 'borrow', label: '나는 빌려요' },
            ]}
            value={role}
            onChange={setRole}
            accessibilityLabel="역할 고르기"
          />
        </Section>

        <Section title="Toggle (켜기 끄기)">
          <View style={styles.inline}>
            <Text style={styles.text}>상환 알림</Text>
            <Toggle value={alarm} onValueChange={setAlarm} accessibilityLabel="상환 알림" />
            <Toggle value accessibilityLabel="잠긴 스위치(켜짐)" onValueChange={tap('잠긴 스위치')} disabled />
            <Toggle value={false} accessibilityLabel="잠긴 스위치(꺼짐)" onValueChange={tap('잠긴 스위치')} disabled />
          </View>
          <Caption>피그마는 켜짐만 있어 꺼짐은 고르기 탭 바닥 색으로, 오른쪽 둘은 disabled(35% 흐림)</Caption>
        </Section>

        <Section title="Toggle size=sm (홈 「완납 포함」)">
          <View style={styles.inline}>
            <Text style={styles.text}>완납 포함</Text>
            <Toggle size="sm" value={alarm} onValueChange={setAlarm} accessibilityLabel="완납 포함" />
          </View>
          <Caption>12.10 F1f 34x20, 꺼짐 #CBCABC. 누르는 범위는 md 와 같게 넓힌다</Caption>
        </Section>

        <Section title="StatusPill (상태 알약)">
          <View style={styles.inline}>
            <StatusPill role="lender" tone="overdue" front="연체" back="12일" />
            <StatusPill role="borrower" tone="overdue" front="연체" back="3일" />
          </View>
          <View style={styles.inline}>
            <StatusPill role="lender" tone="repaying" front="상환 중" back="D-7" />
            <StatusPill role="borrower" tone="repaying" front="상환 중" back="오늘" />
          </View>
          <View style={styles.inline}>
            <StatusPill role="lender" tone="waiting" front="서명 대기" />
            <StatusPill role="borrower" tone="done" front="완납" />
          </View>
          <Caption>왼쪽 받을(파랑), 오른쪽 갚을(살구). 갚을 연체는 진한 살구 #C9672A(12.16 결정)</Caption>
        </Section>

        <Section title="Badge, InstallmentBar, DashedLine (약속 상세)">
          <View style={styles.inline}>
            <Badge label="영수증 ›" onPress={tap('영수증 배지')} />
            <Badge label="이번 차례" tone="due" />
            <Badge label="예정" tone="quiet" />
            <Badge label="내 주계좌" tone="white" />
          </View>
          <InstallmentBar bars={GALLERY_MANY_BARS} />
          <InstallmentBar bars={GALLERY_OVERDUE_BARS} />
          <InstallmentBar bars={GALLERY_BARS} />
          <InstallmentBar bars={GALLERY_BARS} notes={GALLERY_BAR_NOTES} />
          <DashedLine />
          <Caption>12.18 F5a 2204:93 배지 28, 회차 막대 8(연체는 날짜만 빨강), 점선 1.5 #E2E4D4. 둘째 줄은 막대 아래 글(notes, 12.20 F6e)</Caption>
        </Section>

        <Section title="MoneyTile (받을 돈 / 갚을 돈)">
          <View style={styles.inline}>
            <View style={styles.flex}>
              <MoneyTile role="lender" won={390000} count={2} onPress={tap('받을 돈 타일')} />
            </View>
            <View style={styles.flex}>
              <MoneyTile role="borrower" won={28000} count={1} onPress={tap('갚을 돈 타일')} />
            </View>
          </View>
          <Caption>39만 원, 2만 8천 원처럼 만 원 아래도 한글로. 홈에서 누르면 아래 목록이 그쪽만</Caption>
        </Section>

        <Section title="TabIcon (하단 탭 아이콘)">
          <View style={styles.inline}>
            <TabIcon name="home" size={size.tabIcon} color={colors.action} />
            <TabIcon name="helper" size={size.tabIcon} color={colors.tabIcon} />
            <TabIcon name="calendar" size={size.tabIcon} color={colors.tabIcon} />
            <TabIcon name="me" size={size.tabIcon} color={colors.tabIcon} />
          </View>
          <Caption>선택 칸은 선이 #4E5738, 나머지 #59664D. 하단 탭 전체는 홈 화면에서 본다</Caption>
        </Section>

        <Section title="AccountChip (계좌 칩)">
          <View style={styles.inline}>
            <AccountChip owner="me" />
            <Text style={styles.text}>→</Text>
            <AccountChip owner="peer" peerName="하린" destination />
          </View>
          <View style={styles.inline}>
            <AccountChip owner="me" account={{ bankName: '모의은행', maskedNumber: '110-***-482910' }} />
          </View>
          <Caption>짙은 칩 = 돈이 들어가는 쪽(destination). 상대 칩에는 번호가 없다</Caption>
        </Section>

        <Section title="PinDots + PinPad (PIN)">
          <Card padded>
            <PinDots filled={pin.filled} tries={{ used: 0, max: 5 }} />
          </Card>
          <Card padded>
            <PinDots filled={4} tries={{ used: 2, max: 5 }} />
          </Card>
          <View style={styles.inline}>
            <Button kind="text" label="점 비우기" onPress={pin.clear} />
            <Button kind="text" label={pinLocked ? '잠금 풀기' : '보내는 중 잠그기'} onPress={() => setPinLocked((locked) => !locked)} />
          </View>
          <View style={styles.fullBleed}>
            <PinPad
              input={pin}
              lockedText={pinLocked ? '보내는 동안 숫자판은 잠겨요' : undefined}
              bottomHint="6자리가 다 들어가면 바로 넘어가요"
            />
          </View>
          <Caption>6자리가 차면 바로 넘기고(위 「누름」), 점 비우기 전까지 숫자판이 잠긴다. 숫자는 열 때마다, 「재배열」을 누를 때마다 섞인다</Caption>
        </Section>

        <Section title="Field (입력칸)">
          <StepCard>
            <Card padded>
              <Field
                label="도윤님께 보낼 말"
                value={message}
                onChangeText={setMessage}
                multiline
                maxLength={100}
                showCount
              />
            </Card>
            <Card padded>
              <Field label="상대 아이디" value={userId} onChangeText={setUserId} placeholder="예: harin_lee" help="영문 소문자와 숫자" />
            </Card>
            <Card padded>
              <Field label="상대 아이디" value="harin" onChangeText={() => undefined} error="찾는 사람이 없어요" />
            </Card>
            <Card padded>
              <Field label="꺼진 입력칸" value="수정할 수 없어요" onChangeText={() => undefined} disabled />
            </Card>
            <Card padded>
              <Field
                label="오른쪽 버튼(right)"
                value="barobaro"
                onChangeText={() => undefined}
                right={<EyeMark size={size.icon} color={colors.mutedSoft} />}
              />
            </Card>
          </StepCard>
        </Section>

        <Section title="Choice (고르기 칩)">
          <StepCard>
            <Card padded>
              <Choice title="거절 이유" hint="고르지 않아도 돼요" options={REASONS} selected={reasons} onChange={setReasons} />
            </Card>
          </StepCard>
          <Caption>꺼진 칩(disabled)</Caption>
          <StepCard>
            <Card padded>
              <Choice
                options={[
                  { value: 'A', label: '고를 수 있어요' },
                  { value: 'B', label: '고를 수 없어요', disabled: true },
                ]}
                selected={[]}
                onChange={() => undefined}
                accessibilityLabel="꺼진 칩 예시"
              />
            </Card>
          </StepCard>
          <Caption>{`고른 것: ${reasons.join(', ') || '없음'}`}</Caption>
        </Section>

        <Section title="CountdownRow (남은 시간 행)">
          <StepCard>
            <Card>
              <CountdownRow deadline="2027-02-11T11:09:00Z" now={FIXED_NOW} note="답이 없으면 지금 일정대로예요" />
            </Card>
            <Card>
              <CountdownRow tone="warn" deadline="2027-02-11T11:14:00Z" now={FIXED_NOW} note="안 보내면 자동으로 취소돼요" />
            </Card>
            <Card>
              <CountdownRow clock deadline={qrDeadline} note="QR이 바뀌어요" />
            </Card>
            <Card>
              <CountdownRow deadline="2027-02-10T10:00:00Z" now={FIXED_NOW} />
            </Card>
            <Card>
              <CountdownRow deadline="기한 없음" now={FIXED_NOW} note="(잘못된 기한 예시)" />
            </Card>
          </StepCard>
        </Section>

        <Section title="Highlight (형광 밑줄)">
          <Text style={styles.text}>
            하나라도 「네」를 고르면 <Highlight>서명을 멈춰요</Highlight>
          </Text>
          <Text style={styles.text}>
            안 보내면 <Highlight>자동으로 취소</Highlight>돼요
          </Text>
        </Section>

        <Section title="InstallmentList (회차 목록 칸)">
          <Caption>나누기: 냈어요, 둘로 나눠요 + 노랑 줄기, 지운 금액</Caption>
          <StepCard>
            <InstallmentList items={SPLIT} />
            <Card>
              <SumRow label="남은 돈" ok okText="그대로예요" amount="20만 원" />
            </Card>
          </StepCard>
          <Caption>바꿀 회차 고르기(받은 쪽): 받았어요, 살구 칸</Caption>
          <StepCard>
            <InstallmentList items={CHANGE_PICK} />
          </StepCard>
          <Caption>거절된 안(F7c): 흰 칸 + 회색 줄기 + 나뉜 금액 줄 긋기</Caption>
          <StepCard>
            <InstallmentList items={REJECTED} />
            <Card>
              <SumRow label="남은 돈" ok okText="그대로예요" amount="20만 원" />
            </Card>
          </StepCard>
        </Section>

        <Section title="InstallmentEditor + CountStepper + DateSheet (회차 고치기)">
          <StepCard>
            <Card>
              <Row title="갚을 기한" sub="이날까지 다 갚아요" right={due.replace(/-/g, '.')} onPress={() => setDueOpen(true)} />
            </Card>
            <Card>
              <CountStepper label="몇 번에 나눠 갚을까요" hint="처음엔 똑같이 나눠요, 최대 12회까지" value={count} min={1} max={12} unit="회" onChange={setCount} />
            </Card>
            <InstallmentEditor
              lines={['2/28', '3/31', '4/30'].map((date, i) => ({ key: String(i), name: `${i + 1}회차`, date, amount: editorAmounts[i] }))}
              total={300_000}
              okText="빌릴 돈과 같아요"
              onChangeAmount={(key, amount) => setEditorAmounts((list) => list.map((value, i) => (String(i) === key ? amount : value)))}
              onReset={() => {
                setEditorAmounts([100_000, 100_000, 100_000]);
                toast('10만 원씩 똑같이 나눴어요');
              }}
            />
          </StepCard>
          <DateSheet
            visible={dueOpen}
            title="갚을 기한"
            value={due}
            min="2026-12-18"
            note="이날까지 다 갚아요"
            onPick={(date) => {
              setDue(date);
              setDueOpen(false);
            }}
            onClose={() => setDueOpen(false)}
          />
        </Section>

        <Section title="SumRow (합계 줄)">
          <StepCard>
            <Card>
              <SumRow label="합계" ok amount="10만 원" />
            </Card>
            <Card>
              <SumRow label="합계" ok={false} badText="1만 원 모자라요" amount="9만 원" />
            </Card>
            <Card>
              <SumRow label="합계" ok={false} badText="1만 원 넘어요" amount="11만 원" />
            </Card>
          </StepCard>
        </Section>

        <Section title="BubbleHeader (머리 말풍선)">
          <Caption>기본(12.16 새 규격): 사람 줄, Jua 21, 수달 128, 판과 안 겹침(F2a s1)</Caption>
          <View>
            <BubbleHeader otter="peek" lead={{ kind: 'person', name: '박도윤', text: '님, 편한 방식으로 골라요' }} title={'상대와 지금\n같이 있나요?'} />
            <StepCard>
              <Card padded>
                <Text style={styles.text}>머리 아래 16 띄우고 판</Text>
              </Card>
            </StepCard>
          </View>
          <Caption>작은 라벨 줄(이름 없는 설명)</Caption>
          <BubbleHeader otter="phone" lead={{ kind: 'note', text: '모의 송금' }} title="주계좌에서 바로 보내요" />
          <Caption>첫 줄 없음</Caption>
          <BubbleHeader otter="phone" title="제안을 보냈어요" />
          <Caption>otterSide right: 말풍선 왼쪽, 수달 오른쪽, 꼬리 모서리도 오른쪽(F10d)</Caption>
          <BubbleHeader otter="laptopPassword" otterSide="right" lead={{ kind: 'note', text: '내 정보' }} title="비밀번호를 바꿔요" />
          <Caption>옛 12.10 틀(titleSize sm, overlap): 지금 쓰는 화면 없음</Caption>
          <View>
            <BubbleHeader otter="peek" lead={{ kind: 'note', text: '도윤님, 편한 방식으로 골라요' }} title={'상대와 지금\n같이 있나요?'} titleSize="sm" overlap />
            <StepCard>
              <Card padded>
                <Text style={styles.text}>판 윗선에 수달이 걸쳐요</Text>
              </Card>
            </StepCard>
          </View>
        </Section>

        <Section title="Otter (수달 자리)">
          <Caption>큰 문장 오른쪽, 판 윗선에 걸침(side)</Caption>
          <View>
            <View style={styles.headlineRow}>
              <Text style={styles.headline}>{'어느 회차를\n바꿀까요?'}</Text>
              <Otter pose="paper" />
            </View>
            <StepCard>
              <Card padded>
                <Text style={styles.text}>수달 앞발이 판 위에 얹혀요</Text>
              </Card>
            </StepCard>
          </View>
          <Caption>끝 화면 가운데(center)</Caption>
          <Otter pose="handsUp" place="center" />
          <Text style={[styles.headline, styles.center]}>{'2회차 일정이\n바뀌었어요'}</Text>
          <Caption>{`모든 포즈 ${OTTER_POSES.length}개(이름 뒤 * = 원본 잘림)`}</Caption>
          <View style={styles.poseGrid}>
            {OTTER_POSES.map((pose) => (
              <View key={pose} style={styles.poseCell}>
                <View style={styles.poseImage}>
                  <Otter pose={pose} place="center" width={64} />
                </View>
                <Text style={styles.poseName} numberOfLines={1}>
                  {CROPPED_POSES.includes(pose) ? `${pose}*` : pose}
                </Text>
              </View>
            ))}
          </View>
        </Section>
      </View>

      <Sheet
        visible={sheet === 'confirm'}
        title="약속을 취소할까요?"
        body={'하린님이 서명하기 전이라 취소할 수 있어요.\n차용증은 만들어지지 않아요.'}
        primary={{ label: '약속 취소하기', onPress: close }}
        secondary={{ label: '계속 기다리기', onPress: close }}
        onClose={close}
      />
      <Sheet
        visible={sheet === 'warn'}
        tone="warn"
        title="본인 확인이 안 됐어요"
        body="이름과 휴대폰 번호를 다시 확인해 주세요."
        primary={{ label: '다시 확인하기', onPress: close }}
        secondary={{ label: '원문으로 돌아가기', onPress: close }}
        onClose={close}
      />
      <Sheet
        visible={sheet === 'danger'}
        title="연결을 끊을까요?"
        body="끊으면 처음부터 다시 연결해야 해요."
        primary={{ label: '연결 끊기', danger: true, onPress: close }}
        secondary={{ label: '계속 연결하기', onPress: close }}
        onClose={close}
      />
      <Sheet
        visible={sheet === 'dangerText'}
        title="고친 일정을 버릴까요?"
        body="지금 나가면 고친 날짜와 금액이 사라져요."
        primary={{ label: '계속 고치기', onPress: close }}
        secondary={{ label: '버리고 나가기', danger: true, onPress: close }}
        onClose={close}
      />
      <Sheet
        visible={sheet === 'one'}
        tone="done"
        title="PIN이 서로 달라요"
        body="처음 누른 6자리를 한 번 더 눌러 주세요."
        primary={{ label: '다시 누르기', onPress: close }}
        onClose={close}
      />
      <Sheet
        visible={sheet === 'three'}
        tone="done"
        title="계좌를 바꿀까요?"
        body="바꾼 계좌는 다음 회차부터 써요."
        primary={{ label: '바꾸기', onPress: close }}
        secondary={{ label: '지금 계좌 쓰기', onPress: close }}
        tertiary={{ label: '나중에', onPress: close }}
        onClose={close}
      />
      <Sheet
        visible={sheet === 'tag'}
        tag="되돌리기"
        title="연결을 되돌릴까요?"
        body="주 버튼을 누르면 알림창 위에 토스트가 떠요."
        primary={{ label: '토스트 띄우기', onPress: () => toast('알림창 위에도 보여요', { sub: '알림창이 열려 있을 때' }) }}
        secondary={{ label: '닫기', onPress: close }}
        onClose={close}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  // 아래 여백: DEV 둥근 버튼(아래 72 + 높이 32)이 마지막 부품을 가리지 않게
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.xl, paddingBottom: layout.bottomBar + spacing.gutter, gap: spacing.section },
  section: { gap: spacing.md },
  sectionBody: { gap: spacing.md },
  buttonX: { paddingHorizontal: layout.bottomButtonX - layout.plateX },
  sectionTitle: { ...typography.headline, color: colors.ink, paddingHorizontal: spacing.md },
  caption: { ...typography.caption, color: colors.mutedSoft, paddingHorizontal: spacing.md },
  text: { ...typography.body, color: colors.muted },
  inline: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md, paddingHorizontal: spacing.md },
  flex: { flex: 1 },
  // 맥락 띠는 화면 폭 전체지만, 갤러리에서는 오른쪽 아래 떠 있는 DEV 버튼(오른쪽 12 + 폭 약 52)이 태그를 가리지 않게 오른쪽을 비운다
  fullWidth: { marginLeft: -layout.plateX, marginRight: size.avatarLg + spacing.xl },
  // 숫자판은 화면 폭 전체
  fullBleed: { marginHorizontal: -layout.plateX },
  // 수달이 아래 판 위로 걸치려면 큰 문장 줄이 판보다 앞(zIndex)이어야 한다
  headlineRow: { zIndex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingLeft: spacing.md, paddingRight: spacing.sm },
  headline: { ...typography.headline, color: colors.ink, paddingBottom: spacing.md },
  center: { textAlign: 'center' },
  poseGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s, paddingHorizontal: spacing.sm },
  poseCell: { width: '31%', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.s, borderRadius: radius.md, backgroundColor: colors.field },
  // 그림 높이가 달라도 칸 높이를 같게(폭 64 일 때 가장 긴 그림 약 81)
  poseImage: { height: size.avatarLg * 2, justifyContent: 'center' },
  poseName: { ...typography.caption, color: colors.muted, textAlign: 'center' },
  value: { ...typography.amountMd, color: colors.ink },
});
