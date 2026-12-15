// 공통 부품 갤러리(개발용), 주인 진성민
// src/ui 부품을 상태별로 한 화면에 세로로 늘어놓는다. 피그마 「1208 프론트」 12.15 결과 나란히 비교할 때 쓴다.
// 주소 app/dev/ui.tsx 가 __DEV__ 에서만 그린다. 이름은 가상 인물(이하린, 박도윤)만 쓴다.

import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import Bell from '../../assets/icons/bell.svg';
import DocumentIcon from '../../assets/icons/icon-document.svg';
import ReceiveIcon from '../../assets/icons/icon-receive.svg';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NoticeBar } from '@/ui/NoticeBar';
import { Page } from '@/ui/Page';
import { Row, RowPill } from '@/ui/Row';
import { Sheet } from '@/ui/Sheet';
import { StepCard } from '@/ui/StepCard';
import { StepProgress } from '@/ui/StepProgress';
import { colors, layout, size, spacing, typography } from '@/ui/theme';

const FLOW = ['연결', '협상', '서명', '송금'];
const CHANGE = ['고치기', '확인', '답 기다림', '새 차용증'];
const REVIEW = ['보기', '답하기', '새 차용증'];

type SheetCase = 'confirm' | 'warn' | 'danger' | 'three' | null;

/** buttons 면 버튼처럼 화면 좌우 20(layout.bottomButtonX), 아니면 판처럼 좌우 12(layout.plateX) */
function Section({ title, children, buttons }: { title: string; children: ReactNode; buttons?: boolean }) {
  return (
    <View style={[styles.section, buttons ? styles.buttonX : null]}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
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
  const [pressed, setPressed] = useState('');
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

          <Caption>옛 머리줄(header, F2 12.10 틀) 끝남 / 아직</Caption>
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
        </Section>

        <Section title="Sheet (알림창)" buttons>
          <Button kind="white" label="확인 알림창" onPress={() => setSheet('confirm')} />
          <Button kind="white" label="예외 알림창" onPress={() => setSheet('warn')} />
          <Button kind="white" label="위험 버튼 알림창" onPress={() => setSheet('danger')} />
          <Button kind="white" label="버튼 3개, 머리 없음" onPress={() => setSheet('three')} />
        </Section>

        <Section title="NoticeBar (도착 띠)">
          <NoticeBar text="하린님이 QR을 찍었어요" onPress={tap('도착 띠')} />
          <NoticeBar text="도윤님이 서명했어요" progress={0.58} onPress={tap('도착 띠, 남은 시간')} />
          <NoticeBar text="하린님이 조건을 보냈어요" icon={<Bell width={size.icon} height={size.icon} />} onPress={tap('도착 띠, 종')} />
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
        visible={sheet === 'three'}
        tone="done"
        title="계좌를 바꿀까요?"
        body="바꾼 계좌는 다음 회차부터 써요."
        primary={{ label: '바꾸기', onPress: close }}
        secondary={{ label: '지금 계좌 쓰기', onPress: close }}
        tertiary={{ label: '나중에', onPress: close }}
        onClose={close}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  // 아래 여백: DEV 둥근 버튼(아래 72 + 높이 32)이 마지막 부품을 가리지 않게
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.xl, paddingBottom: layout.bottomBar + spacing.gutter, gap: spacing.section },
  section: { gap: spacing.md },
  buttonX: { paddingHorizontal: layout.bottomButtonX - layout.plateX },
  sectionTitle: { ...typography.headline, color: colors.ink, paddingHorizontal: spacing.md },
  caption: { ...typography.caption, color: colors.mutedSoft, paddingHorizontal: spacing.md },
  text: { ...typography.body, color: colors.muted },
  value: { ...typography.amountMd, color: colors.ink },
});
