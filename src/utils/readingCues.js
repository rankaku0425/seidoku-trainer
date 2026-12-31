// 一文ずつ読むときの着眼点を、文中の接続語・指示語から決める（AIは使わない）
const CONNECTIVES = [
  { words: ['しかし', 'だが', 'ところが', 'けれども', 'とはいえ', 'それでも'], cue: '逆接です。前の文と何が反対になっていますか？' },
  { words: ['なぜなら'], cue: '理由を述べる文です。何の理由ですか？' },
  { words: ['したがって', 'だから', 'そのため', 'よって', 'ゆえに'], cue: '結論や結果を示す文です。その理由はどこに書かれていましたか？' },
  { words: ['例えば', 'たとえば', '実際'], cue: '具体例です。どの内容の例ですか？' },
  { words: ['つまり', 'すなわち', '要するに'], cue: '言い換えやまとめです。前の内容をどうまとめていますか？' },
  { words: ['また', 'さらに', 'そして', 'しかも', '加えて'], cue: '内容を付け加える文です。何に何が加わりましたか？' },
  { words: ['一方', 'むしろ', 'それに対して'], cue: '比べたり対比したりする文です。何と何を比べていますか？' },
];

const DEMONSTRATIVE = /(?:この|その)(?:よう[なに])?(?!ため|うち|まま|もの)|(?:こう|そう)した|これ(?!から)|それ(?!ぞれ|でも|に対して|から)|ここ(?!ろ)|そこ/;

export function getReadingCues(sentence) {
  const cues = [];
  const connective = CONNECTIVES
    .flatMap(({ words, cue }) => words.map((word) => ({ word, cue })))
    .find(({ word }) => sentence.startsWith(word));
  if (connective) cues.push(`「${connective.word}」：${connective.cue}`);

  const demonstrative = sentence.match(DEMONSTRATIVE);
  if (demonstrative) cues.push(`「${demonstrative[0]}」は何を指していますか？`);

  cues.push('この文の主語と述語はどれですか？');
  return cues;
}
