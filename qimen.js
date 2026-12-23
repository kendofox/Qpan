/* 奇門遁甲時盤的排盤程式。Qpan 和 Qbatch 都讀這一份，改這裡，兩邊一起生效。
   改名或刪掉這個檔，兩邊都會不能用。和常見書本不同的地方，清單在 README。

   用法：Qimen.chart(年, 月, 日, 時辰)，時辰 0 是子、11 是亥，可排 1901 到 2099 年。 */
const Qimen = (() => {

const STEM = '甲乙丙丁戊己庚辛壬癸', BRANCH = '子丑寅卯辰巳午未申酉戌亥';
const RING = [1, 8, 3, 4, 9, 2, 7, 6];        // 外圈順時針：坎艮震巽離坤兌乾
const BOARD = [4, 9, 2, 3, 5, 7, 8, 1, 6];    // 畫面由左上到右下，上南下北
const PLACE = { 1: ['坎', '北方'], 8: ['艮', '東北'], 3: ['震', '東方'], 4: ['巽', '東南'], 9: ['離', '南方'], 2: ['坤', '西南'], 7: ['兌', '西方'], 6: ['乾', '西北'] };
const HOME_GATE = { 1: '休', 8: '生', 3: '傷', 4: '杜', 9: '景', 2: '死', 7: '驚', 6: '開' };
const HOME_STAR = { 1: '蓬', 8: '任', 3: '沖', 4: '輔', 9: '英', 2: '芮', 7: '柱', 6: '心' };
const GODS = [['直符', '吉'], ['騰蛇', '凶'], ['太陰', '吉'], ['六合', '吉'], ['勾陳', '凶'], ['朱雀', '凶'], ['九地', '吉'], ['九天', '吉']];
const GOOD_GATES = '休生開景';

const mod = (a, n) => ((a % n) + n) % n;
const DAY = 86400000;
const dayNo = (y, m, d) => Date.UTC(y, m - 1, d) / DAY;
const isoDay = n => new Date(n * DAY).toISOString().slice(0, 10);

// ── 節氣：由太陽黃經推算（東八區）。0 冬至、1 小寒 … 23 大雪 ──
function sunLongitude(n, hour) {
  const jd = n + 2440587.5 + (hour - 8) / 24, T = (jd - 2451545) / 36525, r = Math.PI / 180;
  const L = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * r;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const a = (153.23 + 22518.7541 * T) * r, b = (216.57 + 45037.5082 * T) * r, c = (312.69 + 32964.3577 * T) * r;
  const d = (350.74 + 445267.1142 * T - 0.00144 * T * T) * r, e = (231.19 + 20.20 * T) * r;
  const P = 0.00134 * Math.cos(a) + 0.00154 * Math.cos(b) + 0.002 * Math.cos(c) + 0.00179 * Math.sin(d) + 0.00178 * Math.sin(e);
  return mod(L + C + P - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * r), 360);
}
const termAt = (n, hour) => Math.floor(mod(sunLongitude(n, hour) - 270, 360) / 15);

// ── 定局：置閏法。每 15 天一個節氣、每 5 天換一局 ──
const JU = '174 285 396 852 963 174 396 417 528 417 528 639 936 825 714 258 147 936 714 693 582 693 582 471'.split(' ');
let blocks = null;
function buildBlocks() {
  const terms = [];
  const from = dayNo(1899, 1, 1), to = dayNo(2102, 1, 1);
  for (let n = from, prev = termAt(from, 23.999); n < to; n++) {
    const t = termAt(n, 23.999);
    if (t !== prev) { terms.push([n, t]); prev = t; }
  }
  let day = dayNo(1899, 3, 1);
  while (sexagenary(day) % 15) day++;                     // 甲子、己卯、甲午、己酉日起一個節氣
  let term = terms.reduce((best, v) => Math.abs(v[0] - day) < Math.abs(best[0] - day) ? v : best)[1];
  let repeated = false;
  blocks = [];
  for (let i = 0; day < dayNo(2101, 1, 1);) {
    blocks.push([day, term]);
    const nextDay = day + 15, nextTerm = (term + 1) % 24;
    while (i < terms.length && terms[i][0] < nextDay - 100) i++;
    let real = null;
    for (let j = i; j < terms.length && terms[j][0] < nextDay + 100; j++) {
      if (terms[j][1] === nextTerm && (real === null || Math.abs(terms[j][0] - nextDay) < Math.abs(real - nextDay))) real = terms[j][0];
    }
    // 芒種、大雪後面如果超前節氣太多，就重複一次（置閏）
    if ((term === 11 || term === 23) && !repeated && real !== null && real - nextDay > 7) repeated = true;
    else { term = nextTerm; repeated = false; }
    day = nextDay;
  }
}
function juOf(n) {
  if (!blocks) buildBlocks();
  const [start, term] = blocks[lastIndex(blocks.length, i => blocks[i][0] <= n)];
  return { yang: term < 12, ju: +JU[term][Math.floor((n - start) / 5)] };
}
const sexagenary = n => mod(n + 2440588 + 49, 60);        // 日干支，0 = 甲子
function lastIndex(length, ok) {                          // 二分搜尋：最後一個符合的位置
  let lo = 0, hi = length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ok(mid)) lo = mid; else hi = mid - 1; }
  return lo;
}

// ── 農曆：由朔日和中氣推算（東八區），再套用兩張修正表 ──
function newMoonDay(k) {
  const T = k / 1236.85, r = Math.PI / 180, s = Math.sin;
  let J = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.00000015 * T * T * T + 0.00000000073 * T * T * T * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const M = (2.5534 + 29.1053567 * k - 0.0000014 * T * T) * r;
  const N = (201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T * T * T) * r;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T * T - 0.00000227 * T * T * T) * r;
  const O = (124.7746 - 1.56375588 * k + 0.0020672 * T * T) * r;
  J += -0.4072 * s(N) + 0.17241 * E * s(M) + 0.01608 * s(2 * N) + 0.01039 * s(2 * F) + 0.00739 * E * s(N - M) - 0.00514 * E * s(N + M)
    + 0.00208 * E * E * s(2 * M) - 0.00111 * s(N - 2 * F) - 0.00057 * s(N + 2 * F) + 0.00056 * E * s(2 * N + M) - 0.00042 * s(3 * N)
    + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * N - M) - 0.00017 * s(O) - 0.00007 * s(N + 2 * M)
    + 0.00004 * s(2 * N - 2 * F) + 0.00004 * s(3 * M) + 0.00003 * s(N + M - 2 * F) + 0.00003 * s(2 * N + 2 * F) - 0.00003 * s(N + M + 2 * F)
    + 0.00003 * s(N - M + 2 * F) - 0.00002 * s(N - M - 2 * F) - 0.00002 * s(3 * N + M) + 0.00002 * s(4 * N);
  [[299.77, 0.107408, 325], [251.88, 0.016321, 165], [251.83, 26.651886, 164], [349.42, 36.412478, 126], [84.66, 18.206239, 110],
   [141.74, 53.303771, 62], [207.14, 2.453732, 60], [154.84, 7.30686, 56], [34.52, 27.261239, 47], [207.19, 0.121824, 42],
   [291.34, 1.844379, 40], [161.72, 24.198154, 37], [239.56, 25.513099, 35], [331.55, 3.592518, 23]]
    .forEach(([a, b, c]) => { J += c * 1e-6 * s((a + b * k - (c === 325 ? 0.009173 * T * T : 0)) * r); });
  const y = 2000 + k / 12.3685, t = y - 2000;             // 地球自轉變慢的修正（秒）
  const dT = y < 1920 ? -2.79 + 1.494119 * (y - 1900) - 0.0598939 * (y - 1900) ** 2
    : y < 1941 ? 21.2 + 0.84493 * (y - 1920) - 0.0761 * (y - 1920) ** 2
    : y < 1961 ? 29.07 + 0.407 * (y - 1950)
    : y < 1986 ? 45.45 + 1.067 * (y - 1975)
    : y < 2005 ? 63.86 + 0.3345 * t - 0.060374 * t * t
    : y < 2050 ? 62.92 + 0.32217 * t + 0.005589 * t * t
    : -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y);
  return Math.floor(J - dT / 86400 + 8 / 24 - 2440587.5);
}
// 這 12 個月的初一，所用曆表和推算差一天
const MONTH_FIX = { '1914-11-18': -1, '1916-02-04': -1, '1920-11-11': -1, '1933-07-23': -1, '1954-11-25': 1, '1956-12-02': 1,
  '1996-07-16': -1, '1996-09-13': -1, '2057-09-28': 1, '2060-04-30': 1, '2089-09-04': 1, '2097-08-07': 1 };
// 2033 年所用曆表是閏七月（官方曆書為閏十一月）：[是否閏月, 月份]
const YEAR_2033 = { '2033-08-25': [true, 7], '2033-09-23': [false, 8], '2033-10-23': [false, 9], '2033-11-22': [false, 10], '2033-12-22': [false, 11] };

const monthStarts = [];
for (let k = -1260; k <= 1260; k++) { const n = newMoonDay(k); monthStarts.push(n + (MONTH_FIX[isoDay(n)] || 0)); }
const monthOf = n => lastIndex(monthStarts.length, i => monthStarts[i] <= n);
function winterSolstice(y) { let n = dayNo(y, 12, 15); while (termAt(n, 23.999) !== 0) n++; return n; }
function hasMidTerm(i) {                                  // 這個農曆月裡有沒有中氣
  const b = termAt(monthStarts[i + 1] - 1, 23.999);
  for (let t = termAt(monthStarts[i] - 1, 23.999); t !== b;) { t = (t + 1) % 24; if (t % 2 === 0) return true; }
  return false;
}
const lunarYears = {};
function monthsFrom(y) {                                  // 前一年冬至所在月，到當年冬至前一個月
  if (lunarYears[y]) return lunarYears[y];
  const a = monthOf(winterSolstice(y - 1)), b = monthOf(winterSolstice(y)), list = [];
  let m = 11, leapFound = b - a !== 13;
  for (let i = a; i < b; i++) {
    let leap = false;
    if (i > a) { if (!leapFound && !hasMidTerm(i)) leap = leapFound = true; else m = m % 12 + 1; }
    list.push({ start: monthStarts[i], end: monthStarts[i + 1], month: m, leap, year: m >= 11 && i < a + 3 ? y - 1 : y });
  }
  return lunarYears[y] = list;
}
function lunarOf(n) {
  const y = new Date(n * DAY).getUTCFullYear();
  const x = [...monthsFrom(y), ...monthsFrom(y + 1)].find(v => n >= v.start && n < v.end);
  const [leap, month] = YEAR_2033[isoDay(x.start)] || [x.leap, x.month];
  return { year: x.year, month, day: n - x.start + 1, leap };
}

// ── 吉凶標示。r 紅（吉）p 紫（次吉）k 平 b 藍（凶）t 青（凶）──
// 八門：每門八格，依外圈順序
const GATE_COLOR = { 休: 'ttrrttrr', 生: 'rtttrtrr', 傷: 'ttbtttbt', 杜: 'tttbtttb', 景: 'brrrtrrr', 死: 'tbtttbtt', 驚: 'ttbtttbt', 開: 'rrrttrrt' };
const GATE_SCORE = { 休: [32,24,42,42,32,24,42,42], 生: [42,32,24,24,42,32,42,42], 開: [42,42,42,32,24,42,42,32], 景: [26,42,42,42,32,42,42,42],
  傷: [24,24,26,24,24,24,26,24], 杜: [24,24,24,26,24,24,24,26], 死: [24,26,24,24,24,26,24,24], 驚: [24,24,26,24,24,24,26,24] };
// 九星：依當月五行分旺相休囚死；落在本位或對面一律算凶。五行 木0 火1 土2 金3 水4
const STAR_ELEMENT = { 蓬: 4, 任: 2, 沖: 0, 輔: 0, 英: 1, 芮: 2, 柱: 3, 心: 3 };
const STAR_HOME = { 蓬: 1, 任: 8, 沖: 3, 輔: 4, 英: 9, 芮: 2, 柱: 7, 心: 6 };
const MONTH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
const STAR_SCORE = { 休凶: 0, 囚凶: 2, 旺凶: 2, 死凶: 2, 相凶: 2, 死平: 4, 相吉: 6, 旺吉: 8 };
function starLook(star, p, monthB) {
  const e = STAR_ELEMENT[star], m = MONTH_ELEMENT[monthB], makes = a => (a + 1) % 5, beats = a => (a + 2) % 5;
  const state = e === m ? '旺' : makes(m) === e ? '相' : makes(e) === m ? '休' : beats(e) === m ? '囚' : '死';
  const stuck = p === STAR_HOME[star] || p === 10 - STAR_HOME[star];
  const luck = stuck ? '凶' : state === '旺' || state === '相' ? '吉' : state === '死' ? '平' : '凶';
  const color = luck === '凶' ? (state === '休' ? 'b' : 't') : luck === '平' ? 'k' : state === '旺' ? 'r' : 'p';
  return { state, luck, color };
}
// 天盤（列）加地盤（行）的底色，順序甲乙丙丁戊己庚辛壬癸；- 是不標吉凶
const PAIR_COLOR = ['rrrrbrbbbr', 'rbbrrrbbrr', 'rrbrrrbrrb', 'rrbrrbrbrb', 'brrr-bbbrb', 'brbbrbbbbb', 'bbbrbbbbbb', 'bbrbbbbbbb', 'bbbrrbbrbb', 'rbbbrbbbbb'];
const PAIR_SCORE = { r: 16, b: 4, t: 7, '-': 1 };

// ── 格局：名稱、吉凶、條件（up 天盤、down 地盤、gate 門、p 宮）──
const GATE_BEATS = new Set(['休9', '傷2', '傷8', '景6', '景7', '杜2', '杜8', '死1', '生1', '開3', '開4', '驚3', '驚4']);
const PLACE_BEATS = new Set(['休2', '休8', '傷6', '景1', '杜6', '死3', '死4', '生3', '生4', '開9', '驚9']);
const PUNISH = new Set(['戊3', '己2', '庚8', '辛9', '壬4', '癸4']);
const TOMB = new Set(['乙2', '丙6', '丁3']);
const OPPOSE = new Set(['壬己', '己壬', '庚癸', '戊辛', '癸庚', '辛戊']);
const MAID = { 己: '驚', 庚: '生', 辛: '休', 壬: '開' };
const PATTERNS = [
  ['騰蛇躍蹺', '凶', c => c.pair === '癸丁'],
  ['青龍回首', '吉', c => c.pair === '甲丙' && (c.hour === '丙寅' || c.hour === '丙子')],
  ['飛鳥跌穴', '吉', c => c.pair === '丙甲' && (c.hour === '丙寅' || c.hour === '丙子')],
  ['日奇得使', '吉', c => c.pair === '乙己'],
  ['小格', '凶', c => c.pair === '庚壬'],
  ['刑格', '凶', c => c.pair === '庚己'],
  ['白虎猖狂', '凶', c => c.pair === '辛乙'],
  ['大格', '凶', c => c.pair === '庚癸'],
  ['年格', '凶', c => c.up === '庚' && c.down === c.yearS],
  ['月奇得使', '吉', c => c.pair === '丙戊'],
  ['青龍逃走', '凶', c => c.pair === '乙辛'],
  ['玉女守門', '吉', c => c.up === '丁' && c.gate === MAID[c.lead]],
  ['朱雀入江', '凶', c => c.pair === '丁癸'],
  ['熒惑入白', '凶', c => c.pair === '丙庚'],
  ['太白入熒', '凶', c => c.pair === '癸丙'],
  ['月格', '凶', c => c.up === '庚' && c.down === c.monthS],
  ['日格', '凶', c => c.up === '庚' && c.down === c.dayS],
  ['飛幹格', '凶', c => c.down === '庚' && c.up === c.dayS],
  ['飛宮格', '凶', c => c.pair === '乙庚'],
  ['星奇得使', '吉', c => c.pair === '丁壬'],
  ['龍遁', '吉', c => c.up === '乙' && c.gate === '休' && c.p === 1],
  ['地遁', '吉', c => c.pair === '乙己' && c.gate === '開'],
  ['時格', '凶', c => c.up === '庚' && c.down === c.hour[0]],
  ['伏宮格', '凶', c => c.pair === '庚乙'],
  ['人遁', '吉', c => c.up === '丁' && c.gate === '休' && c.god === '太陰'],
  ['三奇入墓', '凶', c => TOMB.has(c.up + c.p)],
  ['雲遁', '吉', c => c.up === '乙' && c.gate === '開' && c.p === 2],
  ['門迫', '凶', c => GATE_BEATS.has(c.gate + c.p)],
  ['宮迫', '凶', c => PLACE_BEATS.has(c.gate + c.p)],
  ['六儀反吟', '凶', c => OPPOSE.has(c.pair)],
  ['虎遁', '吉', c => c.up === '乙' && c.gate === '休' && c.p === 8],
  ['六儀擊刑', '凶', c => PUNISH.has(c.up + c.p)],
];
const LONELY = { 0: ['西北'], 10: ['西南西', '西方'], 8: ['南方', '西南南'], 6: ['東南'], 4: ['東北東', '東方'], 2: ['北方', '東北北'] };

// ── 排一張盤。h 是時辰 0 子 … 11 亥 ──
function chart(y, m, d, h) {
  const n = dayNo(y, m, d), { yang, ju } = juOf(n);

  // 四柱：年、月依農曆換
  const lunar = lunarOf(n), year = mod(lunar.year - 4, 60), day = sexagenary(n);
  const monthB = (lunar.month + 1) % 12, monthS = mod(year % 5 * 2 + 2 + mod(monthB - 2, 12), 10);
  const dayS = day % 10, dayB = day % 12, hourS = (dayS % 5 * 2 + h) % 10;
  const hour = STEM[hourS] + BRANCH[h];

  // 旬首：這十個時辰的「甲」藏在哪個天干底下
  const head = mod(h - hourS, 12), lead = { 0: '戊', 10: '己', 8: '庚', 6: '辛', 4: '壬', 2: '癸' }[head];

  // 地盤：從第幾局的宮起，陽遁順排、陰遁逆排
  const earth = {}, at = {};
  [...'戊己庚辛壬癸丁丙乙'].forEach((s, i) => { const p = mod(ju - 1 + (yang ? i : -i), 9) + 1; earth[p] = s; at[s] = p; });

  // 天盤、九星、八神跟著值符轉到時干；八門跟著值使轉。中宮借用坤宮
  const outer = p => RING.indexOf(p === 5 ? 2 : p), home = at[lead];
  const target = outer(at[hourS ? STEM[hourS] : lead]), turn = mod(target - outer(home), 8);
  const gateTurn = mod(outer(mod(home - 1 + (yang ? hourS : -hourS), 9) + 1) - outer(home), 8);
  // 甲時而且旬首在中宮：九星、八神改從巽宮起
  const odd = hourS === 0 && home === 5, starTurn = odd ? mod(outer(4) - outer(2), 8) : turn, godFrom = odd ? outer(4) : target;
  const sky = {}, star = {}, gate = {}, god = {};
  RING.forEach((p, i) => {
    sky[RING[(i + turn) % 8]] = earth[p];
    star[RING[(i + starTurn) % 8]] = HOME_STAR[p];
    gate[RING[(i + gateTurn) % 8]] = HOME_GATE[p];
    god[RING[mod(godFrom + (yang ? i : -i), 8)]] = GODS[i];
  });

  // 紫白飛星：入中的星依日支和時辰決定
  const middle = mod((yang ? [1, 4, 7] : [9, 6, 3])[dayB % 3] - 1 + (yang ? h : -h), 9) + 1;
  const flyAt = p => mod(middle - 1 + p - 5, 9) + 1, five = BOARD.find(p => flyAt(p) === 5);

  // 整張盤的格局
  const whole = [];
  if (mod(hourS - dayS, 10) === 6) whole.push('五不遇時');
  if (['乙未', '丙戌', '丁丑'].includes(hour)) whole.push('三奇入墓');
  if (gateTurn === 0) whole.push('八門伏吟');
  if (gateTurn === 4) whole.push('八門反吟');
  if (starTurn === 0) whole.push('九星伏吟');
  if (starTurn === 4) whole.push('九星反吟');
  const still = turn === 0 && !(hourS === 0 && home === 4);
  if (still) whole.push('天地盤伏吟');
  const gateStuck = gateTurn === 0 || gateTurn === 4;

  const cells = BOARD.filter(p => p !== 5).map(p => {
    const hide = s => s === lead ? '甲' : s;
    const up = hourS ? hide(sky[p]) : sky[p], down = hide(earth[p]), pair = up + down;
    const g = gate[p], [godName, godLuck] = god[p], look = starLook(star[p], p, monthB);
    const patterns = PATTERNS.filter(([, , ok]) => ok({ up, down, pair, gate: g, god: godName, p, lead, hour, yearS: STEM[year % 10], monthS: STEM[monthS], dayS: STEM[dayS] }))
      .map(([name, luck]) => ({ name, luck }));

    // 干對的吉凶：有格局時跟著最後一個格局走（宮迫、時格不算）
    const ruler = patterns.filter(x => x.name !== '宮迫' && x.name !== '時格').pop();
    let color = ruler ? (ruler.luck === '吉' ? 'r' : 'b') : PAIR_COLOR[STEM.indexOf(up)][STEM.indexOf(down)];
    const dulled = still && color === 'r';
    if (dulled) color = 't';
    // 同一格滿六個格局時，第六個固定顯示青龍回首
    if (patterns.length >= 6) patterns[5] = { name: '青龍回首', luck: '吉' };

    const gc = GATE_COLOR[g][RING.indexOf(p)], fly = flyAt(p), arrow = five !== 5 && p === 10 - five;
    const score = GATE_SCORE[g][RING.indexOf(p)] + (godLuck === '吉' ? 8 : 0) + STAR_SCORE[look.state + look.luck] + PAIR_SCORE[color]
      + (fly === 5 || arrow ? -6 : 0) + (gateStuck ? -8 : 0);
    return {
      p, trigram: PLACE[p][0], dir: PLACE[p][1],
      pair, pairLuck: color === 'r' ? '吉' : color === '-' ? '' : '凶', pairColor: color === '-' ? 'k' : color, ruler: ruler && ruler.name, dulled,
      gate: g, gateLuck: gc === 'r' ? '吉' : '凶', gateColor: gc,
      star: star[p], starState: look.state, starLuck: look.luck, starColor: look.color,
      god: godName, godLuck, godColor: godLuck === '吉' ? 'r' : 'b',
      fly, arrow, flyColor: fly === 5 || arrow ? 'b' : 'k',
      patterns, score, best: GOOD_GATES.includes(g) && score > 60,
    };
  });
  return {
    pillars: [STEM[year % 10] + BRANCH[year % 12] + '年', STEM[monthS] + BRANCH[monthB] + '月', STEM[dayS] + BRANCH[dayB] + '日', hour + '時'],
    lunar, yang, ju, lonely: LONELY[head], whole, cells, middle: { stem: earth[5], fly: middle },
  };
}

return { chart, BRANCH, BOARD, GOOD_GATES };
})();
