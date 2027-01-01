import { useCallback, useEffect, useRef, useState } from 'react';
import { HOME } from '../utils/navigation';

export const readEntry = () => ({ ...HOME, ...window.history.state?.nav });

/**
 * 画面の位置をブラウザの履歴と対応させ、ブラウザやOSの戻る・進むで画面を移動できるようにする。
 *   initialNav             最初に表示する位置
 *   onMove(entry, current) 戻る・進むで移った位置を表示できるか。falseならその位置を飛ばす
 */
export function useAppHistory({ initialNav, onMove }) {
  const [nav, setNav] = useState(initialNav);
  const navRef = useRef(nav);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const show = useCallback((entry) => {
    navRef.current = entry;
    setNav(entry);
  }, []);

  useEffect(() => {
    // 再読み込みで表示できなかった位置からは、履歴の先頭の選択画面に戻る
    const { idx } = readEntry();
    if (idx > 0 && navRef.current.idx === 0) window.history.go(-idx);

    const handlePop = () => {
      const entry = readEntry();
      if (entry.idx === 0 || onMoveRef.current(entry, navRef.current)) show(entry);
      else window.history.back();
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, [show]);

  const write = useCallback((change, replace) => {
    const current = navRef.current;
    const entry = { ...current, ...change, idx: current.idx + (replace ? 0 : 1) };
    window.history[replace ? 'replaceState' : 'pushState']({ nav: entry }, '');
    if (!entry.modal) window.scrollTo(0, 0);
    show(entry);
  }, [show]);

  const push = useCallback((change) => write(change, false), [write]);
  const replace = useCallback((change) => write(change, true), [write]);
  const back = useCallback(() => window.history.back(), []);
  const goHome = useCallback(() => {
    if (navRef.current.idx > 0) window.history.go(-navRef.current.idx);
  }, []);

  return { nav, push, replace, back, goHome };
}
