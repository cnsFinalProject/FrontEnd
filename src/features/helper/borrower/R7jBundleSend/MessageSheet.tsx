// 7j s2 보낼 말 시트(12.16 1258:43296 두 번째): 같이 가는 일정 + 말 고치기(100자). 비워도 저장된다(말 없이 보냄). 주인 탁유진(17번)
// 말은 저장을 눌러야 바뀐다. 고친 것이 있는데 닫으면 a6 「고쳐 쓴 말을 지울까요?」를 이 창 위에 띄운다.
// 100자가 넘어도 잘라내지 않고 빨간 칸으로 알려 준다. 말은 기록에 남기지 않는다.

import { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';

import { peerCall } from '@/domain/contractDetail';
import { BUNDLE_MESSAGE_MAX, planRows, privacyNote } from '@/domain/helperBundle';
import type { AssistantDraftItem } from '@/types';
import { Button } from '@/ui/Button';
import { charCount, countLabel } from '@/ui/fieldCount';
import { LockMark } from '@/ui/Marks';
import { Sheet } from '@/ui/Sheet';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { BottomSheet } from '../../shared/parts/BottomSheet';
import { NameCircle } from '../../shared/parts/BundleParts';
import { styles } from './MessageSheet.styles';

type FormProps = {
  item: AssistantDraftItem;
  name: string;
  /** 같이 가는 다른 분들 이름. 없으면(한 분에게만) 안내 줄이 없다 */
  others: readonly string[];
  onSave: (text: string) => void;
  onClose: () => void;
};

export function MessageSheet({ visible, onClose, ...form }: FormProps & { visible: boolean }) {
  const [text, setText] = useState(form.item.message);
  const [asking, setAsking] = useState(false);
  // 열 때마다 지금 보낼 말에서 시작한다(React 「이전 값으로 상태 고치기」, 효과 대신)
  const [open, setOpen] = useState(visible);
  if (open !== visible) {
    setOpen(visible);
    setText(form.item.message);
    setAsking(false);
  }
  const close = () => {
    if (text === form.item.message) onClose();
    else setAsking(true);
  };
  return (
    <BottomSheet visible={visible} onClose={close} grab>
      <MessageForm {...form} text={text} onChange={setText} onClose={close} />
      <Sheet
        visible={asking}
        title="고쳐 쓴 말을 지울까요?"
        body="지금 닫으면 고친 말이 사라져요."
        primary={{ label: '계속 쓰기', onPress: () => setAsking(false) }}
        secondary={{ label: '지우고 닫기', onPress: onClose }}
        onClose={() => setAsking(false)}
      />
    </BottomSheet>
  );
}

function MessageForm({ item, name, others, text, onChange, onSave, onClose }: FormProps & { text: string; onChange: (text: string) => void }) {
  const [height, setHeight] = useState(0);
  const title = `${peerCall(name)}께 보낼 말`;
  const over = charCount(text) > BUNDLE_MESSAGE_MAX;
  const overNote = `${BUNDLE_MESSAGE_MAX}자까지 보낼 수 있어요`;
  const note = privacyNote(name, others);
  return (
    <View>
      <View style={styles.head}>
        <NameCircle name={name} size="lg" />
        <Text style={[styles.title, keepAll]} accessibilityRole="header" {...hangulWord}>
          {title}
        </Text>
        <Pressable onPress={onClose} hitSlop={2} style={({ pressed }) => [styles.close, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="닫기">
          <Text style={styles.closeMark}>×</Text>
        </Pressable>
      </View>
      <View style={styles.plan}>
        <View style={styles.planHead}>
          <LockMark size={16} color={colors.action} />
          <Text style={[styles.planTitle, keepAll]} {...hangulWord}>
            이 말과 함께 가는 일정
          </Text>
        </View>
        <View style={styles.rows}>
          {planRows(item)
            .filter((row) => row.kind !== 'same')
            .map((row) => (
              <View key={row.key} style={styles.row} accessible accessibilityLabel={[row.name, row.date, row.kind === 'new' ? '새 날짜' : null, row.amount].filter(Boolean).join(', ')}>
                <View style={styles.dates}>
                  <Text style={[styles.date, keepAll]} {...hangulWord}>
                    {row.kind === 'new' ? row.name : keepUnits(`${row.name} ${row.date}`)}
                  </Text>
                  {row.kind === 'new' ? (
                    <>
                      <View style={styles.newDate}>
                        <Text style={styles.newDateText}>{keepUnits(row.date)}</Text>
                      </View>
                      <Text style={styles.newLabel}>새 날짜</Text>
                    </>
                  ) : null}
                </View>
                <Text style={styles.amount}>{keepUnits(row.amount)}</Text>
              </View>
            ))}
        </View>
      </View>
      <View style={[styles.box, over && styles.boxOver]}>
        <TextInput
          value={text}
          onChangeText={onChange}
          multiline
          placeholder="말 없이 보내도 돼요"
          placeholderTextColor={colors.placeholder}
          accessibilityLabel={title}
          accessibilityHint={over ? overNote : undefined}
          onContentSizeChange={(event) => setHeight(event.nativeEvent.contentSize.height)}
          // 웹은 글이 길어져도 칸이 스스로 커지지 않는다. 앱은 여러 줄 입력칸이 저절로 커진다
          style={[styles.input, Platform.OS === 'web' && height > 0 ? { height } : null]}
        />
        <View style={styles.foot}>
          {over ? (
            <Text style={[styles.count, styles.countOver, styles.overNote]} accessibilityLiveRegion="polite">
              {overNote}
            </Text>
          ) : null}
          <Text style={[styles.count, over && styles.countOver]}>{countLabel(text, BUNDLE_MESSAGE_MAX)}</Text>
        </View>
      </View>
      {note ? (
        <Text style={[styles.note, keepAll]} {...hangulWord}>
          {note}
        </Text>
      ) : null}
      <View style={styles.button}>
        <Button label="이 말로 저장" onPress={() => onSave(text)} disabled={over} />
      </View>
    </View>
  );
}
