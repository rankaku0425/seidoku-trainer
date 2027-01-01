import { useEffect, useRef, useState } from 'react';

/**
 * 本文のパネル。画面の狭い端末では、本文が画面の外に出ると下端に「本文を見る」を出し、
 * 今の位置のまま画面の下半分に本文を開けるようにする（広い画面での表示は変わらない）。
 * evidence（強調する根拠の文）を渡すと、本文が見えていなければ開き、その文までスクロールする
 */
export default function TextSheet({ className, evidence = null, evidenceRef, children }) {
  const slotRef = useRef(null);
  const [inView, setInView] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      const visible = entry.intersectionRatio >= 0.5;
      setInView(visible);
      if (visible) setOpen(false); // 本文の元の位置まで戻ったら、そこに表示する
    }, { threshold: 0.5, rootMargin: '-120px 0px 0px 0px' }); // 上の余白は固定ヘッダーに隠れる分
    observer.observe(slotRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!evidence) return undefined;
    if (!inView) setOpen(true);
    // 本文が開いてからスクロールする（先に動かすと、ページ全体が本文の元の位置まで戻ってしまう）
    const timer = setTimeout(() => {
      evidenceRef?.current?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }, 50);
    return () => clearTimeout(timer);
  }, [evidence]);

  return (
    <div ref={slotRef} className={`text-slot ${open ? 'text-slot-open' : ''}`}>
      <div className={`text-panel ${className}`}>{children}</div>
      {!inView && (
        <button type="button" className="text-sheet-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? '本文を閉じる' : '本文を見る'}
        </button>
      )}
    </div>
  );
}
