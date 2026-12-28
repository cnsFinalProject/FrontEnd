// 7b 받은 변경 제안에 답하기(피그마 1208 프론트 1258:11076, 12.16). 빌려준 사람 화면, 주인 진성민(4.6.2)
// 읽기, 답, 서명, 완료의 규칙은 세 화면(7b, 7e, 7h)이 같아 change/shared/respond/RespondChange 가 맡고, 여기는 어느 모습인지만 고른다.
// 주소는 /contract/[id]/change/review, 이 화면을 고르는 곳은 change/shared/ReceivedChangeRoute.

import { RespondChange, type RespondProps } from '../../shared/respond/RespondChange';

export const R7bRespond = (props: RespondProps) => <RespondChange {...props} look="answer" />;
