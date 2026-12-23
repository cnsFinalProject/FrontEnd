// F1m 약관 원문: 구역 4개의 글과 읽는 순서, 주인 탁유진
// 글은 피그마 1208 「F1m 약관 원문 새 시안 (12.18)」 2176:1532(화면 2176:3162) 그대로다. 정식 약관 글이 정해지면 여기만 바꾼다(src/api/MISSING.md).
// code 는 API-USR-03 의 약관 종류: 가입 SERVICE, PRIVACY, ESIGN, 오픈뱅킹 OPENBANKING_INQUIRY, OPENBANKING_WITHDRAW(둘은 한 구역).
// 읽는 순서(12.18 결정): 가입 약관으로 들어오면 그 구역부터 4번까지, 오픈뱅킹 동의로 들어오면 4번만. 모르는 code 면 1번부터.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { Terms } from '../types/index.ts';

/** 약관 글 한 덩이. 줄 나눔(\n)은 피그마와 같다 */
export type TermsBlock =
  | { kind: 'text'; text: string }
  /** 노랑 형광펜 문장. 줄마다 밑줄을 따로 긋는다 */
  | { kind: 'mark'; lines: readonly string[] }
  /** 이름과 값 줄(개인정보 요약), 줄 사이 점선 */
  | { kind: 'rows'; rows: readonly { key: string; value: string }[] }
  /** 굵은 제목 + 한 줄(오픈뱅킹 조회, 출금이체) */
  | { kind: 'clause'; title: string; text: string };

export type TermsSection = {
  /** 1부터. 판 머리 번호와 「n / 4」 */
  no: number;
  title: string;
  /** 이 구역을 읽으면 읽은 것이 되는 약관 종류(API-USR-03 code) */
  codes: readonly string[];
  blocks: readonly TermsBlock[];
};

export const TERMS_SECTIONS: readonly TermsSection[] = [
  {
    no: 1,
    title: '서비스 이용약관',
    codes: ['SERVICE'],
    blocks: [
      { kind: 'text', text: '바로바로는 돈 약속을 차용증으로 남기고,\n갚는 날을 같이 챙겨 주는 서비스예요.' },
      { kind: 'text', text: '차용증 작성, 전자서명, 갚는 날 알림,\n갚은 돈 기록을 해요.' },
      { kind: 'mark', lines: ['바로바로가 돈을 빌려주지는 않아요.'] },
      { kind: 'text', text: '본인 이름으로만 가입하고,\n약속은 사실대로 적어 주세요.' },
    ],
  },
  {
    no: 2,
    title: '개인정보 수집과 이용',
    codes: ['PRIVACY'],
    blocks: [
      {
        kind: 'rows',
        rows: [
          { key: '모으는 것', value: '이름, 생년월일, 휴대폰 번호, 계좌' },
          { key: '쓰는 곳', value: '본인 확인, 약속 기록, 갚은 돈 확인' },
          { key: '보관', value: '서명본은 10년, 나머지는 탈퇴 때 지움' },
        ],
      },
      { kind: 'mark', lines: ['약속 상대에게는 이름, 휴대폰 뒤 4자리,', '서명본의 실명과 서명만 보여요.'] },
    ],
  },
  {
    no: 3,
    title: '전자서명 방식',
    codes: ['ESIGN'],
    blocks: [
      { kind: 'text', text: '차용증은 포트원 본인인증으로 서명해요.' },
      { kind: 'text', text: '두 사람이 모두 서명하면 차용증이 완성돼요.' },
      { kind: 'mark', lines: ['서명한 뒤에는 고칠 수 없어요.'] },
    ],
  },
  {
    no: 4,
    title: '오픈뱅킹 조회, 출금이체',
    codes: ['OPENBANKING_INQUIRY', 'OPENBANKING_WITHDRAW'],
    blocks: [
      { kind: 'clause', title: '조회', text: '주계좌의 예금주 이름과 잔액을 확인해요.' },
      { kind: 'clause', title: '출금이체', text: '약속한 돈을 약속한 상대에게만 보내요.' },
      { kind: 'mark', lines: ['보낼 때마다 PIN을 확인해요.'] },
    ],
  },
];

/**
 * 읽을 구역들. 아는 code 면 그 구역부터 끝까지(오픈뱅킹은 마지막 구역이라 4번만), 모르거나 비었으면 1번부터.
 * known = false 면 읽기만 하고 들어온 화면에 읽었다고 알리지 않는다
 */
export function termsReadingPath(code: string | undefined): { known: boolean; sections: readonly TermsSection[] } {
  const start = TERMS_SECTIONS.findIndex((section) => code !== undefined && section.codes.includes(code));
  return { known: start !== -1, sections: TERMS_SECTIONS.slice(Math.max(start, 0)) };
}

/** 약관 하나의 동의 열쇠. 버전이 바뀐 약관은 다시 골라야 한다(F1b, F1c 같이 씀, PR #36 리뷰) */
export function termsKey(item: Pick<Terms, 'termsId' | 'version'>): string {
  return `${item.termsId}@${item.version}`;
}
