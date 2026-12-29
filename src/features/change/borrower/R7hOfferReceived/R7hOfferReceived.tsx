// 7h 날짜 미뤄 주기, 나눠 받기 제안 받기(피그마 1208 프론트 12.16). 빌린 사람 화면, 주인 진성민(4.6.7). 두 번째부터 온 제안이면 7e 처럼 지난 안과 견준다
// 읽기, 답, 서명, 완료의 규칙은 세 화면(7b, 7e, 7h)이 같아 change/shared/respond/RespondChange 가 맡고, 여기는 어느 모습인지만 고른다.
// 주소는 /contract/[id]/change/review, 이 화면을 고르는 곳은 change/shared/ReceivedChangeRoute.

import { RespondChange, type RespondProps } from '../../shared/respond/RespondChange';

export const R7hOfferReceived = (props: RespondProps) => <RespondChange {...props} look="offer" />;
