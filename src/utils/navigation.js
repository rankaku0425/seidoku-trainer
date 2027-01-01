// 画面の位置。ブラウザの履歴1件につき1つ保存し、戻る・進むで復元する
//   idx      履歴の何番目か（0は必ず選択画面）
//   screen   'select' | 'reading' | 'result'
//   step     readingの段階 'preview' | 'question'（採点が済むと、どちらでも採点結果を表示する）
//   sid      1回の学習の識別子
//   overlay  null | 'dashboard' | 'review'（元の画面の上に開く画面）
//   noteId   復習ノートで解き直している設問
//   modal    null | 'guide' | 'fulltext'（使い方ガイド・青空文庫の全文）
export const HOME = { idx: 0, screen: 'select', step: null, sid: null, overlay: null, noteId: null, modal: null };

/**
 * 戻る・進むで移った先を表示できるか。できない位置（終えた学習など）は飛ばす
 *   current  今の位置
 *   session  今の学習 { sid, status: 'active' | 'graded' | 'done' } または null
 *   hasDraft 途中の学習が保存されているか
 *   hasNote  復習ノートにその設問があるか
 */
export function canShow(target, current, session, { hasDraft, hasNote }) {
  // 上に開いた画面を閉じるだけなら、下の画面はそのまま残っている
  const closesLayer = target.idx === current.idx - 1 && target.screen === current.screen
    && target.sid === current.sid && (current.overlay || current.modal);
  if (closesLayer) return true;

  if (target.modal === 'fulltext') return false; // 選んだ作品の情報が残っていない
  if (target.noteId && !hasNote(target.noteId)) return false;
  if (target.screen === 'select') return true;
  if (session?.sid !== target.sid) return false;
  // 結果画面は、開くたびに成績を保存するため、離れたら開き直さない
  if (target.screen === 'result') return current.screen === 'result';
  if (session.status === 'done') return false;
  if (session.status === 'graded' && target.step === 'preview') return false;
  return current.screen === 'reading' || hasDraft();
}
