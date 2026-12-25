(function (MT) {
  'use strict';

  MT.MORSE = {
    A: '.-',    B: '-...',  C: '-.-.',  D: '-..',   E: '.',
    F: '..-.',  G: '--.',   H: '....',  I: '..',    J: '.---',
    K: '-.-',   L: '.-..',  M: '--',    N: '-.',    O: '---',
    P: '.--.',  Q: '--.-',  R: '.-.',   S: '...',   T: '-',
    U: '..-',   V: '...-',  W: '.--',   X: '-..-',  Y: '-.--',
    Z: '--..',
    '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
    '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
    '.': '.-.-.-', ',': '--..--', '?': '..--..', '/': '-..-.', '=': '-...-'
  };

  MT.REVERSE = {};
  for (const [ch, code] of Object.entries(MT.MORSE)) {
    MT.REVERSE[code] = ch;
  }

  MT.KOCH_ORDER = 'KMURESNAPTLWI.JZ=FOY,VG5/Q92H38B?47C1D60X'.split('');

  MT.PROSIGNS = [
    { code: 'AR', morse: '.-.-.', meaning: 'конец сообщения' },
    { code: 'SK', morse: '...-.-', meaning: 'конец связи' },
    { code: 'BT', morse: '-...-', meaning: 'разделитель / пауза' },
    { code: 'KN', morse: '-.--.', meaning: 'приглашаю только названную станцию' },
    { code: 'BK', morse: '-...-.-', meaning: 'перерыв / брейк' }
  ];

  MT.ACHIEVEMENTS = [
    { id: 'first_steps', title: 'Первые шаги', desc: '10 верных ответов', icon: '🎯' },
    { id: 'all_letters', title: 'Все буквы', desc: 'Открыты все 26 букв A–Z', icon: '🔤' },
    { id: 'all_chars', title: 'Полный алфавит', desc: 'Открыт весь 41 символ', icon: '🏆' },
    { id: 'speed_20', title: '20 WPM', desc: 'Рекорд приёма или передачи ≥ 20 WPM', icon: '⚡' },
    { id: 'streak_7', title: 'Неделя подряд', desc: 'Серия занятий ≥ 7 дней', icon: '🔥' },
    { id: 'icr_20', title: 'Молниеносная реакция', desc: 'Серия ≥ 20 в режиме «На время»', icon: '⏱' },
    { id: 'first_qso', title: 'Первая радиосвязь', desc: 'Завершена QSO в симуляторе', icon: '📻' },
    { id: 'daily_lesson', title: 'Урок дня', desc: 'Завершён Урок дня', icon: '📅' }
  ];

  MT.QSO_NAMES = [
    'ALEX', 'MAX', 'IVAN', 'OLEG', 'DIMA',
    'SERG', 'ANNA', 'OLGA', 'JOHN', 'PAUL',
    'MIKE', 'MARK', 'TOM', 'BOB', 'SAM'
  ];

  MT.QSO_CITIES = [
    'MOSCOW', 'SPB', 'KAZAN', 'OMSK', 'UFA',
    'PERM', 'SOCHI', 'BERLIN', 'LONDON', 'PARIS',
    'ROME', 'TOKYO', 'OSLO', 'PRAGUE', 'VIENNA'
  ];

  MT.CONFUSABLE_GROUPS = [
    ['S', 'H', '5'],
    ['U', 'V', '4'],
    ['D', 'B', '6'],
    ['K', 'R'],
    ['G', 'W'],
    ['A', 'N'],
    ['D', 'U'],
    ['I', 'S'],
    ['M', 'O', '0'],
    ['F', 'L'],
    ['P', 'J', '1'],
    ['C', 'Y', 'Q'],
    ['X', 'Z'],
    ['2', '3', '8', '9']
  ];

  MT.MNEMONICS = {
    A: 'ай-ДАА',
    B: 'БАА-ки-те-кут',
    C: 'ЦАА-пли-ЦАА-пли',
    D: 'ДОО-ми-ки',
    E: 'есть',
    F: 'фи-ли-МООН-чик',
    G: 'ГАА-РАА-жи',
    H: 'хи-ми-чи-те',
    I: 'и-ди',
    J: 'йош-КАА-РАА-ЛАА',
    K: 'КААК-же-ТААК',
    L: 'лу-НАА-ти-ки',
    M: 'МАА-МАА',
    N: 'НАА-ша',
    O: 'ОО-КОО-ЛОО',
    P: 'пи-ЛАА-ПОО-ёт',
    Q: 'ЩАА-ВААМ-не-ЩАА',
    R: 'ре-ШАА-ет',
    S: 'са-мо-лёт',
    T: 'ТААК',
    U: 'у-нес-ЛОО',
    V: 'жи-ви-те-ТААК',
    W: 'ви-ДАА-ЛАА',
    X: 'ТОО-мяг-кий-ЗНААК',
    Y: 'ЫЫ-не-НАА-ДОО',
    Z: 'ЗАА-КАА-ти-ки'
  };

  MT.mnemonicFor = function (ch) {
    ch = String(ch || '').toUpperCase();
    const punct = {
      '.': 'точка (3 пары · —)',
      ',': 'запятая (— — · · — —)',
      '?': 'вопрос (· · — — · ·)',
      '/': 'дробь (— · · — ·)',
      '=': 'равно / раздел (— · · · —)'
    };
    if (punct[ch]) return punct[ch];
    if (MT.MNEMONICS[ch]) return MT.MNEMONICS[ch];
    if (/^[0-9]$/.test(ch)) {
      const n = Number(ch);
      if (n === 0) return '5 тире';
      if (n >= 1 && n <= 5) {
        const w = n === 1 ? 'точка' : n < 5 ? 'точки' : 'точек';
        return n === 5 ? '5 точек' : `${n} ${w}, затем тире`;
      }
      const d = n - 5;
      const w = 'тире';
      return `${d} ${w}, затем точки`;
    }
    const code = MT.MORSE[ch];
    if (!code) return '';
    return code.split('').map(s => (s === '.' ? 'ти' : 'ТАА')).join('-');
  };

  MT.syllablesFor = function (ch, customCode) {
    const key = String(ch || '').toUpperCase();
    if (!customCode && MT.MNEMONICS[key]) {
      return MT.MNEMONICS[key].split('-');
    }
    const code = customCode || MT.MORSE[key] || '';
    if (!code) return [];
    return code.split('').map(s => (s === '.' ? 'ти' : 'ТАА'));
  };

  MT.WORDS = [
    'THE', 'AND', 'YOU', 'THAT', 'WITH', 'HAVE', 'THIS', 'WILL', 'YOUR', 'FROM',
    'THEY', 'KNOW', 'WANT', 'BEEN', 'GOOD', 'MUCH', 'SOME', 'TIME', 'VERY', 'WHEN',
    'COME', 'HERE', 'JUST', 'LIKE', 'LONG', 'MAKE', 'MANY', 'MORE', 'ONLY', 'OVER',
    'SUCH', 'TAKE', 'THAN', 'THEM', 'WELL', 'WERE', 'WORK', 'BACK', 'CALL', 'DOWN',
    'EVEN', 'FIND', 'GIVE', 'HAND', 'HIGH', 'KEEP', 'LAST', 'LEFT', 'LIFE', 'LIVE',
    'LOOK', 'MADE', 'MOST', 'MOVE', 'MUST', 'NAME', 'NEED', 'NEXT', 'OPEN', 'PART',
    'PLAY', 'READ', 'SEND', 'SHOW', 'SIDE', 'STOP', 'TELL', 'TEST', 'TEXT', 'TURN',
    'WORD', 'RADIO', 'SIGNAL', 'MORSE', 'CODE', 'POWER', 'ANTENNA', 'WEATHER', 'HELLO', 'THANKS',
    'STATION', 'COPY', 'CLEAR', 'NOISE', 'BAND', 'TONE', 'KEY', 'DOT', 'DASH', 'WAVE'
  ];

  MT.QCODES = [
    { code: 'CQ', meaning: 'общий вызов' },
    { code: 'DE', meaning: 'от (перед своим позывным)' },
    { code: 'K', meaning: 'приём, перехожу на приём' },
    { code: 'R', meaning: 'принято' },
    { code: 'QTH', meaning: 'местоположение' },
    { code: 'QRZ', meaning: 'кто меня вызывает?' },
    { code: 'QRM', meaning: 'помехи от станций' },
    { code: 'QRN', meaning: 'атмосферные помехи' },
    { code: 'QSB', meaning: 'замирания сигнала' },
    { code: 'QSL', meaning: 'подтверждаю приём' },
    { code: 'QSO', meaning: 'радиосвязь' },
    { code: 'QRS', meaning: 'передавайте медленнее' },
    { code: 'QRQ', meaning: 'передавайте быстрее' },
    { code: 'QRT', meaning: 'прекращаю работу' },
    { code: 'QRV', meaning: 'готов к работе' },
    { code: 'QRP', meaning: 'малая мощность' },
    { code: 'QRO', meaning: 'большая мощность' },
    { code: 'RST', meaning: 'оценка сигнала' },
    { code: '73', meaning: 'наилучшие пожелания' },
    { code: '88', meaning: 'любовь и поцелуи' },
    { code: 'TNX', meaning: 'спасибо' },
    { code: 'FB', meaning: 'отлично' },
    { code: 'OM', meaning: 'оператор-мужчина' },
    { code: 'YL', meaning: 'оператор-женщина' },
    { code: 'ES', meaning: 'и' },
    { code: 'UR', meaning: 'ваш' },
    { code: 'HR', meaning: 'здесь' },
    { code: 'WX', meaning: 'погода' },
    { code: 'ANT', meaning: 'антенна' },
    { code: 'RIG', meaning: 'аппаратура' },
    { code: 'PSE', meaning: 'пожалуйста' },
    { code: 'AGN', meaning: 'повторите' },
    { code: 'BK', meaning: 'перерыв' },
    { code: 'CL', meaning: 'закрываю станцию' },
    { code: 'GM', meaning: 'доброе утро' },
    { code: 'GA', meaning: 'добрый день' },
    { code: 'GE', meaning: 'добрый вечер' },
    { code: 'OP', meaning: 'оператор' }
  ];

  const CALL_PREFIXES = [
    'R', 'UA', 'RA', 'RN', 'RV', 'UB', 'UR', 'EW', 'UN', 'DL',
    'G', 'F', 'I', 'EA', 'W', 'K', 'N', 'VE', 'JA', 'SP',
    'OK', 'HA', 'YO', 'LZ', '4X'
  ];
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  MT.makeCallsign = function () {
    const prefix = CALL_PREFIXES[Math.floor(Math.random() * CALL_PREFIXES.length)];
    const digit = Math.floor(Math.random() * 10);
    const suffixLen = 1 + Math.floor(Math.random() * 3);
    let suffix = '';
    for (let i = 0; i < suffixLen; i++) {
      suffix += LETTERS[Math.floor(Math.random() * LETTERS.length)];
    }
    return `${prefix}${digit}${suffix}`;
  };
})(window.MT = window.MT || {});
