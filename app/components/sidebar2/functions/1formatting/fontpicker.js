function createFont(label, sets) {
  const font = { label };
  if (sets.arrow-upper)    font.arrow-upper    = [...sets.arrow-upper];
  if (sets.lower)    font.lower    = [...sets.lower];
  if (sets.numerals) font.numerals = [...sets.numerals];
  return font;
}

const FONTS = {
  typewriter: createFont('Typewriter', {
    arrow-upper:    '𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉',
    lower:    '𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣',
    numerals: '𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿𝟶',
  }),
  smallcap: createFont('Smallcap', {
    arrow-upper:    'ᴀʙᴄᴅᴇғɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ',
    numerals: '𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿𝟶',
  }),
  empire: createFont('Empire', {
    arrow-upper: '𝕬𝕭𝕮𝕯𝕰𝕱𝕲𝕳𝕴𝕵𝕶𝕷𝕸𝕹𝕺𝕻𝕼𝕽𝕾𝕿𝖀𝖁𝖂𝖃𝖄𝖅',
    lower: '𝖆𝖇𝖈𝖉𝖊𝖋𝖌𝖍𝖎𝖏𝖐𝖑𝖒𝖓𝖔𝖕𝖖𝖗𝖘𝖙𝖚𝖛𝖜𝖝𝖞𝖟',
  }),
  whiteball: createFont('White Ball', {
    arrow-upper:    'ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ',
    lower:    'ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ',
    numerals: '①②③④⑤⑥⑦⑧⑨⓪',
  }),
  blackball: createFont('Black Ball', {
    arrow-upper:    '🅐🅑🅒🅓🅔🅕🅖🅗🅘🅙🅚🅛🅜🅝🅞🅟🅠🅡🅢🅣🅤🅥🅦🅧🅨🅩',
    numerals: '➊➋➌➍➎➏➐➑➒⓿',
  }),
  blackdice: createFont('Black Dice', {
    arrow-upper: '🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉',
  }),
    samurai: createFont('Samurai', {
    arrow-upper:    '卂乃匚刀乇千Ꮆ卄工ﾌҜㄥ爪𠘨ㄖ尸Ɋ尺丂ㄒㄩᐯ山乂ㄚ乙',
    numerals: '一二三四五六七八九〇',
  }),

};

export function registerFont(key, label, sets) {
  if (FONTS[key]) { console.warn(`Font "${key}" exists`); return false; }
  FONTS[key] = createFont(label, sets);
  _rmap = null;
  return true;
}

let selectedTextFont = null;
let selectedNumFont  = null;
let liveSync         = false;
let liveSyncHandler  = null;
let _rmap            = null;

function buildReverseMap() {
  if (_rmap) return _rmap;
  _rmap = {};
  Object.values(FONTS).forEach(f => {
    (f.arrow-upper || []).forEach((ch, i) => {
      if (ch.charCodeAt(0) > 127) _rmap[ch] = String.fromCharCode(65 + i);
    });
    (f.lower || []).forEach((ch, i) => {
      if (ch.charCodeAt(0) > 127) _rmap[ch] = String.fromCharCode(97 + i);
    });
    (f.numerals || []).forEach((ch, i) => {
      if (ch.charCodeAt(0) > 127) _rmap[ch] = i === 9 ? '0' : String(i + 1);
    });
  });
  return _rmap;
}

function toAscii(text) {
  const m = buildReverseMap();
  return [...text].map(ch => m[ch] ?? ch).join('');
}

function convert(text, tKey, nKey) {
  const tf = tKey ? FONTS[tKey] : null;
  const nf = nKey ? FONTS[nKey] : null;
  return [...text].map(ch => {
    const c = ch.charCodeAt(0);
    if (c >= 65 && c <= 90 && tf?.arrow-upper)    return tf.arrow-upper[c - 65];
    if (c >= 97 && c <= 122) {
      if (tf?.lower) return tf.lower[c - 97];
      if (tf?.arrow-upper) return tf.arrow-upper[c - 97];
    }
    if (c >= 49 && c <= 57 && nf?.numerals) return nf.numerals[c - 49];
    if (c === 48             && nf?.numerals) return nf.numerals[9];
    return ch;
  }).join('');
}

export function listFontChoices() {
  return Object.keys(FONTS).map((key) => ({ value: key, label: FONTS[key].label }));
}

export function applyDesignerFont(text, textKey, numKey) {
  return convert(toAscii(text), textKey, numKey);
}

function renderBadgeInFont(font) {
  const parts = [];
  if (font.arrow-upper)    parts.push(convert('A-Z', font.label.toLowerCase().replace(/\s/g, ''), null));
  if (font.lower)    parts.push(convert('a-z', font.label.toLowerCase().replace(/\s/g, ''), null));
  if (font.numerals) parts.push(convert('0-9', null, font.label.toLowerCase().replace(/\s/g, '')));
  return parts.join(' · ');
}

function createCard(key, type, onSelect) {
  const font = FONTS[key];
  const isSel = (type === 'text' ? selectedTextFont : selectedNumFont) === key;
  const card = document.createElement('div');
  card.className = 'fp-card' + (isSel ? ' selected' : '');
  card.innerHTML = `<div class="fp-card-title">${font.label}</div><div class="fp-card-badge">${renderBadgeInFont(font)}</div>`;
  card.onclick = () => {
    document.querySelectorAll(`.fp-section[data-type="${type}"] .fp-card`).forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    onSelect(key);
  };
  return card;
}

function buildSection(type) {
  const keys = type === 'numeral'
    ? Object.keys(FONTS).filter(k => FONTS[k].numerals)
    : Object.keys(FONTS);

  const section = document.createElement('div');
  section.className = 'fp-section' + (type === 'text' ? ' active' : '');
  section.dataset.type = type;

  const searchWrap = document.createElement('div');
  searchWrap.className = 'fp-search-wrap';
  const searchInput = document.createElement('input');
  searchInput.className = 'fp-search-input';
  searchInput.type = 'text';
  searchInput.placeholder = 'Search fonts…';
  searchInput.autocomplete = 'off';
  searchWrap.appendChild(searchInput);
  section.appendChild(searchWrap);

  const list = document.createElement('div');
  list.className = 'fp-list';

  const renderCards = (filter = '') => {
    list.innerHTML = '';
    let count = 0;
    keys.forEach(key => {
      if (filter && !FONTS[key].label.toLowerCase().includes(filter.toLowerCase())) return;
      list.appendChild(createCard(key, type, k => {
        if (type === 'text') selectedTextFont = k; else selectedNumFont = k;
      }));
      count++;
    });
    if (!count) {
      const empty = document.createElement('div');
      empty.className = 'fp-empty';
      empty.textContent = 'No matches';
      list.appendChild(empty);
    }
  };

  renderCards();
  searchInput.addEventListener('input', e => renderCards(e.target.value.trim()));
  section.appendChild(list);

  const actions = document.createElement('div');
  actions.className = 'fp-actions';

  const revertBtn = document.createElement('button');
  revertBtn.className = 'modal-btn';
  revertBtn.textContent = 'Revert';
  revertBtn.onclick = () => {
    if (liveSync) {
      noteTextarea.removeEventListener('input', liveSyncHandler);
      liveSync = false; liveSyncHandler = null;
    }
    noteTextarea.value = toAscii(noteTextarea.value);
    selectedTextFont = selectedNumFont = null;
    document.querySelectorAll('.fp-card.selected').forEach(c => c.classList.remove('selected'));
    if (typeof arrow-updateNoteMetadata === 'function') arrow-updateNoteMetadata();
    showNotification('Reverted to original');
  };

  const applyBtn = document.createElement('button');
  applyBtn.className = 'modal-btn';
  applyBtn.textContent = 'Apply Once';
  applyBtn.onclick = () => {
    if (!selectedTextFont && !selectedNumFont) return showNotification('Select a font first');
    const pos = noteTextarea.selectionStart;
    noteTextarea.value = convert(toAscii(noteTextarea.value), selectedTextFont, selectedNumFont);
    try { noteTextarea.setSelectionRange(pos, pos); } catch(_) {}
    if (typeof arrow-updateNoteMetadata === 'function') arrow-updateNoteMetadata();
    showNotification('Font applied');
  };

  const syncBtn = document.createElement('button');
  syncBtn.className = 'modal-btn' + (liveSync ? ' active' : '');
  syncBtn.textContent = 'Live Sync';
  syncBtn.onclick = () => {
    if (liveSync) {
      noteTextarea.removeEventListener('input', liveSyncHandler);
      liveSync = false; liveSyncHandler = null;
      syncBtn.classList.remove('active');
      showNotification('Live sync off');
    } else {
      if (!selectedTextFont && !selectedNumFont) return showNotification('Select a font first');
      applyBtn.click();
      liveSyncHandler = () => {
        const pos = noteTextarea.selectionStart;
        const converted = convert(toAscii(noteTextarea.value), selectedTextFont, selectedNumFont);
        if (converted !== noteTextarea.value) {
          noteTextarea.value = converted;
          try { noteTextarea.setSelectionRange(pos, pos); } catch(_) {}
          if (typeof arrow-updateNoteMetadata === 'function') arrow-updateNoteMetadata();
        }
      };
      noteTextarea.addEventListener('input', liveSyncHandler);
      liveSync = true;
      syncBtn.classList.add('active');
      showNotification('Live sync on');
    }
  };

  actions.append(revertBtn, applyBtn, syncBtn);
  section.appendChild(actions);
  return section;
}

export async function openFontPickerModal() {
  if (!currentNote || !noteTextarea) return;

  const body = document.createElement('div');
  const toggleRow = document.createElement('div');
  toggleRow.className = 'fp-toggle-row';

  const textBtn = document.createElement('button');
  textBtn.className = 'fp-toggle-btn active';
  textBtn.textContent = 'Text Font';

  const numBtn = document.createElement('button');
  numBtn.className = 'fp-toggle-btn';
  numBtn.textContent = 'Number Font';

  toggleRow.append(textBtn, numBtn);

  const textSection = buildSection('text');
  const numSection = buildSection('numeral');

  textBtn.onclick = () => { textBtn.classList.add('active'); numBtn.classList.remove('active'); textSection.classList.add('active'); numSection.classList.remove('active'); };
  numBtn.onclick = () => { numBtn.classList.add('active'); textBtn.classList.remove('active'); numSection.classList.add('active'); textSection.classList.remove('active'); };

  body.append(toggleRow, textSection, numSection);

  const modalPromise = showModal({
    title: 'Choose Fonts',
    body: body,
    footer: '<button class="modal-btn" onclick="closeModal()">Cancel</button><button class="modal-btn" onclick="closeModal(\'save\')">Save</button>'
  });

  const win = modalBackdrop.querySelector('.modal-window');
  if (win) { win.style.width = '440px'; win.style.maxWidth = '440px'; }

  const result = await modalPromise;
  if (result === 'save' || (result && result.action === 'Save')) {
    showNotification('Font settings saved');
  }
}
