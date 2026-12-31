/* eslint-disable no-unused-vars */
(function (global) {
  function esc(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function countOcc(text, str, ci) {
    if (!str || !str.trim()) return 0;
    try {
      return (text.match(new RegExp(esc(str.trim()), ci ? 'gi' : 'g')) || []).length;
    } catch {
      return 0;
    }
  }

  function getSurname(n) {
    return (n || '').trim().split(/\s+/)[0] || '';
  }

  /** Phần tên sau họ: "Hàn Trọng" → "Trọng", "Vương Nhất Bác" → "Nhất Bác" */
  function getGivenName(n) {
    const parts = (n || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length <= 1) return '';
    return parts.slice(1).join(' ');
  }

  const VI = 'a-zA-ZÀ-ỹĐđ';

  /** Chuẩn hoá Unicode (bàn phím Windows gõ dấu rời) và khoảng trắng thừa. */
  function normalizeName(name) {
    return String(name || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  }

  function phraseRegex(phrase, flags) {
    return new RegExp(`(^|[^${VI}])${esc(phrase)}(?=[^${VI}]|$)`, flags || 'g');
  }

  function countPhrase(text, phrase) {
    return phrase ? (text.match(phraseRegex(phrase)) || []).length : 0;
  }

  /**
   * Chuỗi đã đổi (hoặc cần giữ nguyên) được thay tạm bằng một ký tự riêng, trả lại ở
   * bước cuối — để bước sau không đổi chồng lên kết quả của bước trước
   * (Lăng → Vương rồi Vương → Tiêu).
   */
  function createVault(text) {
    const values = new Map();
    const tokens = new Map();
    let code = 0xe000;
    return {
      put(value) {
        if (!tokens.has(value)) {
          while (text.includes(String.fromCharCode(code))) code += 1;
          const token = String.fromCharCode(code);
          code += 1;
          tokens.set(value, token);
          values.set(token, value);
        }
        return tokens.get(value);
      },
      tokenOf: (value) => tokens.get(value) || '',
      restore(out) {
        return out.replace(/[\ue000-\uf8ff]/g, (c) => (values.has(c) ? values.get(c) : c));
      },
    };
  }

  /** Thay cụm từ đúng ranh giới chữ; `accept(text, pos)` cho phép bỏ qua từng chỗ. */
  function replacePhrase(text, phrase, newPhrase, vault, accept) {
    let count = 0;
    if (!phrase || !newPhrase) return { text, count };
    const out = text.replace(phraseRegex(phrase), (m, pre, offset) => {
      if (accept && !accept(text, offset + pre.length)) return m;
      count += 1;
      return pre + vault.put(newPhrase);
    });
    return { text: out, count };
  }

  const TOKEN = '\\ue000-\\uf8ff';
  // Đứng trước tên một chữ thì vẫn là đang gọi nhân vật, không phải tên riêng khác.
  const TITLE_WORDS = new Set([
    'Anh', 'Em', 'Chị', 'Cô', 'Chú', 'Bác', 'Dì', 'Ông', 'Bà', 'Cụ', 'Cậu', 'Ba', 'Mẹ', 'Bố',
    'Cha', 'Chàng', 'Ngài', 'Sếp', 'Thầy', 'Bạn', 'Ca', 'Tiểu', 'Lão', 'Đại', 'A',
  ]);

  function isCapitalized(word) {
    return /^\p{Lu}/u.test(word || '');
  }

  function isSentenceStart(text, pos) {
    let i = pos - 1;
    let quoted = false;
    while (i >= 0 && /[\s“”"‘’'«(\[*_【「『《]/.test(text[i])) {
      if (/[“"‘'«【「『《]/.test(text[i])) quoted = true;
      i -= 1;
    }
    return i < 0 || quoted || /[.!?…:;>—–-]/.test(text[i]);
  }

  function wordBefore(text, pos) {
    const m = /(\p{L}+) $/u.exec(text.slice(Math.max(0, pos - 24), pos));
    return m ? { word: m[1], pos: pos - m[0].length } : null;
  }

  function wordAfter(text, end) {
    const m = new RegExp(`^ (\\p{L}+|[${TOKEN}])`, 'u').exec(text.slice(end, end + 24));
    return m ? m[1] : '';
  }

  function isNameLike(word) {
    return isCapitalized(word) || new RegExp(`^[${TOKEN}]`).test(word);
  }

  /**
   * Khảo sát một chữ (tên hoặc họ một âm tiết) trên cả truyện, để phân biệt tên nhân vật với
   * từ thường viết hoa đầu câu ("Thần tuân chỉ") và tên riêng khác ("Tử Thần Điện").
   */
  function profileSyllable(text, syllable) {
    const lower = syllable.toLowerCase();
    const compounds = new Set();
    const midNext = new Set();
    const lowerNext = new Set();
    const followers = new Map();
    let mid = 0;
    let initial = 0;
    for (const m of text.matchAll(phraseRegex(syllable))) {
      const pos = m.index + m[1].length;
      const next = wordAfter(text, pos + syllable.length);
      if (isCapitalized(next)) followers.set(next, (followers.get(next) || 0) + 1);
      const before = wordBefore(text, pos);
      if (before && isCapitalized(before.word) && !TITLE_WORDS.has(before.word)
        && !isSentenceStart(text, before.pos)) {
        compounds.add(before.word);
      } else if (isNameLike(next)) {
        // "Thần Kỳ Ngọc": không nói lên điều gì về chữ này khi đứng riêng.
      } else if (isSentenceStart(text, pos)) {
        initial += 1;
      } else {
        mid += 1;
        midNext.add(next);
      }
    }
    let lowerCount = 0;
    for (const m of text.matchAll(phraseRegex(lower))) {
      lowerCount += 1;
      lowerNext.add(wordAfter(text, m.index + m[1].length + lower.length));
    }
    return {
      syllable,
      compounds,
      midNext,
      lowerNext,
      // Tên khác có cùng họ: "Lăng Uyên" × 7
      followers,
      initial,
      // Tên thật thì phải hay xuất hiện viết hoa giữa câu, không chỉ ở đầu câu.
      nameAtSentenceStart: lowerCount === 0 || (mid > 0 && mid >= initial * 0.2),
    };
  }

  function sentenceStartIsName(profile, next) {
    if (!profile.nameAtSentenceStart) return false;
    // "Vô dụng" đầu câu khi truyện cũng viết "vô dụng" → từ thường.
    return !(next && profile.lowerNext.has(next) && !profile.midNext.has(next));
  }

  function acceptGivenSyllable(profile) {
    return (text, pos) => {
      const next = wordAfter(text, pos + profile.syllable.length);
      // "Diễm Môn" là tên nhân vật + từ thường nếu truyện cũng viết "Diễm môn".
      if (isNameLike(next) && !profile.midNext.has(next.toLowerCase())) return false;
      const before = wordBefore(text, pos);
      if (before && profile.compounds.has(before.word)) return false;
      return !isSentenceStart(text, pos) || sentenceStartIsName(profile, next);
    };
  }

  function acceptSurname(profile) {
    return (text, pos) => {
      const next = wordAfter(text, pos + profile.syllable.length);
      if (isNameLike(next) || !isSentenceStart(text, pos)) return true;
      return sentenceStartIsName(profile, next);
    };
  }

  /** "Lăng Dạ Hàn" → "Lăng Dạ" (truyện đôi khi viết thiếu chữ cuối). */
  function getShortFullName(fullName) {
    const parts = fullName.split(' ');
    return parts.length === 3 ? parts.slice(0, 2).join(' ') : '';
  }

  /** Chỉ nhận khi sau cụm không còn chữ viết hoa ("Lăng Dạ Vũ" là người khác). */
  function endsNameAfter(phrase) {
    return (text, pos) => !isNameLike(wordAfter(text, pos + phrase.length));
  }

  function getRoles(options) {
    return [
      { ...options.cong, type: 'cong' },
      { ...options.thu, type: 'thu' },
    ]
      .map((r) => ({ type: r.type, old: normalizeName(r.old), new: normalizeName(r.new) }))
      .filter((r) => r.old && r.new);
  }

  /** Khảo sát tên trên toàn truyện; truyền kết quả vào `options.context` khi đổi từng chương. */
  function analyzeStory(fullText, options) {
    let text = String(fullText || '').normalize('NFC');
    const vault = createVault(text);
    const roles = getRoles(options);
    [...roles]
      .sort((a, b) => b.old.length - a.old.length)
      .forEach((r) => { text = replacePhrase(text, r.old, r.old, vault).text; });
    for (const r of roles) {
      const short = getShortFullName(r.old);
      if (short) text = replacePhrase(text, short, r.old, vault, endsNameAfter(short)).text;
    }
    const context = { given: {}, surname: {} };
    for (const r of roles) {
      const given = getGivenName(r.old);
      if (given && !given.includes(' ')) context.given[r.type] = profileSyllable(text, given);
      context.surname[r.type] = profileSyllable(text, getSurname(r.old));
    }
    return context;
  }

  function stripAccents(str) {
    return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  }

  function editDistance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) {
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      row = next;
    }
    return row[b.length];
  }

  /**
   * Kiểm tra tên gốc user nhập có thật trong truyện không.
   * → { name, count, ok, suggestion?: { name, count } }
   * Chỉ sai hoa/thường thì tự sửa; sai chữ/thứ tự/thiếu chữ thì gợi ý tên gần nhất.
   */
  function resolveName(fullText, input) {
    const text = String(fullText || '').normalize('NFC');
    const name = normalizeName(input);
    if (!name) return { name, count: 0, ok: false };

    const names = new Map();
    const re = new RegExp(`(?<![${VI}])\\p{Lu}\\p{L}*(?: \\p{Lu}\\p{L}*){1,3}`, 'gu');
    for (const m of text.matchAll(re)) {
      const parts = m[0].split(' ');
      // Từ đầu câu hay dính vào trước tên ("Khi Tiêu Thần") nên đếm mọi đoạn con.
      for (let i = 0; i < parts.length; i++) {
        for (let j = i + 2; j <= parts.length; j++) {
          const key = parts.slice(i, j).join(' ');
          names.set(key, (names.get(key) || 0) + 1);
        }
      }
    }
    const best = (test) => {
      let hit = null;
      for (const [n, count] of names) {
        if (!test(n)) continue;
        if (!hit || count > hit.count || (count === hit.count && n.length > hit.name.length)) {
          hit = { name: n, count };
        }
      }
      return hit;
    };

    const syllables = name.split(' ');
    const count = countPhrase(text, name);
    if (syllables.length === 1) {
      // Chỉ nhập họ ("Lăng") mà truyện dùng họ tên đầy đủ → phải nhập đủ.
      const longer = best((n) => n.startsWith(`${name} `));
      if (longer && longer.count > count * 0.5) {
        const full = best((n) => n.startsWith(`${longer.name} `));
        const suggestion = full && full.count > longer.count * 0.9 ? full : longer;
        return { name, count, ok: false, suggestion };
      }
      return { name, count, ok: count > 0 };
    }
    if (count > 0) {
      // Nhập thiếu chữ cuối ("Lăng Dạ" thay vì "Lăng Dạ Hàn").
      const longer = best((n) => n.startsWith(`${name} `));
      if (longer && longer.count > count * 0.9) return { name, count, ok: false, suggestion: longer };
      return { name, count, ok: true };
    }

    const sameLetters = best((n) => n.toLowerCase() === name.toLowerCase());
    if (sameLetters) return { name: sameLetters.name, count: sameLetters.count, ok: true };

    const plain = stripAccents(name);
    const sorted = plain.split(' ').sort().join(' ');
    const suggestion =
      best((n) => stripAccents(n) === plain) ||
      best((n) => stripAccents(n).split(' ').sort().join(' ') === sorted) ||
      best((n) => editDistance(stripAccents(n), plain) <= 2) ||
      best((n) => getSurname(n) === syllables[0] && n.split(' ').length === syllables.length);
    if (suggestion) return { name, count: 0, ok: false, suggestion };
    // Truyện có thể chỉ gọi tên, không bao giờ gọi cả họ.
    return { name, count: 0, ok: countPhrase(text, getGivenName(name)) > 0 };
  }

  function applyPairList(text, pairs, stats, totalByType) {
    for (const p of pairs) {
      const flag = p.ci ? 'gi' : 'g';
      try {
        const n = countOcc(text, p.old, !!p.ci);
        if (n > 0) {
          text = text.replace(new RegExp(esc(p.old), flag), p.new);
          stats.push({ old: p.old, new: p.new, n, type: p.type });
          totalByType[p.type] = (totalByType[p.type] || 0) + n;
        }
      } catch {
        /* skip invalid regex */
      }
    }
    return text;
  }

  const VI_LETTER_CLS = 'A-Za-zÀ-ỹĐđ';
  const DOT_SEP = '[.·．•‧*＊\\-]';

  /**
   * Từ hay bị viết tách dấu để né kiểm duyệt trên web.
   * VD: c. h. ế. t → chết, c. h. ử. i → chửi
   */
  const DOTTED_RESTORE_WORDS = [
    'chết', 'chửi', 'địt', 'đụ', 'đái', 'lồn', 'cặc', 'đéo', 'đĩ', 'điếm',
    'hiếp', 'chịch', 'liếm', 'bú', 'mút', 'dâm', 'đít', 'vú', 'cu', 'kẹc',
    'fuck', 'shit', 'sex', 'dick', 'pussy', 'damn',
  ];

  /**
   * Bỏ watermark / quảng cáo site (dammy, Team Bé Bi, Shopee).
   * Chỉ xóa đoạn rõ là promo — không đụng nội dung truyện.
   */
  function isPromoParagraph(text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return true;

    if (/truyện được đăng tải duy nhất tại\s*dammy/i.test(t)) return true;
    if (/^\[.*dammy\s*\.\s*me.*\]\.?$/i.test(t)) return true;

    if (/team\s*bé\s*bi/i.test(t)) return true;
    if (/chuyên xài\s*ai\s*để lấp hố/i.test(t)) return true;
    if (/nếu bồ cần lấp hố/i.test(t)) return true;
    if (/hãy nhớ đến tui nhóa/i.test(t)) return true;

    if (/mời quý độc giả\s*click/i.test(t)) return true;
    if (/mở ứng dụng\s*shopee/i.test(t)) return true;
    if (/đam mỹ và đội ngũ tác giả/i.test(t)) return true;
    if (/quay trở lại để tiếp tục đọc/i.test(t) && /shopee|ứng dụng/i.test(t)) return true;

    const withoutUrl = t
      .replace(/https?:\/\/\s*[^\s]*shopee[^\s]*/gi, '')
      .replace(/https?:\/\/\s*s\s*\.\s*shopee\s*\.\s*vn\/[^\s]*/gi, '')
      .replace(/[.\-–—•·\s]+/g, '')
      .trim();
    if (/shopee/i.test(t) && withoutUrl.length < 8) return true;

    return false;
  }

  function stripShopeeLinks(text) {
    return String(text || '')
      .replace(/https?:\/\/\s*s\s*\.\s*shopee\s*\.\s*vn\/[^\s\]\)>"']*/gi, '')
      .replace(/https?:\/\/\s*[^\s\]\)>"']*shopee[^\s\]\)>"']*/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function stripInlineDammyWatermark(text) {
    return String(text || '')
      .replace(/\[[^\]]*Truyện được đăng tải duy nhất tại[^\]]*\]\.?/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function cleanPromoParagraph(text) {
    let t = stripInlineDammyWatermark(String(text || ''));
    t = stripShopeeLinks(t);
    if (isPromoParagraph(t)) return '';
    return t.replace(/\s{2,}/g, ' ').trim();
  }

  function stripPromoNoise(htmlOrText) {
    const raw = String(htmlOrText || '');
    if (!raw.trim()) return raw;

    if (/<p[\s>]/i.test(raw)) {
      return raw
        .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, inner) => {
          const plain = String(inner)
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/gi, ' ')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/\s+/g, ' ')
            .trim();
          const cleaned = cleanPromoParagraph(plain);
          if (!cleaned) return '';
          return `<p>${cleaned
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')}</p>`;
        })
        .replace(/(?:\n\s*){2,}/g, '\n')
        .trim();
    }

    return raw
      .split(/\n+/)
      .map((line) => cleanPromoParagraph(line))
      .filter(Boolean)
      .join('\n');
  }

  const VI_ONSETS = new Set(
    'b c ch d đ g gh gi h k kh l m n ng ngh nh p ph qu r s t th tr v x'.split(' ')
  );
  // Mọi vần tiếng Việt, đã bỏ dấu thanh
  const VI_RIMES = new Set((
    'a ac ach ai am an ang anh ao ap at au ay ăc ăm ăn ăng ăp ăt âc âm ân âng âp ât âu ây ' +
    'e ec em en eng eo ep et ê êch êm ên ênh êp êt êu ' +
    'i ia ich iêc iêm iên iêng iêp iêt iêu im in inh ip it iu ' +
    'o oa oac oach oai oam oan oang oanh oao oap oat oay oăc oăm oăn oăng oăt oc oe oen oeo oet oi om on ong ooc oong op ot ' +
    'ô ôc ôi ôm ôn ông ôp ôt ơ ơi ơm ơn ơp ơt ' +
    'u ua uân uâng uât uây uc uê uêch uênh ui um un ung uôc uôi uôm uôn uông uôt uơ up ut uy uya uych uyên uyêt uynh uyt uyu ' +
    'ư ưa ưc ưi ưm ưng ưt ưu ươc ươi ươm ươn ương ươp ươt ươu y yêm yên yêng yêt yêu'
  ).split(' '));
  const TONE_MARKS = /[\u0300\u0301\u0303\u0309\u0323]/g;

  function isVietnameseSyllable(word) {
    const decomposed = word.toLowerCase().normalize('NFD');
    const tones = decomposed.match(TONE_MARKS) || [];
    if (tones.length > 1) return false;
    const base = decomposed.replace(TONE_MARKS, '').normalize('NFC');
    // Vần khép (c, ch, p, t) chỉ đi với dấu sắc hoặc nặng
    if (/(?:c|ch|p|t)$/.test(base) && !/[\u0301\u0323]/.test(tones[0] || '')) return false;
    for (let n = Math.min(3, base.length - 1); n >= 1; n--) {
      if (VI_ONSETS.has(base.slice(0, n)) && VI_RIMES.has(base.slice(n))) return true;
    }
    return false;
  }

  /**
   * Ghép chữ bị chèn dấu chấm ở giữa để né kiểm duyệt: "ch.ó" → "chó", "T.ử" → "Tử", "ng.ự.c" → "ngực".
   * Chỉ ghép khi các mảnh dính liền nhau, có mảnh toàn phụ âm (không thể tự là một từ) và
   * ghép lại thành âm tiết tiếng Việt — nên không đụng "trắng.Vết", "rồi.anh", "v.v", "K. Hiện", "a.m".
   */
  function joinSplitSyllables(text) {
    const L = VI_LETTER_CLS;
    const isFragment = (piece) =>
      /^(?:gi|qu)$/i.test(piece) || !/[aeiouy]/i.test(piece.normalize('NFD'));
    return String(text || '').replace(
      new RegExp(`(?<![${L}0-9])[${L}]+(?:\\.[${L}]+)+`, 'g'),
      (run) => {
        const pieces = run.split('.');
        const out = [];
        for (let i = 0; i < pieces.length; ) {
          let end = pieces.length;
          for (; end > i + 1; end--) {
            const group = pieces.slice(i, end);
            const restIsLower = group.slice(1).every((p) => p === p.toLowerCase());
            if (restIsLower && group.some(isFragment) && isVietnameseSyllable(group.join(''))) break;
          }
          out.push(pieces.slice(i, end).join(''));
          i = end;
        }
        return out.join('.');
      }
    );
  }

  function restoreObfuscatedWords(text) {
    if (!text) return text;
    let s = joinSplitSyllables(text);

    // Nối mảnh bị xuống dòng: "c.\nh.\nế." → "c. h. ế."
    s = s.replace(
      new RegExp(`([${VI_LETTER_CLS}])\\s*${DOT_SEP}\\s*\\n+\\s*`, 'gi'),
      '$1. '
    );

    // Thay đúng các từ quen thuộc (dài trước)
    const words = DOTTED_RESTORE_WORDS.slice().sort((a, b) => b.length - a.length);
    for (const word of words) {
      const chars = Array.from(word);
      if (chars.length < 2) continue;
      const pat = chars.map((c) => esc(c)).join(`\\s*${DOT_SEP}\\s*`);
      s = s.replace(new RegExp(pat, 'gi'), word);
    }

    // Mọi chuỗi chữ đơn tách bởi . * - · (≥2 lần) → ghép thành từ bình thường
    s = s.replace(
      new RegExp(
        `(^|[^${VI_LETTER_CLS}])((?:[${VI_LETTER_CLS}]\\s*${DOT_SEP}\\s*){2,}[${VI_LETTER_CLS}])(?![${VI_LETTER_CLS}])`,
        'gi'
      ),
      (full, pre, seq) => {
        // "v.v. Ở nhà" là "vân vân" hết câu, không phải chữ bị chèn dấu chấm
        if (/^v\s*\.\s*v\s*\./i.test(seq)) return full;
        const letters = seq.match(new RegExp(`[${VI_LETTER_CLS}]`, 'gi')) || [];
        if (letters.length < 2) return full;
        return pre + letters.join('');
      }
    );

    return s;
  }

  const FILE_OR_DOMAIN_SUFFIX = new RegExp(
    `^(?:jpe?g|png|gif|webp|mp[34]|pptx?|docx?|xlsx?|pdf|txt|zip|rar|exe|com|net|org|vn)(?![${VI_LETTER_CLS}0-9])`
  );

  /**
   * Khoảng trắng quanh ngoặc kép thẳng: thêm sau ngoặc ĐÓNG bị dính chữ ('"Ừ."Hắn' → '"Ừ." Hắn'),
   * bỏ sau ngoặc MỞ ('" Ừ"' → '"Ừ"').
   * Ngoặc mở và đóng viết giống nhau nên phân biệt theo thứ tự trong đoạn; ngoặc đứng
   * sau khoảng trắng và ngay trước chữ luôn là ngoặc mở, kể cả khi đoạn thiếu ngoặc.
   */
  function fixStraightQuoteSpacing(text) {
    const isLetter = new RegExp(`[${VI_LETTER_CLS}]`);
    const quoteWithGap = new RegExp(`"( (?=[${VI_LETTER_CLS}]))?`, 'g');
    let isOpen = false;
    return text.replace(quoteWithGap, (match, gap, offset) => {
      const startsPhrase = /^[\s(\[:]?$/.test(text[offset - 1] || '');
      const touchesLetter = !gap && isLetter.test(text[offset + 1] || '');
      const opens = !isOpen || (touchesLetter && startsPhrase);
      isOpen = opens;
      if (opens) return startsPhrase ? '"' : match;
      return touchesLetter ? '" ' : match;
    });
  }

  /**
   * Thêm khoảng trắng còn thiếu sau dấu hết câu ("rồi.Hắn" → "rồi. Hắn") và sau ngoặc đóng.
   * Giữ nguyên "v.v", đuôi tệp/tên miền ("thở dài.jpg") và dấu lửng mở đầu câu nói ("“…Ừ").
   */
  function addSentenceSpacing(text) {
    const spaced = String(text || '').replace(
      new RegExp(`[.!?…]+(?=[${VI_LETTER_CLS}])`, 'g'),
      (marks, offset, src) => {
        const before = src.slice(0, offset);
        const after = src.slice(offset + marks.length);
        const opensSpeech = /(?:^|[\s“‘"'(\[«])$/.test(before);
        if (opensSpeech && /^(?:…|\.{2,})/.test(marks)) return marks;
        if (marks === '.') {
          const isEtc =
            new RegExp(`(?:^|[^${VI_LETTER_CLS}])v$`, 'i').test(before) &&
            new RegExp(`^v(?![${VI_LETTER_CLS}])`, 'i').test(after);
          if (isEtc || FILE_OR_DOMAIN_SUFFIX.test(after)) return marks;
        }
        return `${marks} `;
      }
    );
    return fixStraightQuoteSpacing(spaced);
  }

  const DEFAULT_CENSORED = [
    ['c. h. ế. t', 'chết'], ['c.h.ế.t', 'chết'], ['c. h. ế.t', 'chết'],
    ['c. h. ử. i', 'chửi'], ['c.h.ử.i', 'chửi'], ['c. h. ử.i', 'chửi'],
    ['đ. ị. t', 'địt'], ['đ.ị.t', 'địt'],
    ['k** r*n', 'kêu rên'], ['l**m', 'liếm'], ['đ*t', 'địt'], ['k*ch th*ch', 'kích thích'],
    ['c** nh*', 'cậu nhỏ'], ['c** tr*n', 'cởi trần'], ['q**n l*t', 'quần lót'],
    ['r*n r*', 'rên rỉ'], ['b*n r*', 'bắn ra'], ['b* q**', 'ba que'],
    ['b**n th**', 'biến thái'], ['b*p ch*t', 'bóp chết'], ['b*n n**c', 'bán nước'],
    ['n*n b*p', 'nắn bóp'], ['c** q**n', 'cởi quần'], ['ch** n**c', 'chảy nước'],
    ['s* s**ng', 'sờ soạng'], ['g**t ch*t', 'giết chết'], ['đ*i', 'đái'],
    ['th* d*c', 'thở dốc'], ['th*n d***', 'thân dưới'], ['l*n đ*nh', 'lên đỉnh'],
    ['l*m t*nh', 'làm tình'], ['th* t*c', 'thô tục'], ['v**t v*', 'vuốt ve'],
    ['d*c v*ng', 'dục vọng'], ['n*ng m*ng', 'nâng mông'], ['g*** h** ch*n', 'giữa hai chân'],
    ['x** n*n', 'xoa nắn'], ['c*m v**', 'cắm vào'], ['tr*n tr**', 'trần trụi'],
    ['h**p', 'hiếp'], ['c*n m** d***', 'cắn môi dưới'], ['c** s*ch', 'cởi sạch'],
    ['th**c l*c', 'thuốc lắc'], ['ph*ng đ*ng', 'phóng đãng'], ['g*m c*n', 'gặm cắn'],
    ['th*n th*', 'thân thể'], ['ch*ch', 'chịch'], ['l* m*ng', 'lỗ mãng'],
    ['m*t', 'mút'], ['r3n rỉ', 'rên rỉ'], ['sh*t', 'shit'], ['h* th*n', 'hạ thân'],
    ['t*nh d*c', 'tình dục'], ['ph*t t*nh', 'phát tình'], ['c*n mút', 'cắn mút'],
    ['c*m', 'cắm'], ['đ*ng q**n', 'đũng quần'], ['s*x*', 'sexy'],
    ['d*m d*c', 'dâm dục'], ['m* t**', 'ma túy'], ['h*m m**n', 'ham muốn'],
    ['d**', 'dái'], ['c** **', 'cao su'], ['đ**m', 'điếm'],
  ];

  const SURNAME_TEMPLATES = [
    'họ {S}', '{S} gia', '{S} thị', 'gia đình {S}', 'nhà {S}',
    'Tiểu {S}', 'tiểu {S}', 'Lão {S}', 'lão {S}', '{S} lão',
    'Chú {S}', 'chú {S}', 'Bác {S}', 'bác {S}',
    'Ông {S}', 'ông {S}', 'Bà {S}', 'bà {S}',
    'Cụ {S}', 'cụ {S}', 'Cậu {S}', 'cậu {S}',
    'Ba {S}', 'ba {S}', 'Mẹ {S}', 'mẹ {S}', 'Bố {S}', 'bố {S}', 'Cha {S}', 'cha {S}',
    'Dì {S}', 'dì {S}', 'Anh {S}', 'anh {S}', 'Chàng {S}', 'chàng {S}',
    'Ngài {S}', 'ngài {S}', 'Sếp {S}', 'sếp {S}', 'Thầy {S}', 'thầy {S}',
    'Ông chủ {S}', 'ông chủ {S}', 'Bà nội {S}', 'bà nội {S}',
    'Ông nội {S}', 'ông nội {S}', 'Ông bà {S}', 'ông bà {S}',
    'Cụ cố {S}', 'cụ cố {S}', 'Cậu em {S}', 'cậu em {S}',
    'Cậu chủ {S}', 'cậu chủ {S}', 'Cậu chủ nhỏ {S}', 'cậu chủ nhỏ {S}',
    'Anh trai {S}', 'anh trai {S}', 'Em trai {S}', 'em trai {S}',
    'Sư phụ {S}', 'sư phụ {S}', 'Thầy giáo {S}', 'thầy giáo {S}',
    'Bạn học {S}', 'bạn học {S}', 'Bạn {S}', 'bạn {S}',
    'học trưởng {S}', 'Học trưởng {S}',
    'bác sĩ {S}', 'Bác sĩ {S}', 'tiến sĩ {S}', 'Tiến sĩ {S}',
    'giám đốc {S}', 'Giám đốc {S}', 'chủ tịch {S}', 'Chủ tịch {S}',
    'cảnh sát {S}', 'Cảnh sát {S}', 'thượng tướng {S}', 'Thượng tướng {S}',
    'đại ca {S}', 'Đại ca {S}', 'đội trưởng {S}', 'Đội trưởng {S}',
    'đội phó {S}', 'Đội phó {S}', 'phó đội {S}', 'Phó đội {S}',
    'nhiếp ảnh gia {S}', 'Nhiếp ảnh gia {S}',
    'đại thiếu gia {S}', 'Đại thiếu gia {S}',
    'ảnh đế {S}', 'Ảnh đế {S}', 'đại sư {S}', 'Đại sư {S}',
    '{S} tổng', '{S} tiên sinh', '{S} thiếu',
    '{S} lão thái thái', '{S} lão thái gia', '{S} vương gia',
    '{S} thí chủ', '{S} đại nhân', '{S} Đại Nhân',
    '{S} đại sư', '{S} Đại sư', '{S} Đại Sư',
    '{S} thúc thúc', '{S} mỗ', '{S} biểu ca',
    '{S} tiểu thế tử', '{S} thế tử', '{S} cục cưng',
    '{S} lão sư', '{S} sư huynh', '{S} sư đệ', '{S} đạo hữu',
    '{S} huynh', '{S} đệ', '{S} sư phụ',
    '{S} ảnh đế', '{S} đại ảnh đế', '{S} phu nhân',
    '{S} ca', '{S} ca ca', '{S} lão gia', '{S} lão tiên sinh',
    '{S} thừa tướng', '{S} Thừa tướng',
    '{S} phủ', '{S} trạch', '{S} lang', '{S} nhi',
    '{S} tiểu thịt tươi', '{S} điện hạ', '{S} hoàng tử',
    '{S} khanh', '{S} tướng quân', '{S} hầu gia', '{S} đại soái',
    '{S} đại thiếu gia', '{S} mẫu', '{S} tiểu tri kỉ', '{S} phụ',
    '{S} nhị thiếu', '{S} nhị thiếu gia', '{S} lão nhị',
    '{S} thiên tài', '{S} đại thiên tài', '{S} phó phòng',
    '{S} thần', '{S} đổng', '{S} tam thiếu', '{S} đại thiếu',
    '{S} tiểu công tử', '{S} đạo', '{S} học thần',
    '{S} đội', '{S} cảnh sát', '{S} phó', '{S} đại ca',
    '{S} thiếu gia', '{S} tướng', '{S} phó trưởng',
  ];

  function generateSurnamePairs(oldS, newS) {
    if (!oldS || !newS || oldS === newS) return [];
    const pairs = [];
    const seen = {};
    for (const tpl of SURNAME_TEMPLATES) {
      const o = tpl.replace(/\{S\}/g, oldS);
      const n = tpl.replace(/\{S\}/g, newS);
      if (!seen[o]) {
        seen[o] = 1;
        pairs.push({ old: o, new: n, type: 'st', ci: false });
      }
    }
    pairs.sort((a, b) => b.old.length - a.old.length);
    return pairs;
  }

  function createDefaultCenList() {
    return DEFAULT_CENSORED.map((p, i) => ({
      id: i,
      find: p[0],
      replace: p[1],
      on: true,
    }));
  }

  function buildCensorPairs(options) {
    if (!options.useCen) return [];
    return (options.cenList || [])
      .filter((c) => c.on && c.find.trim() && c.replace.trim())
      .map((c) => ({ old: c.find.trim(), new: c.replace.trim(), type: 'cen', ci: false }))
      .sort((a, b) => b.old.length - a.old.length);
  }

  /** Các cách gọi theo tên (không kèm họ), dài trước ngắn sau. */
  function buildGivenPairs(role, profile) {
    const oldGiven = getGivenName(role.old);
    const newGiven = getGivenName(role.new);
    if (!oldGiven || !newGiven) return [];
    const single = !oldGiven.includes(' ');
    const accept = single && profile ? acceptGivenSyllable(profile) : undefined;
    const pairs = [{ old: `${oldGiven} ${oldGiven}`, new: `${newGiven} ${newGiven}` }];
    for (const pre of ['Tiểu', 'Lão', 'Đại', 'A']) {
      pairs.push({ old: `${pre} ${oldGiven}`, new: `${pre} ${newGiven}` });
    }
    if (!single) {
      // Tên hai chữ hay được gọi tắt bằng chữ cuối: Dạ Hàn → Tiểu Hàn.
      const last = (n) => n.split(' ').pop();
      for (const pre of ['Tiểu', 'A']) {
        pairs.push({ old: `${pre} ${last(oldGiven)}`, new: `${pre} ${last(newGiven)}` });
      }
      // Gọi thân mật: Bỉnh Văn → "Văn Văn" (trừ khi là tên người khác: "Lý Văn Văn")
      pairs.push({
        old: `${last(oldGiven)} ${last(oldGiven)}`,
        new: `${last(newGiven)} ${last(newGiven)}`,
        accept: (text, pos) => {
          const before = wordBefore(text, pos);
          return !before || !isNameLike(before.word) || TITLE_WORDS.has(before.word)
            || isSentenceStart(text, before.pos);
        },
      });
    }
    pairs.push({ old: oldGiven, new: newGiven, accept });
    return pairs;
  }

  /**
   * Thứ tự: cụm giữ nguyên → họ tên đầy đủ → tên + danh xưng → họ còn lại.
   * `options.context` (từ analyzeStory) nên tính trên cả truyện; thiếu thì khảo sát chính đoạn này.
   * `options.keep`: danh sách cụm không được đổi. `options.vault`: dùng chung ký hiệu cho cả truyện.
   */
  function applyReplacementsToText(input, options) {
    const stats = [];
    const totalByType = { cen: 0, st: 0, cong: 0, thu: 0, ss: 0, restore: 0 };
    const skipped = [];
    let text = stripPromoNoise(String(input || '').normalize('NFC'));

    const beforeRestore = text;
    text = restoreObfuscatedWords(text);
    if (text !== beforeRestore) {
      totalByType.restore = 1;
    }
    text = applyPairList(text, buildCensorPairs(options), stats, totalByType);

    const roles = getRoles(options);
    const context = options.context || analyzeStory(text, options);
    const vault = options.vault || createVault(text);

    function run(oldS, newS, type, accept) {
      if (!oldS || !newS || oldS === newS) return;
      const r = replacePhrase(text, oldS, newS, vault, accept);
      text = r.text;
      if (r.count > 0) {
        stats.push({ old: oldS, new: newS, n: r.count, type });
        totalByType[type] += r.count;
      }
    }

    // 1) Cụm user yêu cầu giữ nguyên
    (options.keep || [])
      .map(normalizeName)
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)
      .forEach((k) => { text = replacePhrase(text, k, k, vault).text; });

    // 2) Họ tên đầy đủ (cả dạng VIẾT HOA)
    for (const r of [...roles].sort((a, b) => b.old.length - a.old.length)) {
      if (r.old === r.new) {
        text = replacePhrase(text, r.old, r.old, vault).text;
        continue;
      }
      run(r.old, r.new, r.type);
      run(r.old.toUpperCase(), r.new.toUpperCase(), r.type);
    }

    // Họ tên ba chữ bị viết thiếu chữ cuối: "Lăng Dạ bước ra" → cả tên mới
    for (const r of roles) {
      const short = getShortFullName(r.old);
      if (short) run(short, r.new, r.type, endsNameAfter(short));
    }

    // 3) Tên không kèm họ
    roles
      .flatMap((r) => buildGivenPairs(r, context.given[r.type]).map((p) => ({ ...p, type: r.type })))
      .sort((a, b) => b.old.length - a.old.length)
      .forEach((p) => {
        run(p.old, p.new, p.type, p.accept);
        if (p.accept && !p.old.includes(' ')) {
          const left = countPhrase(text, p.old);
          if (left > 0) skipped.push({ s: p.old, n: left, type: p.type });
        }
      });

    // 4) Họ: danh xưng trước, họ đơn còn sót sau
    const surnames = roles
      .map((r) => ({ type: r.type, oldS: getSurname(r.old), newS: getSurname(r.new) }))
      .filter((r) => r.oldS && r.newS && r.oldS !== r.newS);
    surnames
      .flatMap((r) => generateSurnamePairs(r.oldS, r.newS))
      .sort((a, b) => b.old.length - a.old.length)
      .forEach((p) => run(p.old, p.new, p.type));
    const remaining = [];
    for (const r of surnames) {
      run(r.oldS, r.newS, 'ss', acceptSurname(context.surname[r.type]));
      const cnt = countPhrase(text, r.oldS);
      if (cnt > 0) remaining.push({ s: r.oldS, cnt, label: r.type === 'cong' ? 'Công' : 'Thụ' });
    }

    return { text: vault.restore(text), marked: text, stats, totalByType, remaining, skipped };
  }

  /* ---------- Kiểm duyệt: tìm tên gốc còn sót sau khi đổi ---------- */

  const foldCache = new Map();
  /** Bỏ dấu, bỏ hoa thường; cả truyện chỉ có vài nghìn từ khác nhau nên nhớ lại kết quả. */
  function foldWord(word) {
    if (!foldCache.has(word)) foldCache.set(word, stripAccents(word));
    return foldCache.get(word);
  }

  const lower = (word) => word.toLowerCase();
  // "Uyên Nhi", "Hàn Ca": chữ viết hoa phía sau là tiếng gọi, không phải tên người khác.
  const CALL_WORDS = new Set(['Nhi', 'Ca', 'Huynh', 'Đệ', 'Tỷ', 'Tỉ', 'Muội', 'Lang', 'Khanh', 'Tổng', 'Thiếu']);

  const isUpper = (text) => text.length > 1 && text === text.toUpperCase() && text !== text.toLowerCase();
  const sameCase = (phrase, name) => (isUpper(phrase) ? name.toUpperCase() : name);

  function getReviewRoles(options) {
    return getRoles(options)
      .filter((role) => role.old !== role.new)
      .map((role) => {
        const syllables = role.old.split(' ');
        const newGiven = getGivenName(role.new) || role.new;
        return {
          type: role.type,
          syllables,
          folds: syllables.map(foldWord),
          newName: role.new,
          newGiven,
          newSurname: getSurname(role.new),
          // Gọi tắt bằng một chữ: "Hàn ca" → "Bác ca"
          newCall: newGiven.split(' ').pop(),
        };
      });
  }

  /**
   * Đổi tên cả truyện. Chỗ đã đổi được giữ dưới dạng ký hiệu trong `marked` để bước kiểm duyệt
   * phân biệt được tên mới với tên gốc còn sót, kể cả khi hai bên trùng họ.
   */
  function renameStory(chapters, options) {
    const fullText = chapters.map((ch) => `${ch.title}\n${ch.content}`).join('\n').normalize('NFC');
    const context = analyzeStory(fullText, options);
    const vault = createVault(fullText);
    const results = [];
    const marked = chapters.map((ch) => {
      const part = {};
      for (const field of ['title', 'content']) {
        const result = applyReplacementsToText(ch[field], { ...options, context, vault });
        part[field] = result.marked;
        results.push(result);
      }
      return part;
    });
    return { marked, vault, context, results, roles: getReviewRoles(options), profiles: null };
  }

  /** Trả các chương về chữ bình thường để đăng hoặc xuất file. */
  function readStory(renamed, marked) {
    return marked.map((part) => ({
      title: renamed.vault.restore(part.title),
      content: renamed.vault.restore(part.content),
    }));
  }

  function getProfile(renamed, syllable) {
    if (!renamed.profiles) {
      renamed.profiles = new Map();
      renamed.markedText = renamed.marked.map((part) => `${part.title}\n${part.content}`).join('\n');
    }
    if (!renamed.profiles.has(syllable)) {
      const text = renamed.markedText;
      let alone = 0;
      let inOthers = 0;
      for (const m of text.matchAll(phraseRegex(syllable))) {
        const pos = m.index + m[1].length;
        const next = wordAfter(text, pos + syllable.length);
        const before = wordBefore(text, pos);
        const isOther = (isCapitalized(next) && next !== syllable && !CALL_WORDS.has(next))
          || (before && isCapitalized(before.word) && before.word !== syllable && !TITLE_WORDS.has(before.word)
            && !isSentenceStart(text, before.pos));
        if (isOther) inOthers += 1;
        else if (!isSentenceStart(text, pos)) alone += 1;
      }
      renamed.profiles.set(syllable, { ...profileSyllable(text, syllable), sharedWithOthers: inOthers > alone * 0.25 });
    }
    return renamed.profiles.get(syllable);
  }

  const NAME_GAP = /^[ \u00a0_.·•-]$/;

  /** Hai chữ trở lên của tên gốc: viết hoa/thường khác, thiếu dấu, có gạch nối hoặc sai dấu. */
  function matchSpelling(text, words, i, role) {
    const total = role.syllables.length;
    for (let length = Math.min(total, words.length - i); length >= 2; length--) {
      for (let from = 0; from + length <= total; from++) {
        let same = true;
        for (let k = 0; same && k < length; k++) {
          same = foldWord(words[i + k].word) === role.folds[from + k]
            && (k === 0 || NAME_GAP.test(text.slice(words[i + k - 1].end, words[i + k].start)));
        }
        if (!same) continue;
        // "Lăng Dạ Vũ" là người khác, không phải "Lăng Dạ Hàn" viết thiếu.
        const next = wordAfter(text, words[i + length - 1].end);
        if (from + length < total && isCapitalized(next) && !CALL_WORDS.has(next)) continue;
        const run = words.slice(i, i + length).map((w) => w.word);
        const caps = run.every(isCapitalized);
        const whole = length === total && total >= 3;
        const accents = run.every((w, k) => lower(w) === lower(role.syllables[from + k]));
        const bare = run.every((w) => foldWord(w) === w.toLowerCase());
        let level = '';
        let reason = 'spelling';
        if (accents || bare) level = caps || whole ? 'sure' : accents ? 'maybe' : '';
        else if (caps || whole) [level, reason] = ['maybe', 'typo'];
        if (!level) continue;
        if (level === 'maybe' && reason === 'spelling') reason = 'common';
        return { last: i + length - 1, to: from === 0 ? role.newName : role.newGiven, level, reason };
      }
    }
    return null;
  }

  /** Viết dính liền: "DạHàn". */
  function matchJoined(word, role) {
    const total = role.syllables.length;
    if (!isCapitalized(word) || word.length < 4) return null;
    for (let length = total; length >= 2; length--) {
      for (let from = 0; from + length <= total; from++) {
        if (foldWord(word) !== role.folds.slice(from, from + length).join('')) continue;
        const accents = lower(word) === lower(role.syllables.slice(from, from + length).join(''));
        if (!accents && !/\p{Ll}\p{Lu}/u.test(word)) continue;
        return { to: from === 0 ? role.newName : role.newGiven, level: 'sure', reason: 'spelling' };
      }
    }
    return null;
  }

  /** Lệch đúng một chữ cái so với tên gốc: có thể gõ sai, cũng có thể là người khác. */
  function matchTypo(text, words, i, role) {
    const total = role.syllables.length;
    for (const from of [0, 1]) {
      const length = total - from;
      if (length < 2 || i + length > words.length) continue;
      if (total === 2 && role.folds[1].length < 4) continue;
      let ok = true;
      let exact = false;
      for (let k = 0; ok && k < length; k++) {
        const w = words[i + k];
        ok = isCapitalized(w.word) && (k === 0 || text.slice(words[i + k - 1].end, w.start) === ' ');
        exact = exact || w.word === role.syllables[from + k];
      }
      if (!ok || !exact) continue;
      const run = words.slice(i, i + length).map((w) => foldWord(w.word)).join(' ');
      if (editDistance(run, role.folds.slice(from).join(' ')) !== 1) continue;
      // "Lămg" không phải chữ tiếng Việt: chắc chắn gõ sai, không phải tên người khác.
      const broken = words.slice(i, i + length).some((w) => !isVietnameseSyllable(w.word));
      return { last: i + length - 1, to: from === 0 ? role.newName : role.newGiven, level: broken ? 'sure' : 'maybe', reason: broken ? 'broken' : 'typo' };
    }
    return null;
  }

  /** Một chữ đứng riêng: gọi tắt ("Hàn ca"), họ còn sót, hoặc chữ đã cố ý giữ ("Tử Thần Điện"). */
  function matchSyllable(text, words, i, role, renamed, minStart) {
    const { word, start } = words[i];
    if (!isCapitalized(word)) return null;
    const total = role.syllables.length;
    const at = role.syllables.findIndex((s, k) =>
      lower(s) === lower(word) && !(k === 0 && total > 1 && s === role.newSurname));
    if (at < 0) return null;

    const spaced = (k) => words[k + 1] && text.slice(words[k].end, words[k + 1].start) === ' ';
    const before = i > 0 && spaced(i - 1) ? words[i - 1] : null;
    const inside = before && isCapitalized(before.word) && !TITLE_WORDS.has(before.word)
      && !isSentenceStart(text, before.start);
    let last = i;
    while (last < i + 2 && spaced(last) && isCapitalized(words[last + 1].word)) last += 1;
    if (at > 0 && last > i && CALL_WORDS.has(words[i + 1].word)) last = i;

    if (at > 0 && total > 2) {
      if (last === i + 1 && words[last].word === word) {
        return { last, to: `${role.newCall} ${role.newCall}`, level: 'sure', reason: 'short' };
      }
      // "Hàn Phong", "Thanh Hàn" là người khác, không phải tên gốc còn sót.
      if (inside || last > i) return null;
      const profile = getProfile(renamed, role.syllables[at]);
      const next = wordAfter(text, words[i].end);
      if (isSentenceStart(text, start) && !sentenceStartIsName(profile, next)) return null;
      return { last, to: role.newCall, level: profile.sharedWithOthers ? 'maybe' : 'sure', reason: 'short' };
    }

    const to = total === 1 ? role.newName : at === 0 ? role.newSurname : role.newGiven;
    const first = inside && before.start >= minStart ? before.start : start;
    return {
      last,
      first,
      to: text.slice(first, start) + sameCase(word, to) + text.slice(words[i].end, words[last].end),
      level: 'maybe',
      reason: first < start || last > i ? 'inside' : 'common',
      cased: true,
    };
  }

  /** Gọi `visit` cho từng chỗ còn sót, theo thứ tự trong đoạn chữ đã đổi. */
  function scanLeftovers(text, renamed, visit) {
    const { roles, vault } = renamed;
    if (!roles.length) return;
    const words = [];
    for (const m of text.matchAll(/<\/?[a-z][^>]{0,300}>|\p{L}[\p{L}\p{M}]*/giu)) {
      if (m[0][0] !== '<') words.push({ word: m[0], start: m.index, end: m.index + m[0].length });
    }
    const known = new Set(roles.flatMap((role) => role.folds));
    let minStart = 0;
    for (let i = 0; i < words.length; i++) {
      const { word, start } = words[i];
      const starts = known.has(foldWord(word));
      let hit = null;
      for (const role of roles) {
        const found = (starts && matchSpelling(text, words, i, role)) || matchJoined(word, role);
        if (found && (!hit || (found.last ?? i) > (hit.last ?? i))) hit = found;
      }
      // "Hàn Trọng" viết thành "Hàn trọng" hay "Hàn Trong": họ đã đổi, phần tên còn lại.
      const renamedSurname = starts && text[start - 1] === ' ' ? vault.restore(text[start - 2] || '') : '';
      for (const role of roles) {
        if (renamedSurname !== role.newSurname) continue;
        if (hit && hit.reason === 'common') hit = { ...hit, level: 'sure', reason: 'spelling' };
        if (hit || role.syllables.length !== 2 || foldWord(word) !== role.folds[1] || word === role.syllables[1]) continue;
        const accents = lower(word) === lower(role.syllables[1]);
        if (accents || isCapitalized(word)) hit = { to: role.newGiven, level: 'maybe', reason: accents ? 'spelling' : 'typo' };
      }
      if (!hit && isCapitalized(word)) {
        for (const role of roles) {
          hit = hit || matchTypo(text, words, i, role);
        }
        for (const role of roles) {
          if (!hit && starts) hit = matchSyllable(text, words, i, role, renamed, minStart);
        }
      }
      if (!hit) continue;
      const last = hit.last ?? i;
      const from = hit.first ?? start;
      const end = words[last].end;
      const phrase = text.slice(from, end);
      visit({ start: from, end, phrase, to: hit.cased ? hit.to : sameCase(phrase, hit.to), level: hit.level, reason: hit.reason });
      minStart = end;
      i = last;
    }
  }

  /** Cụm tự nhập có thể gồm cả chữ đã đổi: "Vương Uyên" khớp với ký hiệu của "Vương" + "Uyên". */
  function typedPhraseRegex(phrase, vault) {
    const words = phrase.split(' ');
    const forms = [];
    const build = (at, done) => {
      if (at === words.length) return forms.push(done.join(' '));
      for (let end = words.length; end > at; end--) {
        const token = vault.tokenOf(words.slice(at, end).join(' '));
        if (token) build(end, [...done, token]);
      }
      return build(at + 1, [...done, esc(words[at])]);
    };
    build(0, []);
    return new RegExp(`(^|[^${VI}])(?:${forms.join('|')})(?=[^${VI}]|$)`, 'g');
  }

  function fixTyped(text, fix, regex, vault) {
    return text.replace(regex, (m, pre) => {
      fix.count += 1;
      return pre + vault.put(fix.to);
    });
  }

  function fixListed(input, listed, renamed) {
    let text = input;
    // Đổi một chỗ có thể làm lộ ra chỗ bên cạnh nên soát lại vài lượt.
    for (let changed = true, pass = 0; changed && pass < 4; pass++) {
      changed = false;
      let out = '';
      let from = 0;
      scanLeftovers(text, renamed, (spot) => {
        const fix = listed.get(spot.phrase);
        if (!fix) return;
        fix.count += 1;
        changed = true;
        out += text.slice(from, spot.start) + renamed.vault.put(fix.to);
        from = spot.end;
      });
      if (changed) text = out + text.slice(from);
    }
    return text;
  }

  /**
   * Đổi tiếp những cụm chủ trang đã chọn, theo đúng thứ tự: [{ phrase, to, typed? }].
   * `typed`: cụm tự nhập, đổi mọi chỗ; còn lại chỉ đổi đúng những chỗ mà bước kiểm duyệt đã liệt kê.
   */
  function fixStory(renamed, fixes, start = renamed.marked) {
    const applied = fixes.map((fix) => ({ ...fix, phrase: normalizeName(fix.phrase), to: normalizeName(fix.to), count: 0 }));
    let marked = start;
    const everyPart = (change) => {
      marked = marked.map((part) => ({ title: change(part.title), content: change(part.content) }));
    };
    for (let i = 0; i < applied.length; i++) {
      if (applied[i].typed) {
        const regex = typedPhraseRegex(applied[i].phrase, renamed.vault);
        everyPart((text) => fixTyped(text, applied[i], regex, renamed.vault));
        continue;
      }
      const listed = new Map();
      for (; i < applied.length && !applied[i].typed; i++) listed.set(applied[i].phrase, applied[i]);
      i -= 1;
      everyPart((text) => fixListed(text, listed, renamed));
    }
    return { marked, applied };
  }

  const ENTITIES = { '&quot;': '"', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&amp;': '&' };
  const plainSample = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&(?:quot|lt|gt|nbsp|amp);/g, (e) => ENTITIES[e]).replace(/\s+/g, ' ');

  /** Câu chứa chỗ còn sót, cắt gọn ở ranh giới từ và không lấn sang đoạn khác. */
  function sampleAround(text, spot, restore) {
    const REACH = 70;
    const left = text.slice(Math.max(0, spot.start - REACH), spot.start).split(/<\/?p[^>]*>|\n/i).pop();
    const right = text.slice(spot.end, spot.end + REACH).split(/<\/?p[^>]*>|\n/i)[0];
    const before = left.length === REACH ? `…${left.replace(/^\S*\s/, '')}` : left;
    const after = right.length === REACH ? `${right.replace(/\s\S*$/, '')}…` : right;
    return { before: plainSample(restore(before)).trimStart(), match: spot.phrase, after: plainSample(restore(after)).trimEnd() };
  }

  /**
   * Danh sách tên gốc còn sót, gom theo cách viết.
   * level 'sure': gần như chắc là tên gốc; 'maybe': có thể là từ thường hoặc tên người khác.
   */
  function findLeftovers(renamed, marked, maxSamples = 3) {
    const found = new Map();
    marked.forEach((part, chapter) => {
      for (const field of ['title', 'content']) {
        scanLeftovers(part[field], renamed, (spot) => {
          let item = found.get(spot.phrase);
          if (!item) {
            item = { phrase: spot.phrase, to: spot.to, level: spot.level, reason: spot.reason, count: 0, samples: [] };
            found.set(spot.phrase, item);
          }
          item.count += 1;
          if (spot.level === 'sure' && item.level !== 'sure') Object.assign(item, { level: 'sure', reason: spot.reason, to: spot.to });
          if (item.samples.length < maxSamples) {
            item.samples.push({ chapter, ...sampleAround(part[field], spot, renamed.vault.restore) });
          }
        });
      }
    });
    return [...found.values()].sort((a, b) => (a.level === b.level ? b.count - a.count : a.level === 'sure' ? -1 : 1));
  }

  global.ChangeVersion = {
    DEFAULT_CENSORED,
    DOTTED_RESTORE_WORDS,
    SURNAME_TEMPLATES,
    createDefaultCenList,
    applyReplacementsToText,
    analyzeStory,
    renameStory,
    fixStory,
    findLeftovers,
    readStory,
    resolveName,
    normalizeName,
    restoreObfuscatedWords,
    joinSplitSyllables,
    addSentenceSpacing,
    stripPromoNoise,
    cleanPromoParagraph,
    isPromoParagraph,
    countOcc,
    getSurname,
    getGivenName,
  };
  if (typeof module === 'object' && module.exports) module.exports = global.ChangeVersion;
})(typeof window !== 'undefined' ? window : globalThis);
