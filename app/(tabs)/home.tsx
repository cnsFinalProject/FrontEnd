// 홈 주소, F1e(약속 없음), F1f(홈)를 고른다, 주인 탁유진
// 목록이 비면 F1e, 있으면 F1f(docs/structure.md 4-2). 데이터는 useHome(계약 카드 API-CTR-01 + 금액 요약 API-TR-01).

import { useState } from 'react';

import { F1eHomeEmpty } from '@/features/home/shared/F1eHomeEmpty';
import { F1fHome } from '@/features/home/shared/F1fHome';
import { HomeState } from '@/features/home/shared/parts/HomeState';
import { useHome } from '@/features/home/shared/useHome';

export default function HomeScreen() {
  const home = useHome();
  const [retrying, setRetrying] = useState(false);

  if (home.loading) return <HomeState />;
  if (!home.views || !home.counts || !home.summary) {
    const retry = async () => {
      setRetrying(true);
      try {
        await home.refetch();
      } finally {
        setRetrying(false);
      }
    };
    return <HomeState error={home.error} onRetry={retry} retrying={retrying} />;
  }
  if (home.views.length === 0) return <F1eHomeEmpty onRefresh={home.refetch} />;
  return (
    <F1fHome
      views={home.views}
      counts={home.counts}
      summary={home.summary}
      firstName={home.firstName}
      includeCompleted={home.includeCompleted}
      onIncludeCompleted={home.setIncludeCompleted}
      onRefresh={home.refetch}
    />
  );
}
