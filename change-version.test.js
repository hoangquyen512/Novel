const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./change-version');

const STORY = [
  'Lăng Dạ Hàn nhìn Tiêu Thần. Lăng Dạ Hàn cúi đầu.',
  'Trong Tử Thần Điện, Tiêu Thần gọi Lăng Dạ Hàn.',
  '“Thần tuân chỉ.” Các triều thần đều im lặng. Thần trí y mơ hồ.',
  'Lăng thị vệ rút kiếm Lăng Uyên.',
].join('\n');

function change(text, cong, thu, extra = {}) {
  return C.applyReplacementsToText(text, {
    cong: { old: cong, new: 'Vương Nhất Bác' },
    thu: { old: thu, new: 'Tiêu Chiến' },
    useCen: false,
    cenList: [],
    ...extra,
  });
}
const apply = (...args) => change(...args).text;

test('đổi đủ họ tên, không để lại "Vương Dạ Hàn"', () => {
  const out = apply(STORY, 'Lăng Dạ Hàn', 'Tiêu Thần');
  assert.doesNotMatch(out, /Dạ Hàn|Tiêu Thần/);
  assert.match(out, /Vương Nhất Bác nhìn Tiêu Chiến/);
  assert.match(out, /Vương thị vệ/);
});

test('không đổi "Tử Thần Điện", "Thần tuân chỉ", "Thần trí", "triều thần"', () => {
  const r = change(STORY, 'Lăng Dạ Hàn', 'Tiêu Thần');
  for (const kept of ['Tử Thần Điện', '“Thần tuân chỉ', 'Thần trí', 'triều thần']) {
    assert.ok(r.text.includes(kept), kept);
  }
  assert.deepEqual(r.skipped, [{ s: 'Thần', n: 3, type: 'thu' }]);
});

test('keep giữ nguyên cụm user chỉ định', () => {
  assert.match(apply(STORY, 'Lăng Dạ Hàn', 'Tiêu Thần'), /Vương Uyên/);
  assert.match(apply(STORY, 'Lăng Dạ Hàn', 'Tiêu Thần', { keep: ['Lăng Uyên'] }), /Lăng Uyên/);
});

test('tên một chữ gọi riêng giữa câu và đầu câu vẫn được đổi', () => {
  const out = apply('Hàn Trọng cười. Anh nhìn Trọng. Trọng gật đầu. Tiểu Trọng ơi!', 'Hàn Trọng', 'Lâm An');
  assert.equal(out, 'Vương Nhất Bác cười. Anh nhìn Nhất Bác. Nhất Bác gật đầu. Tiểu Nhất Bác ơi!');
});

test('không đụng từ thường trùng chữ với tên', () => {
  const out = apply('Khương Vô nói. Anh gọi Vô mãi. Vô dụng! Đồ vô dụng.', 'Hàn Trọng', 'Khương Vô');
  assert.equal(out, 'Tiêu Chiến nói. Anh gọi Chiến mãi. Vô dụng! Đồ vô dụng.');
});

test('tên mới trùng họ cũ của người kia không bị đổi chồng', () => {
  assert.equal(
    apply('Lăng Dạ Hàn gặp Vương Tuấn. Lăng gia và Vương gia.', 'Lăng Dạ Hàn', 'Vương Tuấn'),
    'Vương Nhất Bác gặp Tiêu Chiến. Vương gia và Tiêu gia.'
  );
});

test('tên gốc gõ dấu tổ hợp (NFD) vẫn khớp', () => {
  assert.equal(
    apply('Lăng Dạ Hàn gặp Tiêu Thần.', 'Lăng Dạ Hàn'.normalize('NFD'), 'Tiêu  Thần '),
    'Vương Nhất Bác gặp Tiêu Chiến.'
  );
});

test('họ tên VIẾT HOA', () => {
  assert.equal(apply('LĂNG DẠ HÀN và TIÊU THẦN', 'Lăng Dạ Hàn', 'Tiêu Thần'), 'VƯƠNG NHẤT BÁC và TIÊU CHIẾN');
});

test('context của cả truyện áp dụng cho chương không đủ dữ kiện', () => {
  const opts = {
    cong: { old: 'Lăng Dạ Hàn', new: 'Vương Nhất Bác' },
    thu: { old: 'Tiêu Thần', new: 'Tiêu Chiến' },
  };
  const context = C.analyzeStory(STORY, opts);
  assert.equal(apply('Thần có mặt.', 'Lăng Dạ Hàn', 'Tiêu Thần', { context }), 'Thần có mặt.');
});

test('resolveName: đúng tên, sai hoa thường, sai thứ tự, thiếu chữ, không có', () => {
  assert.equal(C.resolveName(STORY, 'Lăng Dạ Hàn').ok, true);
  const lower = C.resolveName(STORY, 'Lăng dạ hàn');
  assert.deepEqual([lower.ok, lower.name], [true, 'Lăng Dạ Hàn']);
  for (const wrong of ['Lăng Hàn Dạ', 'Lang Da Han', 'Lăng Dạ', 'Lăng Dạ Hàm']) {
    const r = C.resolveName(STORY, wrong);
    assert.equal(r.ok, false, wrong);
    assert.equal(r.suggestion.name, 'Lăng Dạ Hàn', wrong);
  }
  const none = C.resolveName(STORY, 'Nguyễn Văn Tèo');
  assert.deepEqual([none.ok, none.suggestion], [false, undefined]);
});

test('họ tên viết thiếu chữ cuối đổi thành tên mới đầy đủ, người khác chỉ đổi họ', () => {
  const text = 'Lăng Dạ Hàn cười. Lăng Dạ bước ra. Lăng Dạ Vũ theo sau.';
  assert.equal(
    apply(text, 'Lăng Dạ Hàn', 'Tiêu Thần'),
    'Vương Nhất Bác cười. Vương Nhất Bác bước ra. Vương Dạ Vũ theo sau.'
  );
  const context = C.analyzeStory(text, {
    cong: { old: 'Lăng Dạ Hàn', new: 'Vương Nhất Bác' },
    thu: { old: 'Tiêu Thần', new: 'Tiêu Chiến' },
  });
  assert.deepEqual([...context.surname.cong.followers], [['Dạ', 1]]);
});

test('gọi thân mật lặp chữ cuối: "Văn Văn" → "Bác Bác", không đụng tên người khác', () => {
  assert.equal(
    apply('Lục Bỉnh Văn tới. Anh Văn Văn cười. Có anh Văn Văn đây. Cô ấy là Lý Văn Văn.', 'Lục Bỉnh Văn', 'Hạ Diễm'),
    'Vương Nhất Bác tới. Anh Bác Bác cười. Có anh Bác Bác đây. Cô ấy là Lý Văn Văn.'
  );
});

test('tên + từ thường viết hoa ("Diễm Môn") đổi giống "Diễm môn"', () => {
  assert.equal(
    apply('Hạ Diễm cười. Tôi muốn vào Diễm môn. Thành viên của Diễm Môn. Gặp Diễm Kỳ Ngọc.', 'Lục Bỉnh Văn', 'Hạ Diễm'),
    'Tiêu Chiến cười. Tôi muốn vào Chiến môn. Thành viên của Chiến Môn. Gặp Diễm Kỳ Ngọc.'
  );
});

test('addSentenceSpacing: thêm khoảng trắng sau dấu hết câu bị dính chữ', () => {
  assert.equal(C.addSentenceSpacing('xong rồi.Hắn đi'), 'xong rồi. Hắn đi');
  assert.equal(C.addSentenceSpacing('Sao?Hắn hỏi!Anh cười…Rồi thôi'), 'Sao? Hắn hỏi! Anh cười… Rồi thôi');
});

test('addSentenceSpacing: giữ nguyên v.v, đuôi tệp, tên miền và dấu lửng mở đầu câu nói', () => {
  for (const text of [
    'găng tay, khẩu trang, v.v trong hộp',
    'móc chìa khóa, v.v. Hễ là đồ dùng',
    'Lương Nghiên: thở dài.jpg',
    '“Hãy xóa.pptx”',
    'vào baidu.com xem',
    '“…Ừ, cảm ơn.”',
    '“...Vâng.”',
    '…Không có thật à?',
  ]) {
    assert.equal(C.addSentenceSpacing(text), text);
  }
});

test('restoreObfuscatedWords: "v.v. Ở nhà" không bị ghép thành "vvỞ nhà"', () => {
  assert.equal(C.restoreObfuscatedWords('tất, giày, v.v. Ở nhà có sẵn'), 'tất, giày, v.v. Ở nhà có sẵn');
  assert.equal(C.restoreObfuscatedWords('c. h. ế. t'), 'chết');
});

test('addSentenceSpacing: ngoặc kép thẳng chỉ thêm khoảng trắng sau ngoặc đóng', () => {
  assert.equal(C.addSentenceSpacing('Anh nói "Ừ" rồi đi.'), 'Anh nói "Ừ" rồi đi.');
  assert.equal(C.addSentenceSpacing('"Ừ."Hắn đáp."Đi thôi."'), '"Ừ." Hắn đáp."Đi thôi."');
  assert.equal(C.addSentenceSpacing('Hắn nói:"Ừ"rồi cười:"Được"'), 'Hắn nói:"Ừ" rồi cười:"Được"');
  assert.equal(C.addSentenceSpacing('"…Ừ" và "Sao?"Hắn hỏi'), '"…Ừ" và "Sao?" Hắn hỏi');
});

test('addSentenceSpacing: bỏ khoảng trắng thừa sau ngoặc kép thẳng mở', () => {
  assert.equal(C.addSentenceSpacing('" Đúng rồi!" Hắn gật đầu: " Đúng vậy ạ."'), '"Đúng rồi!" Hắn gật đầu: "Đúng vậy ạ."');
  assert.equal(C.addSentenceSpacing('Anh nói "Ừ" rồi đi. Hắn đáp "Được" ngay.'), 'Anh nói "Ừ" rồi đi. Hắn đáp "Được" ngay.');
});

test('addSentenceSpacing: đoạn thiếu một ngoặc không làm lệch các ngoặc sau', () => {
  assert.equal(C.addSentenceSpacing('"Đi thôi, hắn nói. "Mau lên"anh giục.'), '"Đi thôi, hắn nói. "Mau lên" anh giục.');
});

test('joinSplitSyllables: ghép chữ bị chèn dấu chấm ở giữa', () => {
  const cases = {
    'bế "chú ch.ó con" lên': 'bế "chú chó con" lên',
    'Tiểu Đoàn T.ử gật đầu': 'Tiểu Đoàn Tử gật đầu',
    'cậu ta t.ử vong': 'cậu ta tử vong',
    'lồng ng.ự.c, g.iết, gi.ết, chế.t': 'lồng ngực, giết, giết, chết',
    'm.a.n.g t.h.a.i': 'mang thai',
    'tự t.ử.Hắn đi': 'tự tử.Hắn đi',
  };
  for (const [input, expected] of Object.entries(cases)) {
    assert.equal(C.joinSplitSyllables(input), expected);
  }
});

test('joinSplitSyllables: không ghép hai câu, viết tắt, đuôi tệp, đơn vị', () => {
  for (const text of [
    'lớp lông trắng.Vết thương',
    'xong rồi.anh đi',
    'thành phố K. Hiện tại',
    'cậu T. ở nhà',
    'khẩu trang, v.v trong hộp',
    'v.v. Ở nhà',
    'thở dài.jpg',
    'baidu.com, dammy.cc',
    '8 a.m, cao 5m.anh nói',
    'TP.HCM, T.Ư, ThS.Anh, Mr.Right',
    'đi.a',
  ]) {
    assert.equal(C.joinSplitSyllables(text), text);
  }
});
