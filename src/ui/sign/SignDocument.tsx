// 차용증 원문 종이(서명 전 원문), 피그마 「1208 프론트」 F4c s2 1860:2153(12.15 A3), 주인 진성민
// 판 안 흰 종이 한 장을 잘림 없이 길게: 「차 용 증」, 문서번호, 채권자와 채무자 칸(이름, 생년월일, 휴대폰 가림, 본인인증 완료),
// 머리 문장, 차용 금액 상자(한글과 숫자, 이자 없음), 제1~5조(제2조 아래 회차 표), 안내 세 줄, 계약일 줄, 서명 상태 두 줄.
// 변경 새 차용증(7m s4b, 1971:829)이면 문서번호 아래 「대체」 상자와 「바뀐 내용」 표(회차, 전, 후)를 더 그린다. 서버가 그 칸을 주지 않으면 처음 차용증과 똑같다.
// 조항 글은 앱이 짓지 않고 서버가 준 원문 글(content, src/api/MISSING.md 「원문 글」)을 그대로 그린다. 계좌번호는 원문에 없다(F-CTR-17).
// 이 부품은 종이만 그린다. 손서명칸은 SignaturePad.tsx, 필수 체크 2개와 「인증하고 서명하기」는 화면 쪽(src/features/sign/shared/parts/SignPlate.tsx, F4cReadAndSign)에 둔다.

import { Fragment } from 'react';
import { Text, View } from 'react-native';

import { paperAmount, paperBirth, paperDate, paperWon, ROLE_TITLE, type SignerLine } from '@/domain/originalPaper';
import type { OriginalChanges, OriginalContent, OriginalTerms } from '@/types';

import { Card } from '../Card';
import { StepCard } from '../StepCard';
import { keepAll } from '../textWrap';
import { styles } from './SignDocument.styles';

type Props = {
  contractNo: string;
  terms: OriginalTerms;
  content: OriginalContent;
  signers: SignerLine[];
};

/** 제2조 아래에 그리는 회차 표 */
const SCHEDULE_ARTICLE = 2;

export function SignDocument({ contractNo, terms, content, signers }: Props) {
  return (
    <StepCard>
      <Card padded>
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header" accessibilityLabel="차용증">
            차 용 증
          </Text>
          <Text style={styles.docNo}>{`문서번호 ${contractNo}`}</Text>
        </View>
        {content.replaces ? (
          <View style={[styles.amountBox, styles.replaces]}>
            <Text style={styles.replacesLabel}>대체</Text>
            <Text style={[styles.text, keepAll]}>{content.replaces}</Text>
          </View>
        ) : null}

        {content.parties.map((party) => (
          <View key={party.role} style={styles.party}>
            <Text style={styles.partyRole}>{ROLE_TITLE[party.role]}</Text>
            <View style={styles.partyBody}>
              <Text style={styles.partyName}>{party.name}</Text>
              <Text style={styles.text}>{paperBirth(party.birthDate)}</Text>
              <Text style={styles.text}>{party.phoneMasked}</Text>
              {party.identityVerified ? <Text style={styles.verified}>본인인증 완료</Text> : null}
            </View>
          </View>
        ))}

        <Text style={[styles.text, styles.preamble, keepAll]}>{content.preamble}</Text>

        <View style={styles.amountBox}>
          <Text style={styles.amountLabel}>차용 금액</Text>
          <Text style={[styles.amount, keepAll]}>{paperAmount(terms.amount)}</Text>
          <Text style={styles.amountNote}>이자 없음</Text>
        </View>

        {content.articles.map((article) => (
          <Fragment key={article.no}>
            <View style={styles.article}>
              <Text style={styles.articleTitle} accessibilityRole="header">{`제${article.no}조 (${article.title})`}</Text>
              {article.body ? <Text style={[styles.text, keepAll]}>{article.body}</Text> : null}
            </View>
            {article.no === SCHEDULE_ARTICLE ? <ScheduleTable terms={terms} /> : null}
            {article.no === content.changes?.article ? <ChangesTable changes={content.changes} /> : null}
          </Fragment>
        ))}

        <View style={styles.notes}>
          {content.notes.map((note) => (
            <Text key={note} style={[styles.note, keepAll]}>
              {note}
            </Text>
          ))}
        </View>
        <Text style={[styles.contractDate, keepAll]}>{content.contractDateLine}</Text>

        <View style={styles.signers}>
          {signers.map((signer) => (
            <View key={signer.role} style={styles.signer}>
              <Text style={styles.text}>{signer.label}</Text>
              <Text style={[styles.signerState, signer.mine && signer.state === '내 서명 차례' && styles.signerTurn]}>{signer.state}</Text>
            </View>
          ))}
        </View>
      </Card>
    </StepCard>
  );
}

function ScheduleTable({ terms }: { terms: OriginalTerms }) {
  return (
    <View style={styles.table}>
      <View style={[styles.tableRow, styles.tableHead]}>
        <Text style={[styles.tableHeadText, styles.colNo]}>회차</Text>
        <Text style={[styles.tableHeadText, styles.colDate]}>변제일</Text>
        <Text style={[styles.tableHeadText, styles.colAmount]}>금액</Text>
      </View>
      {terms.installments.map((item, i) => (
        <View
          key={`${item.label}-${i}`}
          style={styles.tableRow}
          accessible
          accessibilityLabel={`${item.label}회차 ${paperDate(item.dueDate)} ${paperWon(item.amount)}`}
        >
          <Text style={[styles.text, styles.colNo]}>{item.label}</Text>
          <Text style={[styles.text, styles.colDate]}>{paperDate(item.dueDate)}</Text>
          <Text style={[styles.text, styles.colAmount]}>{paperWon(item.amount)}</Text>
        </View>
      ))}
    </View>
  );
}

/** 「바뀐 내용」 표와 그 아래 글. 전에 없던 회차는 「없음」 */
function ChangesTable({ changes }: { changes: OriginalChanges }) {
  return (
    <>
      <View style={styles.table}>
        <View style={[styles.tableRow, styles.tableHead]}>
          <Text style={[styles.tableHeadText, styles.colNo]}>회차</Text>
          <Text style={[styles.tableHeadText, styles.colDate]}>전</Text>
          <Text style={[styles.tableHeadText, styles.colAmount]}>후</Text>
        </View>
        {changes.rows.map(({ label, before, after }) => (
          <View key={label} style={styles.tableRow} accessible accessibilityLabel={`${label}회차, 전 ${before ?? '없음'}, 후 ${after}`}>
            <Text style={[styles.text, styles.colNo]}>{label}</Text>
            <Text style={[styles.text, styles.colDate]}>{before ?? '없음'}</Text>
            <Text style={[styles.text, styles.colAmount]}>{after}</Text>
          </View>
        ))}
      </View>
      {changes.note ? <Text style={[styles.text, styles.changesNote, keepAll]}>{changes.note}</Text> : null}
    </>
  );
}
