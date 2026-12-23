// 완납 확인서와 거래 내역 증명서 미리보기, 주인 탁유진(13번)
// 피그마 12.20 F9c 2362:188(완납 확인서 P-…: 갚은 돈 합계, 표 줄, 회차 표, 남은 돈, F-TR-11 확인 문구),
// 2362:258(거래 내역 증명서 H-…: 송금 건수, 표 줄, 송금 기록 칸, 합계 띠, F-TR-24 확인 문구).
// 값과 글은 domain/closed(payoffView, certificateView)가 서버 문서 내용(API-DOC-03)에서 고른다. 이 부품은 계산하지 않는다.
// 1차 문서에는 이자, 지연손해금 줄과 계좌, QR 이 없다(결정 20).

import { Fragment } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

import { CERTIFICATE_STATEMENT, ISSUED_LINE, PAYOFF_STATEMENT, type CertificateView, type PayoffView } from '@/domain/closed';
import { Badge } from '@/ui/Badge';
import { DashedLine } from '@/ui/DashedLine';

import { ReceiptRows } from '../../../repay/shared/parts/ReceiptBody';
import { styles, tableCols } from './PaidOffCertificate.styles';

function Head({ title, docNo }: { title: string; docNo: string }) {
  return (
    <View style={styles.head}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Badge label={docNo} tone="quiet" accessibilityLabel={`문서 번호 ${docNo}`} />
    </View>
  );
}

function Center({ label, big, full }: { label: string; big: string; full?: string }) {
  return (
    <View style={styles.center} accessible accessibilityLabel={[label, full ?? big, ISSUED_LINE].join(', ')}>
      <Text style={styles.centerLabel}>{label}</Text>
      <Text style={styles.centerBig}>{big}</Text>
      {full ? <Text style={styles.centerFull}>{full}</Text> : null}
      <Text style={styles.issued}>{ISSUED_LINE}</Text>
    </View>
  );
}

/** 완납 확인서(피그마 2362:188) */
/** 이 폭보다 좁으면 회차 표 칸을 좁히고 영수증 번호를 작게(번호는 자르지 않는다) */
const NARROW_WIDTH = 380;

export function PayoffPreview({ view }: { view: PayoffView }) {
  const narrow = useWindowDimensions().width < NARROW_WIDTH;
  const col = narrow ? tableCols.narrow : tableCols.wide;
  return (
    <View style={styles.root}>
      <Head title="완납 확인서" docNo={view.docNo} />
      <Center label="갚은 돈 합계" big={view.total} full={view.totalFull} />
      <ReceiptRows rows={view.rows} />
      <DashedLine />
      <Text style={styles.sub}>회차 표</Text>
      <View style={styles.table}>
        <View style={styles.tableHead} aria-hidden>
          <Text style={[styles.headText, col.name]} numberOfLines={1}>
            회차
          </Text>
          <Text style={[styles.headText, col.date]} numberOfLines={1}>
            갚은 날
          </Text>
          <View style={col.amount}>
            <Text style={styles.headText} numberOfLines={1}>
              금액
            </Text>
          </View>
          <Text style={[styles.headText, styles.colNo]} numberOfLines={1}>
            영수증 번호
          </Text>
        </View>
        {view.table.map((row) => (
          <Fragment key={row.label}>
            <DashedLine />
            <View style={styles.tableRow} accessible accessibilityLabel={`${row.label}, ${row.date} 갚음, ${row.amount}, 영수증 번호 ${row.receiptNo}`}>
              <Text style={[styles.cellStrong, col.name]}>{row.label}</Text>
              <Text style={[styles.cell, col.date]}>{row.date}</Text>
              <View style={col.amount}>
                <Text style={styles.cellStrong}>{row.amount}</Text>
              </View>
              <Text style={[styles.cellMuted, styles.colNo, narrow && styles.cellNoNarrow]}>{row.receiptNo}</Text>
            </View>
          </Fragment>
        ))}
      </View>
      <View style={styles.well} accessible accessibilityLabel={`남은 돈 ${view.remaining}, 다 갚음`}>
        <Text style={styles.wellLabel}>남은 돈</Text>
        <View style={styles.wellRight}>
          <Text style={styles.wellValue}>{view.remaining}</Text>
          <Text style={styles.wellUnit}>다 갚음</Text>
        </View>
      </View>
      <Text style={styles.statement}>{PAYOFF_STATEMENT}</Text>
    </View>
  );
}

/** 거래 내역 증명서(피그마 2362:258) */
export function CertificatePreview({ view }: { view: CertificateView }) {
  return (
    <View style={styles.root}>
      <Head title="거래 내역 증명서" docNo={view.docNo} />
      <Center label="바로바로를 거친 송금" big={view.count} />
      <ReceiptRows rows={view.rows} />
      <DashedLine />
      <Text style={styles.sub}>송금 기록</Text>
      {view.blocks.map((block, index) => (
        <Fragment key={`${block.withdrawTranId}-${index}`}>
          {index > 0 ? <DashedLine /> : null}
          <View
            style={styles.block}
            accessible
            accessibilityLabel={`${block.title} ${block.amount}, ${block.route}, 나간 시각 ${block.withdrawnAt}, 도착 시각 ${block.depositedAt}, 출금 거래번호 ${block.withdrawTranId}, 입금 거래번호 ${block.depositTranId}`}
          >
            <View style={styles.blockHead}>
              <Text style={styles.blockTitle}>{block.title}</Text>
              <Text style={styles.blockTitle}>{block.amount}</Text>
            </View>
            <Text style={styles.blockRoute}>{block.route}</Text>
            <View style={styles.grid}>
              <GridCell label="나간 시각" value={block.withdrawnAt} />
              <GridCell label="도착 시각" value={block.depositedAt} />
              <GridCell label="출금 거래번호" value={block.withdrawTranId} />
              <GridCell label="입금 거래번호" value={block.depositTranId} />
            </View>
          </View>
        </Fragment>
      ))}
      <View style={styles.totals}>
        {view.totals.map((row) => (
          <View key={row.label} style={styles.totalRow} accessible accessibilityLabel={`${row.label} ${row.value}`}>
            <Text style={styles.totalLabel}>{row.label}</Text>
            <Text style={styles.totalValue}>{row.value}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.statement}>{CERTIFICATE_STATEMENT}</Text>
    </View>
  );
}

function GridCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.gridCell}>
      <Text style={styles.gridLabel}>{label}</Text>
      <Text style={styles.gridValue}>{value}</Text>
    </View>
  );
}
