// F1m 약관 원문, 피그마 1208 프론트 2176:1532 「새 시안 (12.18)」(화면 2176:3162, 체크 전 2179:3383), 로그인 전 화면(역할 없음), 주인 탁유진
// 기능: F-USR-07 약관. 서버를 부르지 않는다. 글과 순서는 src/domain/terms.ts(피그마 글 그대로, 정식 약관 글 확인 필요는 src/api/MISSING.md).
// 한 화면에 약관 하나: 수달 + 말풍선 → 판(번호, 이름, 「n / 4」, 글) → 「다 읽었어요」 → 「다음 약관 보기」, 마지막은 「확인」.
// 피그마는 구역 4개를 한 장에 이어 그렸지만 앱은 하나씩 보인다(12.18 결정). 「다 읽었어요」를 체크해야 버튼이 켜진다.
// 들어오는 곳: F1b s2 약관 줄 「›」(그 구역부터 4번까지), F1c 은행 연결 동의 줄(4번만). 주소 값 code = 약관 종류.
// 「확인」 → 들어온 화면으로, 읽은 줄은 저절로 체크(hooks/termsReading, 메모리로만). 뒤로는 어느 구역에서든 들어온 화면으로, 아무것도 체크하지 않는다.

import { router } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, type ScrollView, Text, View } from 'react-native';

import { type TermsBlock, termsReadingPath } from '@/domain/terms';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { Button } from '@/ui/Button';
import { DashedLine } from '@/ui/DashedLine';
import { CheckMark } from '@/ui/Marks';
import { Otter } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { OTTER_WIDTH, styles } from './F1mTerms.styles';
import { finishTermsReading } from './hooks/termsReading';

const TOTAL = 4;

/** 들어온 화면으로. 주소로 바로 열어 돌아갈 화면이 없으면 F1a */
function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/(auth)/login');
}

function Block({ block }: { block: TermsBlock }) {
  if (block.kind === 'text') {
    return (
      <Text style={[styles.text, keepAll]} {...hangulWord}>
        {block.text}
      </Text>
    );
  }
  if (block.kind === 'mark') {
    return (
      <View>
        {block.lines.map((line) => (
          <View key={line} style={styles.markLine}>
            <View style={styles.mark} />
            <Text style={[styles.strong, keepAll]} {...hangulWord}>
              {line}
            </Text>
          </View>
        ))}
      </View>
    );
  }
  if (block.kind === 'clause') {
    return (
      <View style={styles.clause}>
        <Text style={styles.strong}>{block.title}</Text>
        <Text style={[styles.text, keepAll]} {...hangulWord}>
          {block.text}
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.rows}>
      {block.rows.map(({ key, value }, index) => (
        <View key={key} style={styles.rowWrap}>
          {index > 0 ? <DashedLine /> : null}
          <View style={styles.row} accessible accessibilityLabel={`${key}, ${value}`}>
            <Text style={styles.rowKey}>{key}</Text>
            <Text style={[styles.text, styles.rowValue, keepAll]} {...hangulWord}>
              {value}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function F1mTerms({ code }: { code?: string }) {
  const { known, sections } = termsReadingPath(code);
  const [at, setAt] = useState(0);
  /** 「다 읽었어요」를 체크한 구역 번호. 약관마다 따로 */
  const [read, setRead] = useState<ReadonlySet<number>>(new Set());
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const go = useNavigateOnce();

  const section = sections[at];
  const checked = read.has(section.no);
  const last = at === sections.length - 1;

  const toggle = () =>
    setRead((before) => {
      const next = new Set(before);
      if (next.has(section.no)) next.delete(section.no);
      else next.add(section.no);
      return next;
    });

  const next = () => {
    if (!checked) return;
    if (!last) {
      setAt(at + 1);
      scroll.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    go(() => {
      if (known) finishTermsReading(sections.flatMap((one) => one.codes));
      leave();
    });
  };

  return (
    <Page title="약관 원문" onBack={() => go(leave)} scrollRef={scroll}>
      <View style={styles.hero}>
        <View style={styles.bubble}>
          <Text style={styles.bubbleLabel}>필수 약관</Text>
          <Text style={[styles.bubbleText, keepAll]} {...hangulWord}>
            {'가입 전에 한 번\n읽어 주세요'}
          </Text>
        </View>
        <View style={styles.otter}>
          <Otter pose="glassesRead" place="center" width={OTTER_WIDTH} />
        </View>
      </View>
      <View style={styles.plate}>
        <StepCard header={{ index: section.no, total: TOTAL, title: section.title, strong: true }}>
          <View style={styles.tile}>
            {section.blocks.map((block, index) => (
              // 구역 글은 고정이라 순서가 바뀌지 않는다
              <Block key={`${section.no}-${index}`} block={block} />
            ))}
          </View>
        </StepCard>
      </View>
      <View style={styles.actions}>
        <Pressable
          onPress={toggle}
          accessibilityRole="checkbox"
          accessibilityLabel={`${section.title}, 다 읽었어요`}
          aria-checked={checked}
          style={({ pressed }) => [styles.check, pressed && styles.pressed]}
        >
          <View style={[styles.box, checked && styles.boxOn]}>{checked ? <CheckMark size={size.icon} color={colors.surface} /> : null}</View>
          <Text style={styles.checkText}>다 읽었어요</Text>
        </Pressable>
        <Button
          label={last ? '확인' : '다음 약관 보기'}
          onPress={next}
          faded={!checked}
          accessibilityHint={checked ? undefined : '「다 읽었어요」를 체크하면 누를 수 있어요'}
        />
      </View>
    </Page>
  );
}
