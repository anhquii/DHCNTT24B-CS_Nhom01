import { useEffect, useState } from 'react';
import { toIsoDate } from '../lib/format';

/** Ngày hôm nay theo giờ máy, tự cập nhật theo thời gian thực khi qua nửa đêm (kể cả khi tab được mở lại/focus). */
export function useLiveToday(): string {
  const [today, setToday] = useState(() => toIsoDate(new Date()));
  useEffect(() => {
    const sync = () => setToday(toIsoDate(new Date()));
    const msToMidnight = () => {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime() + 1000;
    };
    let timeout: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timeout = setTimeout(() => {
        sync();
        schedule();
      }, msToMidnight());
    };
    schedule();
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', sync);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', sync);
    };
  }, []);
  return today;
}
