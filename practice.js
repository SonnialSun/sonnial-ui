// Menu, cards and game behavior from https://sonnialsun.github.io/kana-practice/
// The original recordings are loaded individually to avoid a 22 MB initial download.
const basicCards = [
  ['あいうえお', 'a i u e o'],
  ['かきくけこ', 'ka ki ku ke ko'],
  ['さしすせそ', 'sa shi su se so'],
  ['たちつてと', 'ta chi tsu te to'],
  ['なにぬねの', 'na ni nu ne no'],
  ['はひふへほ', 'ha hi fu he ho'],
  ['まみむめも', 'ma mi mu me mo'],
  ['やゆよ', 'ya yu yo'],
  ['らりるれろ', 'ra ri ru re ro'],
  ['わをん', 'wa wo n'],
].flatMap(([kana, readings]) =>
  readings.split(' ').map((romaji, index) => ({
    romaji,
    hira: kana[index],
    kata: String.fromCharCode(kana.charCodeAt(index) + 0x60),
  }))
);

const notes = {
  wo: ['罗马音写作 wo，现代日语里通常读作 o。', 'Written wo in rōmaji and usually pronounced o in modern Japanese.'],
  n: ['鼻音，占一拍，实际发音会随前后音变化。', 'A one-beat nasal sound. Its pronunciation depends on the surrounding sounds.'],
};
const advanced = JSON.parse(document.querySelector('#advancedDecks').textContent);
const materials = JSON.parse(document.querySelector('#studyMaterials').textContent);
const resources = JSON.parse(document.querySelector('#studyResources').textContent);
const resourcePanel = document.querySelector('#learningResources');
const ranges = {
  kana: [['mixed', '全部随机'], ['all', '基本假名'], ...Object.entries(advanced).map(([key, group]) => [key, group.label])],
};
const decks = new Map([
  ['all', basicCards],
  ['mixed', [...basicCards, ...Object.values(advanced).flatMap(group => group.cards)]],
  ...Object.entries(advanced).map(([key, group]) => [key, group.cards]),
  ...Object.entries(materials).map(([key, group]) => [key, group.cards]),
]);
for (const section of ['words', 'phrases']) {
  const groups = Object.entries(materials).filter(([, group]) => group.section === section && group.cards.length);
  const allKey = section + '-all';
  ranges[section] = [[allKey, '全部随机'], ...groups.map(([key, group]) => [key, group.label])];
  decks.set(allKey, groups.flatMap(([, group]) => group.cards));
}
const choiceMarks = {
  mixed: 'random', 'words-all': 'random', 'phrases-all': 'random', all: 'あ', voiced: 'が', semi: 'ぱ',
  yoon: 'きゃ', sokuon: 'っ', long: 'line', nasal: 'ん', numbers: '123', times: 'clock',
  food: '食', transport: '駅', daily: '物', greetings: '礼', ordering: '膳',
  shopping: '円', conversation: '話', travel: '旅',
  'convenience-words': '店', convenience: '店', 'schedule-words': 'clock', schedule: 'clock',
  'home-words': '家', home: '家', 'work-study-words': '学', 'work-study': '学',
  'stay-words': '宿', stay: '宿',
  'ordering-words': '膳',
  'shopping-words': '円',
  'conversation-words': '話',
};
const rangeLabelsEn = {
  mixed: 'Shuffle All', 'words-all': 'Shuffle All', 'phrases-all': 'Shuffle All', all: 'Basic Kana',
  voiced: 'Voiced Sounds', semi: 'P Sounds', yoon: 'Combined Kana', sokuon: 'Small っ',
  long: 'Long Vowels', nasal: 'Nasal ん', numbers: 'Numbers', times: 'Time', food: 'Food',
  transport: 'Transport', daily: 'Everyday Items', greetings: 'Greetings', ordering: 'Ordering Food',
  shopping: 'Shopping', conversation: 'Everyday Conversation', travel: 'Getting Around',
  'convenience-words': 'Convenience Store', convenience: 'Convenience Store',
  'schedule-words': 'Days & Time', schedule: 'Making Plans', 'home-words': 'At Home', home: 'At Home',
  'work-study-words': 'Work & Study', 'work-study': 'Work & Study', 'stay-words': 'Hotel Stay', stay: 'Hotel Stay',
  'ordering-words': 'Ordering Food',
  'shopping-words': 'Shopping',
  'conversation-words': 'Everyday Conversation',
};
const languages = [['zh-CN', '中文', '中', 'zh-CN'], ['en', 'English', 'EN', 'en']];
const languageChoices = document.querySelector('#languageChoices');
const localizedMarkup = [
  ...Array.from(document.querySelectorAll('[data-en]'), el => [el, 'textContent', el.textContent, el.dataset.en]),
  ...Array.from(document.querySelectorAll('[data-en-label]'), el => [el, 'ariaLabel', el.ariaLabel, el.dataset.enLabel]),
  ...Array.from(document.querySelectorAll('[data-en-title]'), el => [el, 'title', el.title, el.dataset.enTitle]),
];
const focusChoices = document.querySelector('#focusChoices');
const modeChoices = document.querySelector('#modeChoices');
const scopeChoices = document.querySelector('#scopeChoices');
const settings = document.querySelector('#practiceSettings');
const globalSettings = document.querySelector('#globalSettings');
const sectionButtons = document.querySelectorAll('[data-section]');
const glyphs = document.querySelector('.glyphs');
const japaneseText = document.querySelector('#japaneseText');
const chineseText = document.querySelector('#chineseText');
const hira = document.querySelector('#hira');
const kata = document.querySelector('#kata');
const tiles = { hira: document.querySelector('#hiraTile'), kata: document.querySelector('#kataTile') };
const hint = document.querySelector('#hint');
const romaji = document.querySelector('#romaji');
const note = document.querySelector('#note');
const stack = document.querySelector('.deck-stack');
const reveal = document.querySelector('#reveal');
const dialogueButton = document.querySelector('#dialogueButton');
const dialoguePanel = document.querySelector('#dialoguePanel');
const dialogueLines = document.querySelector('#dialogueLines');
const dialogueSoundStatus = document.querySelector('#dialogueSoundStatus');
const previous = document.querySelector('#previous');
const next = document.querySelector('#next');
const revealLabel = document.querySelector('#revealLabel');
const counter = document.querySelector('#counter');
const sound = document.querySelector('#audio');
const soundStatus = document.querySelector('#soundStatus');
const voiceChoices = document.querySelector('#voiceChoices');
const voiceCredit = document.querySelector('#voiceCredit');
const deviceVoiceHint = document.querySelector('#deviceVoiceHint');
const voiceDiagnostics = document.querySelector('#voiceDiagnostics');
const showVoiceDiagnostics = new URLSearchParams(location.search).get('voice-diagnostics') === '1';
const isIPhone = /iPhone/i.test(navigator.userAgent);
const volumeSlider = document.querySelector('#volume');
const volumeValue = document.querySelector('#volumeValue');
const speechSynth = window.speechSynthesis;
const systemJapaneseVoice = 'system-ja';
const japaneseVoices = new Map();
const chosenRange = new Map([['kana', 'all']]);
const chosenMode = new Map();
const audioPreferenceKey = 'ui-template-kana-practice-audio';
const languagePreferenceKey = 'ui-template-kana-practice-language';
let language = 'zh-CN';
let activeSection = 'kana';
let activeRange = 'all';
let activeFocus = 'hira';
let activeMode = 'meaning';
let listeningPending = false;
let retryOnReveal = false;
let activeVoice = systemJapaneseVoice;
let preferredVoice = null;
let utterance;
let speechStartTimer;
let adjustedRecordingUrl;
let recordingKey;
let fallbackRetry;
let playIndicator = reveal;

try {
  if (localStorage.getItem(languagePreferenceKey) === 'en') language = 'en';
} catch {
  // Default to Chinese if storage is unavailable.
}

try {
  const saved = JSON.parse(localStorage.getItem(audioPreferenceKey));
  if (typeof saved?.voice === 'string' && saved.voice) preferredVoice = saved.voice;
  if (Number.isInteger(saved?.volume) && saved.volume >= 0 && saved.volume <= 100) {
    volumeSlider.value = saved.volume;
    syncUiRange(volumeSlider);
  }
} catch {
  // Audio controls still work when storage is unavailable.
}
volumeValue.value = volumeSlider.value + '%';

function saveAudioPreferences() {
  try {
    localStorage.setItem(audioPreferenceKey, JSON.stringify({
      voice: preferredVoice,
      volume: volumeSlider.valueAsNumber,
    }));
  } catch {
    // Keep the selection for this page even if the browser rejects storage.
  }
}

function textFor(chinese, english) {
  return language === 'en' ? english : chinese;
}

function focusOptions() {
  return [['hira', textFor('平假名', 'Hiragana'), 'あ'], ['kata', textFor('片假名', 'Katakana'), 'ア']];
}

function modeOptions() {
  return [
    ['meaning', textFor('看日语 → 想中文', 'Read Japanese → Think in English'), '日'],
    ['speaking', textFor('看中文 → 说日语', 'Read English → Say It in Japanese'), textFor('中', 'EN')],
    ['listening', textFor('听日语 → 想意思', 'Listen to Japanese → Think of the Meaning'), 'speaker'],
  ];
}

function rangeLabel(key, chinese) {
  return textFor(chinese, rangeLabelsEn[key]);
}

function updateSettingsSummary() {
  document.querySelector('#currentFocus').textContent = focusOptions().find(([key]) => key === activeFocus)[1];
  document.querySelector('#currentMode').textContent = modeOptions().find(([key]) => key === activeMode)[1];
  const [, chinese] = ranges[activeSection].find(([key]) => key === activeRange);
  document.querySelector('#currentScope').textContent = rangeLabel(activeRange, chinese);
  renderResources();
}

function renderResources() {
  const visible = resources.filter(resource =>
    (!resource.section || resource.section === activeSection)
    && (!resource.scene || resource.scene === activeRange || activeRange === activeSection + '-all'));
  resourcePanel.hidden = !visible.length;
  resourcePanel.querySelector('ul').replaceChildren(...visible.map(resource => {
    const entry = document.createElement('li');
    const title = document.createElement(resource.url ? 'a' : 'span');
    title.textContent = textFor(resource.title, resource.titleEn || resource.title);
    if (resource.url) {
      title.href = resource.url;
      title.target = '_blank';
      title.rel = 'noopener noreferrer';
    }
    entry.append(title);
    const note = textFor(resource.note, resource.noteEn || resource.note);
    if (note) {
      const explanation = document.createElement('p');
      explanation.textContent = note;
      entry.append(explanation);
    }
    return entry;
  }));
}

function renderPracticeOptions() {
  renderChoices(focusChoices, 'kana-focus', focusOptions(), activeFocus);
  renderChoices(modeChoices, 'practice-mode', modeOptions(), activeMode);
  renderChoices(scopeChoices, 'range', ranges[activeSection].map(([key, label]) =>
    [key, rangeLabel(key, label), choiceMarks[key]]), activeRange);
  updateSettingsSummary();
}

function renderChoices(container, name, items, selected) {
  container.replaceChildren(...items.map(([key, text, mark, captionLanguage]) => {
    const label = document.createElement('label');
    label.className = 'ui-choice ui-choice--tile kana-choice';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = name;
    input.value = key;
    input.checked = key === selected;
    const tile = document.createElement('span');
    tile.className = 'ui-choice-tile';
    const icon = document.createElement('span');
    icon.className = 'ui-choice-mark';
    icon.setAttribute('aria-hidden', 'true');
    const symbol = { random: 'shuffle', clock: 'clock', line: 'minus', speaker: 'speaker' }[mark];
    if (symbol) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'ui-icon');
      const use = document.createElementNS(svg.namespaceURI, 'use');
      use.setAttribute('href', 'icons.svg#' + symbol);
      svg.append(use);
      icon.append(svg);
    } else {
      icon.lang = 'ja';
      icon.textContent = mark;
    }
    const caption = document.createElement('span');
    caption.className = 'ui-choice-caption';
    if (captionLanguage) caption.lang = captionLanguage;
    caption.textContent = text;
    tile.append(icon, caption);
    label.append(input, tile);
    return label;
  }));
}

function selectSection(section) {
  activeSection = section;
  for (const option of sectionButtons) option.checked = option.value === section;
  activeRange = chosenRange.get(section) ?? ranges[section][0][0];
  activeMode = chosenMode.get(section) ?? 'meaning';
  renderPracticeOptions();
  document.querySelector('#focusField').hidden = section !== 'kana';
  document.querySelector('#focusSummary').hidden = section !== 'kana';
  document.querySelector('#modeField').hidden = section === 'kana';
  document.querySelector('#modeSummary').hidden = section === 'kana';
  stopTurnAnimation();
  startRound();
}

function refreshVoices() {
  japaneseVoices.clear();
  for (const voice of speechSynth?.getVoices() ?? []) {
    if (/^ja(?:[-_]|$)/i.test(voice.lang)) {
      japaneseVoices.set(voice.voiceURI, voice);
    }
  }
  const available = [...japaneseVoices.values()].filter(voice => voice.localService);
  const defaultVoice = available.find(voice => /kyoko|きょうこ|キョウコ/i.test(voice.name))
    ?? available.find(voice => voice.default)
    ?? available[0];
  const focusedVoice = voiceChoices.contains(document.activeElement) ? document.activeElement.value : null;
  activeVoice = preferredVoice ?? defaultVoice?.voiceURI ?? systemJapaneseVoice;
  renderVoiceOptions();
  if (focusedVoice !== null) {
    const radios = [...voiceChoices.querySelectorAll('input')];
    (radios.find(input => input.value === focusedVoice) ?? radios.find(input => input.checked))?.focus();
  }
}

function renderVoiceOptions() {
  const voices = [...japaneseVoices.values()];
  const labels = new Map();
  const choices = [];
  if (speechSynth && window.SpeechSynthesisUtterance) {
    choices.push([systemJapaneseVoice, textFor('系统默认日语（设备）', 'System Default Japanese (Device)'), 'speaker']);
  }
  for (const voice of voices) {
    const matching = voices.filter(option => option.name === voice.name);
    let label = matching.length > 1 ? voice.name + ' ' + (matching.indexOf(voice) + 1) : voice.name;
    const id = voice.voiceURI.toLowerCase();
    if (voice.localService && voice.name === 'Kyoko') {
      if (id === 'com.apple.voice.compact.ja-jp.kyoko' || id === 'com.apple.ttsbundle.kyoko-compact') {
        label = textFor('Kyoko（普通版）', 'Kyoko (Standard)');
      } else if (id === 'com.apple.voice.enhanced.ja-jp.kyoko') {
        label = textFor('Kyoko（优化音质）', 'Kyoko (Enhanced)');
      }
    }
    const sourceLabel = voice.localService ? textFor('（设备）', ' (Device)') : textFor('（浏览器在线）', ' (Browser Online)');
    labels.set(voice.voiceURI, label);
    choices.push([voice.voiceURI, label + sourceLabel, 'speaker']);
  }
  if (activeVoice && !choices.some(([key]) => key === activeVoice)) {
    choices.push([activeVoice, textFor('已选设备语音暂不可用', 'Selected Device Voice Unavailable'), 'speaker']);
  }
  renderChoices(voiceChoices, 'pronunciation-voice', choices, activeVoice);
  deviceVoiceHint.hidden = !isIPhone || !speechSynth;
  if (showVoiceDiagnostics) {
    const local = voices.filter(voice => voice.localService);
    const online = voices.filter(voice => !voice.localService);
    const describe = entries => entries.map(voice => labels.get(voice.voiceURI) + ' [' + voice.lang + ', ' + voice.voiceURI + ']').join('、') || textFor('无', 'None');
    voiceDiagnostics.hidden = false;
    voiceDiagnostics.textContent = textFor(
      `浏览器返回的日语语音共 ${voices.length} 个。本地 ${local.length} 个（${describe(local)}），非本地 ${online.length} 个（${describe(online)}）。`,
      `Browser reports ${voices.length} Japanese voices. Local: ${local.length} (${describe(local)}). Non-local: ${online.length} (${describe(online)}).`);
  }
}

function updateLanguage() {
  document.documentElement.lang = language;
  for (const [element, property, chinese, english] of localizedMarkup) {
    element[property] = textFor(chinese, english);
  }
  for (const credit of voiceCredit.children) credit.hidden = credit.lang !== language;
  renderPracticeOptions();
  renderVoiceOptions();
  if (card) {
    const answered = !romaji.hidden;
    renderCard();
    if (answered) showAnswer();
    setSoundError(soundStatus.dataset.error);
  }
}

function stopPronunciation() {
  playIndicator.removeAttribute('data-playing');
  sound.pause();
  clearTimeout(speechStartTimer);
  if (utterance) {
    utterance = null;
    speechSynth.cancel();
  }
}

sound.addEventListener('playing', () => {
  if (!sound.paused && !sound.ended) playIndicator.setAttribute('data-playing', '');
});
for (const event of ['pause', 'ended', 'waiting']) {
  sound.addEventListener(event, () => {
    if (!utterance && (sound.paused || sound.ended || sound.readyState < sound.HAVE_FUTURE_DATA)) {
      playIndicator.removeAttribute('data-playing');
    }
  });
}

function clearRecording() {
  sound.removeAttribute('src');
  recordingKey = undefined;
  if (adjustedRecordingUrl) {
    URL.revokeObjectURL(adjustedRecordingUrl);
    adjustedRecordingUrl = undefined;
  }
}

async function recordingSource(clipKey, request) {
  const url = 'assets/practice/' + encodeURIComponent(clipKey) + '.wav';
  const level = volumeSlider.valueAsNumber / 100;
  if (level === 1) return url;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Missing recording');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (request !== playRequest) return;
  const wavHeaderBytes = 44;
  const wave = new DataView(bytes.buffer);
  for (let offset = wavHeaderBytes; offset < wave.byteLength; offset += 2) {
    wave.setInt16(offset, Math.round(wave.getInt16(offset, true) * level), true);
  }
  adjustedRecordingUrl = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
  return adjustedRecordingUrl;
}

async function playRecording(request, clipKey) {
  if (request !== playRequest) return;
  try {
    if (recordingKey !== clipKey) {
      clearRecording();
      const src = await recordingSource(clipKey, request);
      if (request !== playRequest) return;
      sound.src = src;
      recordingKey = clipKey;
    }
    sound.currentTime = 0;
    await sound.play();
    if (request === playRequest) setSoundError('fallback');
  } catch (error) {
    if (request !== playRequest) return;
    retryOnReveal = reveal.hasAttribute('data-listening');
    if (error?.name === 'NotAllowedError') {
      fallbackRetry = { clipKey, voice: activeVoice };
      setSoundError('fallback-retry');
    } else {
      setSoundError('playback');
    }
  }
}

function setSoundError(error) {
  const status = dialoguePanel.open ? dialogueSoundStatus : soundStatus;
  if (error) status.dataset.error = error;
  else delete status.dataset.error;
  const messages = {
    fallback: ['设备语音未能播放，已使用备用录音。', 'Device speech was unavailable. A backup recording played.'],
    'fallback-retry': ['设备语音未能播放。请再点一次喇叭以播放备用录音。', 'Device speech was unavailable. Tap the speaker again to play the backup recording.'],
    playback: ['发音播放失败，请重试。', 'Audio could not play. Please try again.'],
  };
  status.textContent = error ? textFor(...messages[error]) : '';
}

let card;
let deck;
let position;
let playRequest = 0;

function showGlyph(element, text, marks) {
  if (!marks) {
    element.textContent = text;
    return;
  }
  const letters = Array.from(text, (letter, index) => {
    if (!marks.includes(index)) return letter;
    const mark = document.createElement('mark');
    mark.textContent = letter;
    return mark;
  });
  element.replaceChildren(...letters);
}

function showCard() {
  playRequest += 1;
  stopPronunciation();
  clearRecording();
  setSoundError();
  card = deck[position];
  retryOnReveal = false;
  listeningPending = activeSection !== 'kana' && activeMode === 'listening';
  renderCard();
  if (!settings.open) playPendingListeningCard();
}

function renderCard() {
  const isKana = activeSection === 'kana';
  const isSpeaking = !isKana && activeMode === 'speaking';
  const isListening = !isKana && activeMode === 'listening';
  glyphs.hidden = !isKana;
  japaneseText.hidden = isKana || isSpeaking || isListening;
  chineseText.hidden = !isSpeaking;
  reveal.toggleAttribute('data-listening', isListening);
  if (isKana) {
    delete reveal.dataset.content;
    glyphs.toggleAttribute('data-word', Boolean(card.word));
    glyphs.toggleAttribute('data-compound', !card.word && card.hira.length > 1);
    showGlyph(hira, card.hira, card.marks);
    showGlyph(kata, card.kata, card.marks);
  } else {
    reveal.dataset.content = activeSection;
    japaneseText.textContent = card.japanese;
    chineseText.lang = language;
    chineseText.textContent = textFor(card.meaning, card.meaningEn);
  }
  const promptId = isKana ? glyphs.id : isSpeaking ? chineseText.id : japaneseText.id;
  reveal.setAttribute('aria-labelledby', isListening ? revealLabel.id : `${promptId} ${revealLabel.id}`);
  revealLabel.textContent = isListening ? textFor('看答案', 'Show Answer') : textFor('看答案并听发音', 'Show Answer and Play Audio');
  hint.textContent = isKana
    ? card.word ? textFor('这个词怎么读？', 'How do you read this word?') : textFor('这个假名怎么读？', 'How do you read this kana?')
    : isListening ? textFor('点卡片看答案', 'Tap the card to see the answer')
      : isSpeaking ? textFor('用日语怎么说？', 'How do you say this in Japanese?')
        : textFor('这是什么意思？', 'What does this mean?');
  hint.hidden = false;
  dialogueButton.hidden = true;
  romaji.hidden = true;
  note.hidden = true;
  counter.textContent = `${position + 1} / ${deck.length}`;
  previous.disabled = position === 0;
  next.setAttribute('aria-label', position + 1 === deck.length
    ? textFor('开始新一轮', 'Start a New Round') : textFor('下一张', 'Next Card'));
}

function startRound() {
  const previous = card;
  deck = [...decks.get(activeRange)];
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [deck[index], deck[other]] = [deck[other], deck[index]];
  }
  if (deck.length > 1 && deck[0] === previous) {
    const other = 1 + Math.floor(Math.random() * (deck.length - 1));
    [deck[0], deck[other]] = [deck[other], deck[0]];
  }
  position = 0;
  showCard();
}

function showAnswer() {
  const isKana = activeSection === 'kana';
  const isSpeaking = !isKana && activeMode === 'speaking';
  const reading = card.romaji;
  hint.hidden = true;
  romaji.lang = isKana ? 'ja-Latn' : isSpeaking ? 'ja' : language;
  romaji.textContent = isKana ? reading : isSpeaking ? card.japanese : textFor(card.meaning, card.meaningEn);
  romaji.hidden = false;
  dialogueButton.hidden = !card.dialogue;
  note.lang = isKana ? language : 'ja';
  const [noteZh = '', noteEn = ''] = notes[reading] ?? [];
  note.textContent = isKana ? textFor(card.note ?? noteZh, card.noteEn ?? noteEn) : card.reading;
  note.hidden = !note.textContent;
  revealLabel.textContent = textFor('再听一次', 'Play Again');
  if (reveal.hasAttribute('data-listening')) {
    reveal.removeAttribute('data-listening');
    japaneseText.hidden = false;
    reveal.setAttribute('aria-labelledby', 'japaneseText revealLabel');
  }
}

function playPendingListeningCard() {
  if (!listeningPending) return;
  listeningPending = false;
  void pronounceCard();
}

reveal.addEventListener('click', () => {
  showAnswer();
  void pronounceCard();
});

async function pronounceCard(entry = card, indicator = reveal) {
  const request = ++playRequest;
  stopPronunciation();
  playIndicator = indicator;
  retryOnReveal = false;
  setSoundError();
  const clipKey = entry.audioKey ?? entry.romaji;
  const retryBackup = fallbackRetry?.clipKey === clipKey && fallbackRetry.voice === activeVoice;
  fallbackRetry = undefined;
  if (retryBackup) {
    await playRecording(request, clipKey);
    return;
  }

  const voice = japaneseVoices.get(activeVoice);
  if (!speechSynth || !window.SpeechSynthesisUtterance || (!voice && activeVoice !== systemJapaneseVoice)) {
    await playRecording(request, clipKey);
    return;
  }

  // Request media playback on browsers that expose the audio session API.
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch {
    // The speech engine can still be tried when the session type is unavailable.
  }

  const exceptions = { wo: 'オ', di: 'ジ', du: 'ズ' };
  const spoken = entry.spoken ?? exceptions[clipKey] ?? entry.kata;
  const message = new SpeechSynthesisUtterance(spoken);
  message.lang = voice?.lang ?? 'ja-JP';
  if (voice) message.voice = voice;
  message.rate = 0.9;
  message.volume = volumeSlider.valueAsNumber / 100;
  function finishSpeech() {
    if (request !== playRequest || utterance !== message) return false;
    clearTimeout(speechStartTimer);
    utterance = null;
    indicator.removeAttribute('data-playing');
    return true;
  }
  function failSpeech() {
    if (finishSpeech()) void playRecording(request, clipKey);
  }
  message.onstart = () => {
    if (utterance !== message) return;
    clearTimeout(speechStartTimer);
    indicator.setAttribute('data-playing', '');
  };
  message.onend = finishSpeech;
  message.onerror = failSpeech;
  utterance = message;
  speechStartTimer = setTimeout(() => {
    if (!finishSpeech()) return;
    speechSynth.cancel();
    void playRecording(request, clipKey);
  }, 3000);
  try {
    if (speechSynth.paused) speechSynth.resume();
    speechSynth.speak(message);
  } catch {
    failSpeech();
  }
}

function openDialogue() {
  playRequest += 1;
  stopPronunciation();
  const speakerIcon = reveal.querySelector('.ui-audio-icon');
  const firstRole = card.dialogue[0].role;
  dialogueLines.replaceChildren(...card.dialogue.map((line, index) => {
    const turn = document.createElement('li');
    turn.className = 'ui-message';
    turn.dataset.align = line.role === firstRole ? 'start' : 'end';

    const text = document.createElement('div');
    const role = document.createElement('span');
    role.className = 'ui-message-label';
    role.textContent = textFor(line.role, line.roleEn);
    const japanese = document.createElement('span');
    japanese.className = 'ui-subsection-title';
    japanese.lang = 'ja';
    japanese.textContent = line.japanese;
    const translation = document.createElement('span');
    translation.className = 'ui-body-description';
    translation.textContent = textFor(line.meaning, line.meaningEn);
    text.className = "ui-message-text";
    text.append(japanese, translation);

    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'ui-button ui-icon-button ui-icon-button--bare';
    play.setAttribute('aria-label', textFor(`播放第 ${index + 1} 句`, `Play Line ${index + 1}`));
    const icon = speakerIcon.cloneNode(true);
    icon.setAttribute('aria-hidden', 'true');
    play.append(icon);
    play.addEventListener('click', () => void pronounceCard(line, play));
    const bubble = document.createElement('div');
    bubble.className = 'ui-message-body';
    bubble.append(text, play);
    turn.append(role, bubble);
    return turn;
  }));
  openUiDialog(dialoguePanel);
  setSoundError();
}

dialogueButton.addEventListener('click', openDialogue);
dialoguePanel.addEventListener('close', () => {
  if (!dialoguePanel.contains(playIndicator)) return;
  playRequest += 1;
  stopPronunciation();
  playIndicator = reveal;
});

function stopTurnAnimation() { cancelCardStackDismissal(stack); }

function turnCard(direction) {
  const destination = position + direction;
  if (destination < 0) return;
  dismissCardStack(stack, direction, () => {
    if (destination === deck.length) {
      startRound();
    } else {
      position = destination;
      showCard();
    }
  });
}

previous.addEventListener('click', () => turnCard(-1));
next.addEventListener('click', () => turnCard(1));
stack.addEventListener('ui-card-swipe', event => turnCard(event.detail));

scopeChoices.addEventListener('change', event => {
  activeRange = event.target.value;
  chosenRange.set(activeSection, activeRange);
  updateSettingsSummary();
  stopTurnAnimation();
  startRound();
});
function chooseVoice(event) {
  if (!(event.target instanceof HTMLInputElement) || !event.target.checked) return;
  if (activeVoice === event.target.value && preferredVoice === activeVoice) return;
  activeVoice = event.target.value;
  preferredVoice = activeVoice;
  fallbackRetry = undefined;
  saveAudioPreferences();
  playRequest += 1;
  stopPronunciation();
  setSoundError();
}

voiceChoices.addEventListener('click', chooseVoice);
voiceChoices.addEventListener('change', chooseVoice);
volumeSlider.addEventListener('input', () => {
  volumeValue.value = volumeSlider.value + '%';
  playRequest += 1;
  stopPronunciation();
  clearRecording();
});
volumeSlider.addEventListener('change', saveAudioPreferences);
// Start from the closing gesture where browsers restrict playback to user input.
settings.addEventListener('submit', playPendingListeningCard);
settings.addEventListener('cancel', playPendingListeningCard);
settings.addEventListener('close', playPendingListeningCard);
for (const option of sectionButtons) {
  option.addEventListener('click', event => {
    // After a pointer selection, arrow keys should return to the practice deck.
    if (event.detail > 0) option.blur();
  });
  option.addEventListener('change', () => {
    if (option.checked && option.value !== activeSection) selectSection(option.value);
  });
}
speechSynth?.addEventListener('voiceschanged', refreshVoices);
refreshVoices();
let navigatingWithTab = false;
document.addEventListener('pointerdown', () => {
  navigatingWithTab = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Tab') navigatingWithTab = true;
  if (settings.open || globalSettings.open || dialoguePanel.open || event.defaultPrevented || event.isComposing
    || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target;
  if (!(target instanceof Element) || target.isContentEditable || target.closest('input, select, textarea')) return;
  if (event.key === ' ' && (target.closest('summary, a[href], #dialogueButton') || (navigatingWithTab && target.closest('button')))) return;
  const action = event.key === ' ' ? reveal : event.key === 'ArrowRight' ? next : event.key === 'ArrowLeft' ? previous : null;
  if (!action) return;
  event.preventDefault();
  if (!event.repeat) action.click();
});

renderChoices(languageChoices, 'interface-language', languages, language);
languageChoices.addEventListener('change', event => {
  language = event.target.value;
  try {
    localStorage.setItem(languagePreferenceKey, language);
  } catch {
    // Keep this page in the chosen language even if storage is unavailable.
  }
  updateLanguage();
});
modeChoices.addEventListener('change', event => {
  activeMode = event.target.value;
  chosenMode.set(activeSection, activeMode);
  updateSettingsSummary();
  stopTurnAnimation();
  showCard();
});
focusChoices.addEventListener('change', event => {
  activeFocus = event.target.value;
  const tile = tiles[activeFocus];
  if (glyphs.firstElementChild !== tile) glyphs.prepend(tile);
  updateSettingsSummary();
});

updateLanguage();
// A tap can select a section before the deferred game script finishes loading.
selectSection(document.querySelector('[data-section]:checked')?.value ?? 'kana');
