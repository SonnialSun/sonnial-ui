const kana = [
  ['あ', 'ア', 'a'], ['い', 'イ', 'i'], ['う', 'ウ', 'u'], ['え', 'エ', 'e'], ['お', 'オ', 'o'],
  ['か', 'カ', 'ka'], ['き', 'キ', 'ki'], ['く', 'ク', 'ku'], ['け', 'ケ', 'ke'], ['こ', 'コ', 'ko'],
];
const voiced = [
  ['が', 'ガ', 'ga'], ['ぎ', 'ギ', 'gi'], ['ぐ', 'グ', 'gu'], ['げ', 'ゲ', 'ge'], ['ご', 'ゴ', 'go'],
];
const decks = {
  kana: {
    基本假名: kana,
    浊音: voiced,
  },
  words: {
    数字: [['ゼロ', 'ゼロ', '零'], ['いち', 'いち', '一'], ['に', 'に', '二'], ['さん', 'さん', '三']],
    问候: [['こんにちは', 'こんにちは', '你好'], ['ありがとう', 'ありがとう', '谢谢'], ['おはよう', 'おはよう', '早上好']],
  },
  phrases: {
    日常短句: [['お願いします。', 'お願いします。', '拜托了。'], ['もう一度お願いします。', 'もう一度お願いします。', '请再说一遍。'], ['よくわかりません。', 'よくわかりません。', '我不太明白。']],
    出行问路: [['駅はどこですか。','駅はどこですか。','车站在哪里？'],['ここで降ります。','ここで降ります。','我在这里下车。']],
  },
};

const card = document.querySelector('#practice-card');
const promptText = document.querySelector('#practice-prompt');
const answer = document.querySelector('#practice-answer');
const previous = document.querySelector('#previous-card');
const next = document.querySelector('#next-card');
const play = document.querySelector('#practice-play');
const soundStatus = document.querySelector('#practice-audio-status');
const settings = {script:'hira', method:'meaning', answer:'reveal', sound:'off'};
const methods = [
  ['meaning','看日语 → 想中文','日'],
  ['speaking','看中文 → 说日语','中'],
  ['listening','听日语 → 想意思','speaker'],
];
const scripts = [['hira','平假名','あ'],['kata','片假名','ア']];
let mode, index, revealed, japanese, utterance;

function choices(name, options) {
  const grid = document.querySelector('#deck-' + name);
  grid.replaceChildren(...options.map(([value, caption, mark]) => {
    const label = document.createElement('label');
    label.className = 'ui-choice ui-choice--tile';
    label.innerHTML = '<input type="radio"><span><span class="ui-choice-mark" aria-hidden="true"></span><span class="ui-choice-caption"></span></span>';
    const input = label.querySelector('input');
    input.name = name;
    input.value = value;
    input.checked = settings[name] === value;
    const badge = label.querySelector('.ui-choice-mark');
    if (mark === 'speaker') badge.innerHTML = '<svg class="ui-icon"><use href="icons.svg#speaker"/></svg>';
    else badge.textContent = mark;
    label.querySelector('.ui-choice-caption').textContent = caption.replace(' → ', '\n');
    input.addEventListener('change', () => {
      settings[name] = value;
      if (name === 'script') renderScopes();
      if (name === 'answer' || name === 'sound') render();
      else resetCard();
    });
    return label;
  }));
}

function render() {
  const cards = decks[mode][settings.scope];
  const [hira, kata, translation] = cards[index];
  japanese = settings.script === 'kata' ? kata : hira;
  const isKana = mode === 'kana';
  const speaking = !isKana && settings.method === 'speaking';
  const listening = !isKana && settings.method === 'listening';
  const show = revealed || settings.answer === 'always';
  promptText.lang = speaking || (listening && !show) ? 'zh-CN' : 'ja';
  promptText.textContent = speaking ? translation : listening && !show ? '听发音' : japanese;
  card.dataset.length = isKana ? 'kana' : mode === 'words' ? 'word' : 'phrase';
  answer.lang = show && speaking ? 'ja' : 'zh-CN';
  answer.textContent = show ? (speaking ? japanese : translation)
    : isKana ? '点击查看读音' : speaking ? '点击查看日语' : '点击查看释义';
  document.querySelector('#practice-count').textContent = `${index + 1} / ${cards.length}`;
  previous.disabled = index === 0;
  next.disabled = index === cards.length - 1;
  document.querySelector('#practice-focus').textContent = isKana ? '练习重点' : '练习方式';
  document.querySelector('#practice-method').textContent = isKana
    ? scripts.find(([id]) => id === settings.script)[1]
    : methods.find(([id]) => id === settings.method)[1];
  document.querySelector('#practice-scope').textContent = settings.scope;
}

function stopSound() {
  if (utterance) {
    utterance = null;
    play.removeAttribute('data-playing');
    window.speechSynthesis.cancel();
  }
  soundStatus.textContent = '';
}
function playPronunciation() {
  stopSound();
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    soundStatus.textContent = '当前浏览器不支持朗读。';
    return;
  }
  const speech = new SpeechSynthesisUtterance(japanese);
  speech.lang = 'ja-JP';
  utterance = speech;
  speech.onstart = () => {
    if (utterance === speech) play.setAttribute('data-playing','');
  };
  speech.onend = speech.onerror = event => {
    if (utterance !== speech) return;
    utterance = null;
    play.removeAttribute('data-playing');
    if (event.error && !['canceled','interrupted'].includes(event.error)) {
      soundStatus.textContent = '当前设备未能播放日语发音。';
    }
  };
  window.speechSynthesis.speak(speech);
}

function resetCard() {
  stopSound();
  index = 0;
  revealed = false;
  render();
}
function setMode(value) {
  mode = value;
  document.querySelector('#script-field').hidden = mode !== 'kana';
  document.querySelector('#method-field').hidden = mode === 'kana';
  settings.scope = Object.keys(decks[mode])[0];
  renderScopes();
  resetCard();
}
function renderScopes() {
  const glyph = settings.script === 'kata' ? 1 : 0;
  choices('scope', Object.entries(decks[mode]).map(([name,items]) => {
    const mark = mode === 'kana' ? items[0][glyph] : items.length + (mode === 'words' ? ' 词' : ' 句');
    return [name,name,mark];
  }));
}
function flip(step) {
  const nextIndex = index + step;
  if (nextIndex < 0 || nextIndex >= decks[mode][settings.scope].length) return;
  stopSound();
  animateCardStack(card.closest('[data-ui-card-stack]'), step, () => {
    index = nextIndex;
    revealed = false;
    render();
  });
}

choices('script', scripts);
choices('method', methods);
choices('answer', [['reveal','点击后显示','？'],['always','始终显示','答']]);
choices('sound', [['off','手动播放','手'],['on','自动播放','speaker']]);
for (const option of document.querySelectorAll('[name="mode"]')) {
  option.addEventListener('change', () => setMode(option.value));
}
previous.addEventListener('click', () => flip(-1));
next.addEventListener('click', () => flip(1));
play.addEventListener('click', playPronunciation);
window.addEventListener('pagehide', stopSound);
document.querySelector('[data-ui-card-stack]').addEventListener('ui-card-swipe', event => flip(event.detail));
card.addEventListener('click', () => {
  revealed = !revealed;
  render();
  if (settings.sound === 'on') playPronunciation();
});
document.addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]') || event.target.closest('input, select, textarea, summary')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    flip(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
setMode(document.querySelector('[name="mode"]:checked').value);
