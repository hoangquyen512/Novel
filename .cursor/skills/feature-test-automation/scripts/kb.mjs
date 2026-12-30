#!/usr/bin/env node
/**
 * kb.mjs - Node port of kb.py (Node 18+, no deps).
 * CLI: init | index | check [--strict] | stamp FEATURE | impact FEATURE | record-run --junit FILE [--feature ID]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(__dirname, '..');
const ASSETS = path.join(SKILL_DIR, 'assets');

const ID_CORE = '[A-Z0-9]+(?:-[A-Z0-9]+)*';
const BR_LINE = new RegExp(`^\\s*[-*]\\s+\\**(BR-${ID_CORE}-\\d{2,3})\\**\\s*[:：]\\**\\s*(.+?)\\s*$`);
const BR_ANY = new RegExp(`BR-${ID_CORE}-\\d{2,3}`, 'g');
const TC_HEAD = new RegExp(`^###\\s+(TC-${ID_CORE}-\\d{3})\\s*[·:–—-]?\\s*(.*)$`);
const TC_KEY = /^\s*-\s*(br|type|priority|automation|test_file|status)\s*:\s*(.*?)\s*$/i;
const TC_IN_NAME = /TC[-_][A-Z0-9]+(?:[-_][A-Z0-9]+)*[-_]\d{3}(?![0-9A-Za-z])/g;

function read(p) {
  return fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
}

function write(p, text) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text, 'utf8');
}

function parseFrontmatter(text) {
  const m = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  if (!m) return [{}, text];
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#') || !line.includes(':')) continue;
    const eq = line.indexOf(':');
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1).replace(/\s+#.*$/, '').trim();
    if (v.startsWith('[') && v.endsWith(']')) {
      meta[k] = v
        .slice(1, -1)
        .split(',')
        .map((x) => x.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean);
    } else {
      meta[k] = v.replace(/^['"]|['"]$/g, '');
    }
  }
  return [meta, m[2]];
}

function asList(v) {
  if (v == null || v === '') return [];
  return Array.isArray(v) ? v : [v];
}

function h(text) {
  return crypto.createHash('sha256').update(text.split(/\s+/).join(' '), 'utf8').digest('hex').slice(0, 12);
}

function loadJson(p, def) {
  if (!fs.existsSync(p)) return def;
  try {
    return JSON.parse(read(p));
  } catch {
    return def;
  }
}

function saveJson(p, data) {
  write(p, JSON.stringify(data, null, 2));
}

function normTc(s) {
  return s.replace(/_/g, '-').toUpperCase();
}

function load(root) {
  const feats = {};
  const tcs = {};
  const brOwner = {};
  const dupBr = [];
  const dupTc = [];
  const fdir = path.join(root, 'knowledge', 'features');
  if (fs.existsSync(fdir)) {
    for (const name of fs.readdirSync(fdir).sort()) {
      if (!name.endsWith('.md') || name.startsWith('_')) continue;
      const p = path.join(fdir, name);
      const [meta, body] = parseFrontmatter(read(p));
      const fid = meta.id || path.basename(name, '.md');
      const brs = {};
      let openQ = 0;
      let section = '';
      for (const line of body.split(/\r?\n/)) {
        if (line.startsWith('## ')) section = line.slice(3).trim().toLowerCase();
        const m = line.match(BR_LINE);
        if (m) {
          const bid = m[1];
          const text = m[2];
          if (brOwner[bid]) dupBr.push(bid);
          brOwner[bid] = fid;
          brs[bid] = { text, deprecated: text.toUpperCase().includes('[DEPRECATED]') };
        }
        if (section.includes('open question') && /^\s*-\s*\[ \]/.test(line)) openQ += 1;
      }
      feats[fid] = { file: p, meta, brs, tcs: [], open_questions: openQ };
    }
  }
  const tdir = path.join(root, 'testcases');
  if (fs.existsSync(tdir)) {
    for (const name of fs.readdirSync(tdir).sort()) {
      if (!name.endsWith('.md') || name.startsWith('_')) continue;
      const p = path.join(tdir, name);
      const [meta, body] = parseFrontmatter(read(p));
      const fid = meta.feature || path.basename(name, '.md');
      let cur = null;
      for (const line of body.split(/\r?\n/)) {
        const m = line.match(TC_HEAD);
        if (m) {
          cur = {
            id: m[1],
            title: m[2].trim(),
            feature: fid,
            br: [],
            type: '',
            priority: '',
            automation: 'manual',
            test_file: [],
            status: 'active',
            file: p,
          };
          if (tcs[cur.id]) dupTc.push(cur.id);
          tcs[cur.id] = cur;
          continue;
        }
        if (line.startsWith('## ') || line.startsWith('# ')) {
          cur = null;
          continue;
        }
        if (!cur) continue;
        const k = line.match(TC_KEY);
        if (!k) continue;
        const key = k[1].toLowerCase();
        const val = k[2].trim();
        if (key === 'br') {
          cur.br = [...val.matchAll(BR_ANY)].map((x) => x[0]);
        } else if (key === 'test_file') {
          cur.test_file = val
            .split(',')
            .map((x) => x.trim().replace(/^[`'"]|[`'"]$/g, ''))
            .filter(Boolean);
        } else if (key === 'priority') {
          cur.priority = val.toUpperCase();
        } else {
          cur[key] = val.toLowerCase();
        }
      }
    }
  }
  for (const tc of Object.values(tcs)) {
    if (feats[tc.feature]) feats[tc.feature].tcs.push(tc.id);
  }
  return [feats, tcs, { dup_br: dupBr, dup_tc: dupTc }];
}

function active(tc) {
  return tc.status !== 'obsolete' && tc.status !== 'deprecated';
}

function drift(feats, state) {
  const out = {};
  for (const [fid, f] of Object.entries(feats)) {
    const cur = Object.fromEntries(Object.entries(f.brs).map(([b, v]) => [b, h(v.text)]));
    const old = state[fid];
    if (old == null) {
      out[fid] = { unstamped: true, added: [], changed: [], removed: [] };
      continue;
    }
    out[fid] = {
      unstamped: false,
      added: Object.keys(cur).filter((b) => !(b in old)).sort(),
      changed: Object.keys(cur).filter((b) => b in old && cur[b] !== old[b]).sort(),
      removed: Object.keys(old).filter((b) => !(b in cur)).sort(),
    };
  }
  return out;
}

function hasDrift(d) {
  return Boolean(d.unstamped || d.added.length || d.changed.length || d.removed.length);
}

function cmdInit(root) {
  for (const sub of ['knowledge/features', 'testcases', 'runs', 'templates', '.state']) {
    fs.mkdirSync(path.join(root, sub), { recursive: true });
  }
  for (const tpl of ['feature-spec.template.md', 'testcases.template.md']) {
    const dst = path.join(root, 'templates', tpl);
    if (!fs.existsSync(dst)) fs.copyFileSync(path.join(ASSETS, tpl), dst);
  }
  const glossary = path.join(root, 'knowledge', '_glossary.md');
  if (!fs.existsSync(glossary)) {
    write(
      glossary,
      '# Thuật ngữ & vai trò\n\n| Thuật ngữ / vai trò | Định nghĩa |\n|---|---|\n| Guest | Người chưa đăng nhập |\n| Admin | Quản trị viên xem feedback |\n'
    );
  }
  const env = path.join(root, 'knowledge', '_environments.md');
  if (!fs.existsSync(env)) {
    write(
      env,
      '# Môi trường & cách chạy test\n\n' +
        '> KHÔNG ghi mật khẩu/secret ở đây. Chỉ ghi tên biến môi trường.\n\n' +
        '- Stack test: (điền)\n' +
        '- Lệnh chạy toàn bộ: (điền)\n' +
        '- Lệnh chạy theo tên/tag TC: (điền)\n' +
        '- Lệnh xuất JUnit XML: (điền)\n' +
        '- URL môi trường test: (điền, tuyệt đối không dùng production)\n' +
        '- Cách nạp dữ liệu mẫu / reset DB: (điền)\n' +
        '- Tài khoản test theo vai trò: (điền tên biến môi trường)\n'
    );
  }
  console.log(`Đã khởi tạo ${root}/`);
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function stampLocal(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function cmdIndex(root) {
  const [feats, tcs] = load(root);
  const state = loadJson(path.join(root, '.state', 'br-hashes.json'), {});
  const last = loadJson(path.join(root, '.state', 'last-run.json'), {});
  const dr = drift(feats, state);
  const rows = [];
  const data = {};
  for (const [fid, f] of Object.entries(feats)) {
    const ft = f.tcs.map((t) => tcs[t]).filter(active);
    const actBrs = Object.entries(f.brs)
      .filter(([, v]) => !v.deprecated)
      .map(([b]) => b);
    const covered = new Set(ft.flatMap((t) => t.br));
    const auto = ft.filter((t) => t.automation === 'auto');
    const res = auto.map((t) => last[t.id]?.status);
    let lr = '-';
    if (auto.length) {
      if (res.some((r) => r === 'failed')) lr = `FAIL (${res.filter((r) => r === 'failed').length})`;
      else if (res.every((r) => r === 'passed')) lr = 'PASS';
      else if (res.every((r) => r == null)) lr = 'chưa chạy';
      else lr = 'một phần';
    }
    const d = dr[fid];
    let dtxt = 'khớp';
    if (d.unstamped) dtxt = 'chưa stamp';
    else if (hasDrift(d)) dtxt = 'lệch';
    const pct = ft.length ? `${Math.round((100 * auto.length) / ft.length)}%` : '-';
    rows.push([
      fid,
      f.meta.name || '',
      f.meta.status || '',
      `${[...covered].filter((b) => actBrs.includes(b)).length}/${actBrs.length}`,
      String(ft.length),
      pct,
      lr,
      dtxt,
      String(f.open_questions),
    ]);
    data[fid] = {
      name: f.meta.name || '',
      status: f.meta.status || '',
      br_total: actBrs.length,
      br_covered: [...covered].filter((b) => actBrs.includes(b)).length,
      tc_total: ft.length,
      tc_auto: auto.length,
      last_run: lr,
      drift: dtxt,
      open_questions: f.open_questions,
    };
  }
  const hdr = ['Feature', 'Tên', 'Trạng thái', 'BR có TC', 'TC', 'Auto', 'Lần chạy gần nhất', 'Spec vs TC', 'Open Q'];
  const md = [
    `# Chỉ mục QA (tự sinh lúc ${stampLocal()})`,
    '',
    `| ${hdr.join(' | ')} |`,
    `|${'---|'.repeat(hdr.length)}`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ];
  write(path.join(root, 'INDEX.md'), md.join('\n') + '\n');
  saveJson(path.join(root, 'index.json'), data);
  console.log(md.join('\n'));
  console.log(`\nĐã ghi ${root}/INDEX.md và ${root}/index.json`);
}

function cmdCheck(root, strict) {
  const [feats, tcs, dups] = load(root);
  const state = loadJson(path.join(root, '.state', 'br-hashes.json'), {});
  const errors = [];
  const warns = [];
  const notes = [];
  const allBr = new Set(Object.values(feats).flatMap((f) => Object.keys(f.brs)));
  for (const b of dups.dup_br) errors.push(`BR trùng ID: ${b}`);
  for (const t of dups.dup_tc) errors.push(`TC trùng ID: ${t}`);
  for (const [tid, tc] of Object.entries(tcs)) {
    if (!feats[tc.feature]) errors.push(`${tid}: thuộc feature '${tc.feature}' chưa có spec trong knowledge/features/`);
    if (!tc.br.length && active(tc)) errors.push(`${tid}: chưa gắn BR nào (- br: ...)`);
    for (const b of tc.br) {
      if (!allBr.has(b)) errors.push(`${tid}: tham chiếu ${b} không tồn tại trong spec`);
    }
    if (!tid.startsWith(`TC-${tc.feature}-`)) warns.push(`${tid}: ID nên bắt đầu bằng TC-${tc.feature}-`);
    if (tc.automation === 'auto' && active(tc)) {
      if (!tc.test_file.length) warns.push(`${tid}: automation=auto nhưng thiếu test_file`);
      for (const tf of tc.test_file) {
        if (!fs.existsSync(tf)) warns.push(`${tid}: test_file không tồn tại: ${tf}`);
        else if (!read(tf).replace(/_/g, '-').toUpperCase().includes(tid)) {
          warns.push(`${tid}: file ${tf} không chứa tag ${tid} trong tên test (mất truy vết)`);
        }
      }
    }
  }
  for (const [fid, f] of Object.entries(feats)) {
    const covered = new Set(f.tcs.filter((t) => active(tcs[t])).flatMap((t) => tcs[t].br));
    for (const [b, v] of Object.entries(f.brs)) {
      if (!v.deprecated && !covered.has(b)) errors.push(`${b}: chưa có test case nào phủ`);
    }
    for (const dep of asList(f.meta.depends_on)) {
      if (!feats[dep]) warns.push(`${fid}: depends_on '${dep}' chưa có spec`);
    }
    if (f.open_questions) notes.push(`${fid}: còn ${f.open_questions} open question chưa đóng`);
  }
  const driftMsgs = [];
  for (const [fid, d] of Object.entries(drift(feats, state))) {
    if (d.unstamped) {
      driftMsgs.push(`${fid}: chưa stamp lần nào -> rà soát TC rồi chạy: kb stamp ${fid}`);
      continue;
    }
    if (!hasDrift(d)) continue;
    const touched = [...d.changed, ...d.removed];
    const linked = [
      ...new Set(feats[fid].tcs.filter((t) => touched.some((b) => tcs[t].br.includes(b)))),
    ].sort();
    const parts = [];
    if (d.added.length) parts.push('BR mới ' + d.added.join(', '));
    if (d.changed.length) parts.push('BR đổi ' + d.changed.join(', '));
    if (d.removed.length) parts.push('BR bị bỏ ' + d.removed.join(', '));
    driftMsgs.push(
      `${fid}: ${parts.join('; ')}` +
        (linked.length ? ` -> rà soát TC: ${linked.join(', ')}` : '') +
        ` (xong thì: kb stamp ${fid})`
    );
  }
  for (const [title, items] of [
    ['LỖI', errors],
    ['CẢNH BÁO', warns],
    ['LỆCH SPEC vs TEST CASE', driftMsgs],
    ['GHI CHÚ', notes],
  ]) {
    if (items.length) {
      console.log(`\n== ${title} (${items.length}) ==`);
      for (const i of items) console.log(' -', i);
    }
  }
  if (!errors.length && !warns.length && !driftMsgs.length) {
    console.log('OK: truy vết đầy đủ, spec và test case khớp nhau.');
  }
  const bad = Boolean(errors.length) || (strict && Boolean(driftMsgs.length || warns.length));
  process.exit(bad ? 1 : 0);
}

function cmdStamp(root, feature) {
  const [feats] = load(root);
  if (!feats[feature]) {
    console.error(`Không thấy feature ${feature}. Có: ${Object.keys(feats).join(', ') || '(trống)'}`);
    process.exit(1);
  }
  const p = path.join(root, '.state', 'br-hashes.json');
  const state = loadJson(p, {});
  state[feature] = Object.fromEntries(Object.entries(feats[feature].brs).map(([b, v]) => [b, h(v.text)]));
  saveJson(p, state);
  console.log(`Đã stamp ${feature}: ${Object.keys(state[feature]).length} BR.`);
}

function cmdImpact(root, feature) {
  const [feats, tcs] = load(root);
  if (!feats[feature]) {
    console.error(`Không thấy feature ${feature}.`);
    process.exit(1);
  }
  const rev = {};
  for (const [fid, f] of Object.entries(feats)) {
    for (const d of asList(f.meta.depends_on)) {
      (rev[d] ||= new Set()).add(fid);
    }
  }
  const seen = new Set();
  const stack = [feature];
  while (stack.length) {
    const cur = stack.pop();
    for (const n of [...(rev[cur] || [])].sort()) {
      if (!seen.has(n)) {
        seen.add(n);
        stack.push(n);
      }
    }
  }
  console.log(`Feature thay đổi: ${feature}`);
  if (!seen.size) {
    console.log('Không có feature nào khai báo depends_on tới nó -> chỉ cần chạy test của chính nó.');
    console.log('(Nếu biết có ảnh hưởng, hãy bổ sung depends_on trong spec của feature phụ thuộc.)');
  }
  for (const fid of [...seen].sort()) {
    const auto = feats[fid].tcs.map((t) => tcs[t]).filter((t) => active(t) && t.automation === 'auto');
    const files = [...new Set(auto.flatMap((t) => t.test_file))].sort();
    console.log(`- ${fid}: ${auto.length} TC auto; test file: ${files.join(', ') || '(chưa có)'}`);
  }
}

/** Minimal JUnit XML reader: extract <testcase ...>...</testcase> blocks. */
function parseJunitTestcases(xml) {
  const cases = [];
  const re = /<testcase\b([^>]*)>([\s\S]*?)<\/testcase>|<testcase\b([^>]*)\/>/gi;
  let m;
  while ((m = re.exec(xml))) {
    const attrStr = m[1] || m[3] || '';
    const body = m[2] || '';
    const name = (attrStr.match(/\bname="([^"]*)"/) || [])[1] || '';
    const classname = (attrStr.match(/\bclassname="([^"]*)"/) || [])[1] || '';
    let status = 'passed';
    let msg = '';
    if (/<failure\b/i.test(body) || /<error\b/i.test(body)) {
      status = 'failed';
      const fm = body.match(/<(?:failure|error)\b[^>]*\bmessage="([^"]*)"/i);
      msg = fm ? fm[1] : '';
    } else if (/<skipped\b/i.test(body)) {
      status = 'skipped';
    }
    cases.push({ name, classname, status, msg });
  }
  return cases;
}

function cmdRecordRun(root, junitPath, feature) {
  const [feats, tcs] = load(root);
  const cases = parseJunitTestcases(read(junitPath));
  const perTc = {};
  const unmapped = [];
  for (const tc of cases) {
    const text = `${tc.classname} ${tc.name}`;
    const ids = [...new Set([...text.matchAll(TC_IN_NAME)].map((x) => normTc(x[0])))].sort();
    if (!ids.length) {
      unmapped.push(tc.name);
      continue;
    }
    for (const i of ids) {
      const r = (perTc[i] ||= { statuses: [], tests: [], messages: [] });
      r.statuses.push(tc.status);
      r.tests.push(tc.name);
      if (tc.msg) r.messages.push(tc.msg.slice(0, 300));
    }
  }
  const results = {};
  for (const [i, r] of Object.entries(perTc)) {
    const st = r.statuses;
    const overall = st.includes('failed') ? 'failed' : st.includes('passed') ? 'passed' : 'skipped';
    results[i] = { status: overall, tests: r.tests, messages: r.messages };
  }
  const now = new Date();
  const iso = now.toISOString().replace(/\.\d{3}Z$/, '');
  const tag = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}-${feature || 'all'}`;
  const runName = `${tag}.json`;
  const summary = {
    passed: Object.values(results).filter((r) => r.status === 'passed').length,
    failed: Object.values(results).filter((r) => r.status === 'failed').length,
    skipped: Object.values(results).filter((r) => r.status === 'skipped').length,
  };
  saveJson(path.join(root, 'runs', runName), {
    at: iso,
    feature: feature || null,
    junit: junitPath,
    summary,
    results,
    unmapped_tests: unmapped,
  });
  const lp = path.join(root, '.state', 'last-run.json');
  const last = loadJson(lp, {});
  for (const [tid, r] of Object.entries(results)) {
    last[tid] = { status: r.status, at: iso, run: runName };
  }
  saveJson(lp, last);
  console.log(`Run ${runName}: pass=${summary.passed} fail=${summary.failed} skip=${summary.skipped}`);
  for (const [tid, r] of Object.entries(results).sort(([a], [b]) => a.localeCompare(b))) {
    if (r.status === 'failed') console.log(`  FAIL ${tid}: ${r.messages.join(' | ').slice(0, 200)}`);
  }
  const unknown = Object.keys(results).filter((t) => !tcs[t]).sort();
  if (unknown.length) console.log('Cảnh báo - test mang TC-ID chưa có trong test case:', unknown.join(', '));
  if (unmapped.length) {
    console.log(`Cảnh báo - ${unmapped.length} test không gắn TC-ID (mất truy vết), ví dụ: ${unmapped[0]}`);
  }
  if (feature && feats[feature]) {
    const miss = feats[feature].tcs.filter(
      (t) => active(tcs[t]) && tcs[t].automation === 'auto' && !results[t]
    );
    if (miss.length) {
      console.log('Cảnh báo - TC automation=auto nhưng không có kết quả trong lần chạy này:', miss.join(', '));
    }
  }
  process.exit(summary.failed ? 1 : 0);
}

function parseArgs(argv) {
  const args = { root: 'qa', cmd: null, strict: false, feature: null, junit: null };
  const rest = [...argv];
  while (rest.length) {
    const a = rest.shift();
    if (a === '--root') args.root = rest.shift();
    else if (a === '--strict') args.strict = true;
    else if (a === '--junit') args.junit = rest.shift();
    else if (a === '--feature') args.feature = rest.shift();
    else if (!args.cmd) args.cmd = a;
    else if (!args.feature && (args.cmd === 'stamp' || args.cmd === 'impact')) args.feature = a;
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const root = path.resolve(args.root);
if (!args.cmd) {
  console.error('Usage: node kb.mjs [--root qa] <init|index|check|stamp|impact|record-run> ...');
  process.exit(2);
}
if (args.cmd === 'init') cmdInit(root);
else if (args.cmd === 'index') cmdIndex(root);
else if (args.cmd === 'check') cmdCheck(root, args.strict);
else if (args.cmd === 'stamp') {
  if (!args.feature) {
    console.error('stamp cần FEATURE');
    process.exit(2);
  }
  cmdStamp(root, args.feature);
} else if (args.cmd === 'impact') {
  if (!args.feature) {
    console.error('impact cần FEATURE');
    process.exit(2);
  }
  cmdImpact(root, args.feature);
} else if (args.cmd === 'record-run') {
  if (!args.junit) {
    console.error('record-run cần --junit FILE');
    process.exit(2);
  }
  cmdRecordRun(root, path.resolve(args.junit), args.feature);
} else {
  console.error('Lệnh không hợp lệ:', args.cmd);
  process.exit(2);
}
