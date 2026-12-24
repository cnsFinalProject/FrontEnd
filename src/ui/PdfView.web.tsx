// 앱 안 PDF 보기(웹), 주인 진성민. 받은 바이트를 blob 주소로 만들어 브라우저 PDF 보기(iframe)에 넣는다. 서버 PDF 주소는 넣지 않는다.
// 앱은 PdfView.tsx. blob 주소는 화면을 떠나면 지운다.
// hideToolbar 는 크롬 계열의 도구 줄(내려받기, 인쇄)을 숨기는 요청이다. 브라우저마다 다르고 막는 장치는 아니다(잠금은 서버 downloadable 로 정함).
// 웹은 PDF 가 깨져도 알 수 없어 onError 를 부르지 않는다: 크롬은 깨진 PDF 도 iframe load 로만 알리고, 오류 글은 브라우저 PDF 보기 안에 뜬다(12.24 크롬에서 확인).

import { createElement, useEffect, useState } from 'react';

import type { PdfViewProps } from './PdfView';

const FRAME = { flex: 1, width: '100%', border: 0 } as const;

export function PdfView({ bytes, label, hideToolbar = false }: PdfViewProps) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const made = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- blob 주소는 만들고 지우는 짝이 있어야 해 효과에서 만든다
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [bytes]);
  if (!url) return null;
  return createElement('iframe', { src: hideToolbar ? `${url}#toolbar=0&navpanes=0` : url, title: label, style: FRAME });
}
