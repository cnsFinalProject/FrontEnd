// 영수증 「PDF 저장」을 누른 뒤 여는 순서, 주인 탁유진(4.5.1, PR #61 리뷰). useReceiptPdf 가 쓴다.
// 1) 누른 때 바로(기다리기 전에) 열 곳을 준비한다. 웹은 빈 새 창을 먼저 연다: 브라우저는 누른 뒤 기다렸다 여는 창을 팝업으로 막아서다.
//    창이 막히면(null) 열지 못한 것이다(a3). 앱은 기다린 뒤 Linking 으로 열어도 되므로 준비할 것이 없다.
// 2) 가진 주소가 아직 쓸 수 있으면 그것, 아니면 다시 읽은 주소(갓 받은 주소라 시간을 따지지 않음). 둘 다 없으면 준비한 창을 닫고 a3.
// 3) 준비한 곳에서 주소를 연다. 열다 실패하면 창을 닫고 a3. 열었을 때만 토스트 「영수증 PDF를 열었어요」.
//    웹은 주소를 보내기 전과 보낸 뒤에 새 창이 닫혔는지 본다. 주소를 다시 읽는 사이에 사용자가 창을 닫았으면 열지 못한 것이다(a3).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다. 주소는 로그나 저장소에 남기지 않는다.

/**
 * 「PDF 저장」을 누른 뒤 토스트. 피그마는 「영수증 PDF를 저장했어요」, 1차는 주소를 열기만 해서 파일이 저장됐는지 앱이 알 수 없어
 * 12-21 사용자 결정으로 「열었어요」. 버튼 이름 「PDF 저장」은 피그마 그대로
 */
export const RECEIPT_PDF_OPENED = '영수증 PDF를 열었어요';

/**
 * 주소를 열 곳. go 가 실패하면(거부된 Promise, 던짐) 열지 못한 것이다. cancel 은 준비한 창을 닫는다.
 * closed 는 준비한 창이 닫혔는지(웹 새 창). 없으면(앱) 늘 열려 있는 것으로 본다
 */
export type PdfTarget = { go: (url: string) => Promise<unknown> | void; cancel: () => void; closed?: () => boolean };

export type OpenPdfInput = {
  /** 누른 때 바로 부른다. null 이면 열 곳을 만들지 못했다(웹 팝업 막힘) */
  prepare: () => PdfTarget | null;
  /** 가진 주소가 지금 쓸 수 있으면 그 주소, 아니면 null */
  current: () => string | null;
  /** 주소를 다시 읽는다. 읽기 실패나 아직 없음은 null */
  refetch: () => Promise<string | null>;
  /** 주소를 보내기 바로 전에 본다. true 면 주소가 있어도 열지 않고 준비한 창을 닫는다(다시 읽는 사이에 약속을 볼 수 없게 됨, watchDenied) */
  refused?: () => boolean;
};

export type OpenPdfResult = 'opened' | 'failed';

export async function openReceiptPdf(input: OpenPdfInput): Promise<OpenPdfResult> {
  const target = input.prepare();
  if (!target) return 'failed';
  try {
    const url = input.current() ?? (await input.refetch());
    if (!url || input.refused?.()) {
      target.cancel();
      return 'failed';
    }
    // 다시 읽는 사이에 창이 닫혔으면 보내지 않는다. 보낸 뒤에 닫혀 있어도 열지 못한 것이다
    if (target.closed?.()) return 'failed';
    await target.go(url);
    return target.closed?.() ? 'failed' : 'opened';
  } catch {
    target.cancel();
    return 'failed';
  }
}
