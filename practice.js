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
  },
};

const scope = document.querySelector('#deck-scope');
const card = document.querySelector('#practice-card');
const prompt = document.querySelector('#practice-prompt');
const answer = document.querySelector('#practice-answer');
const previous = document.querySelector('#previous-card');
const next = document.querySelector('#next-card');
const answerMode = document.querySelector('#answer-mode');
const audio = document.querySelector('#practice-sound');
const soundStatus = document.querySelector('#practice-audio-status');

let mode = 'kana';
let index = 0;
let revealed = false;

function render() {
  const cards = decks[mode][scope.value];
  const script = document.querySelector('[name="script"]:checked').value;
  const [hira, kata, translation] = cards[index];
  prompt.textContent = script === 'kata' ? kata : hira;
  answer.textContent = revealed || answerMode.value === 'always'
    ? translation
    : mode === 'kana' ? '点击查看读音' : '点击查看释义';
  document.querySelector('#practice-count').textContent = `${index + 1} / ${cards.length}`;
  previous.disabled = index === 0;
  next.disabled = index === cards.length - 1;
  const scriptName = script === 'kata' ? '片假名' : '平假名';
  document.querySelector('#practice-scope').textContent = mode === 'kana' ? `${scriptName} · ${scope.value}` : scope.value;
}

function resetCard() {
  index = 0;
  revealed = false;
  soundStatus.textContent = '';
  render();
}

function setMode(value) {
  mode = value;
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  }
  document.querySelector('#script-field').hidden = mode !== 'kana';
  scope.replaceChildren(...Object.keys(decks[mode]).map(label => new Option(label, label)));
  resetCard();
}

function flip(step) {
  const nextIndex = index + step;
  if (nextIndex < 0 || nextIndex >= decks[mode][scope.value].length) return;
  animateCardStack(card.closest('[data-ui-card-stack]'), step, () => {
    index = nextIndex;
    revealed = false;
    soundStatus.textContent = '';
    render();
  });
}

for (const button of document.querySelectorAll('[data-mode]')) {
  button.addEventListener('click', () => setMode(button.dataset.mode));
}
for (const option of document.querySelectorAll('[name="script"]')) {
  option.addEventListener('change', resetCard);
}
scope.addEventListener('change', resetCard);
answerMode.addEventListener('change', render);
previous.addEventListener('click', () => flip(-1));
next.addEventListener('click', () => flip(1));
function playPronunciation() {
  soundStatus.textContent = '';
  if (!('speechSynthesis' in window)) {
    soundStatus.textContent = '当前浏览器不支持朗读。';
    return;
  }
  const speech = new SpeechSynthesisUtterance(prompt.textContent);
  speech.lang = 'ja-JP';
  speech.onerror = event => {
    if (event.error !== 'interrupted' && event.error !== 'canceled') {
      soundStatus.textContent = '当前设备未能播放日语发音。';
    }
  };
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(speech);
}

document.querySelector('#practice-play').addEventListener('click', playPronunciation);
document.querySelector('[data-ui-card-stack]').addEventListener('ui-card-swipe', event => flip(event.detail));
card.addEventListener('click', () => {
  revealed = !revealed;
  render();
  if (audio.checked) playPronunciation();
});
document.addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]') || event.target.closest('input, select, textarea, summary')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    flip(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
setMode('kana');
