// 화면과 상관없는 계산: 채점, 문장 고르기, 난이도 제안
(function () {
  const clean = s => s.toLowerCase().replace(/[‘’`´]/g, "'").replace(/[^a-z0-9']/g, "").replace(/^'+|'+$/g, "");
  const LONG = { "i'm": "i am", "i'll": "i will", "we're": "we are", "it's": "it is", "that's": "that is", "there's": "there is", "haven't": "have not", "don't": "do not", "doesn't": "does not", "let's": "let us" };
  const SHORT = { "going to": "gonna", "want to": "wanna", "have to": "hafta" };

  const NUMBERS = { 0: "zero", 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten", 11: "eleven", 12: "twelve", 14: "fourteen", 60: "sixty" };
  const FILLER = /^(u+h+|u+m+|a+h+|hm+)$/;

  function distance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }

  // 정답 단어와 쓴 단어: "ok" | "typo" | null
  function compare(target, typed, accept) {
    if (typed === target || typed === target.replace(/'/g, "") || (accept || []).includes(typed)) return "ok";
    const limit = target.length >= 8 ? 2 : target.length >= 5 ? 1 : 0;
    return limit && typed[0] === target[0] && distance(target, typed) <= limit ? "typo" : null;
  }

  function grade(sentence, answer) {
    const words = sentence.en.split(/\s+/), t = words.map(clean);
    const raw = answer.split(/\s+/).filter(Boolean);
    const typed = raw.map((r, i) => ({ i, w: clean(r) })).filter(x => x.w);
    const u = typed.map(x => NUMBERS[x.w] || x.w), n = t.length, m = u.length;
    const best = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
    const move = Array.from({ length: n + 1 }, () => Array(m + 1).fill(null));
    for (let i = n; i >= 0; i--) for (let j = m; j >= 0; j--) {
      if (i === n && j === m) continue;
      const opts = [];
      if (i < n && j < m) {
        const c = compare(t[i], u[j], (sentence.accept || {})[t[i]]);
        if (c) opts.push([1, 1, c === "ok" ? 1 : 0.9, c]);
      }
      if (i < n && j + 1 < m && (LONG[t[i]] === u[j] + " " + u[j + 1] || t[i] === u[j] + u[j + 1])) opts.push([1, 2, 1, "ok"]);
      if (i + 1 < n && j < m && SHORT[t[i] + " " + t[i + 1]] === u[j]) opts.push([2, 1, 2, "ok"]);
      if (i < n) opts.push([1, 0, 0, FILLER.test(t[i]) ? "ok" : "miss"]);
      if (j < m) opts.push([0, 1, 0, "extra"]);
      best[i][j] = -1;
      for (const o of opts) {
        const s = o[2] + best[i + o[0]][j + o[1]];
        if (s > best[i][j]) { best[i][j] = s; move[i][j] = o; }
      }
    }
    const status = [], extra = [];
    for (let i = 0, j = 0; i < n || j < m;) {
      const [di, dj, , kind] = move[i][j];
      if (kind === "extra") extra.push(typed[j].i);
      else for (let k = 0; k < di; k++) status.push(kind);
      i += di; j += dj;
    }
    return { words: words.map((w, i) => ({ w, status: status[i] })), raw, extra };
  }

  // 자료가 한쪽으로 몰리지 않게 섞되, 언제 계산해도 같은 순서
  const mix = id => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };

  const setOf = s => s.set || 1;

  // 고른 길이가 먼저, 같은 길이 안에서는 앞 묶음부터
  function pickNew(all, seen, level, n, exclude) {
    const free = all.filter(s => !exclude.includes(s.id));
    const fresh = free.filter(s => !seen[s.id])
      .sort((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level) || a.level - b.level || setOf(a) - setOf(b) || mix(a.id) - mix(b.id));
    const old = free.filter(s => seen[s.id]).sort((a, b) => seen[a.id] < seen[b.id] ? -1 : 1);
    return fresh.concat(old).slice(0, Math.max(0, n)).map(s => s.id);
  }

  // ---------- 간격 복습 ----------
  // 카드: { stage, due, mode: "listen" | "speak", keep: 간격 복습 대상, words: 몰랐던 단어 }
  // 모두 다음 날 한 번 나온다. 두 단어 이상 놓쳤거나 모르는 단어가 있던 문장(keep)은 3일, 7일, 21일 뒤에도 나온다
  const GAPS = [1, 3, 7, 21];
  const addDays = (day, n) => {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  };
  function newCard(old, item, day) {
    const words = item.missed.filter(m => m.why === "unknown").map(m => m.w);
    return {
      stage: 0, due: addDays(day, GAPS[0]), mode: item.heard ? "speak" : "listen",
      keep: item.missed.length > 1 || words.length > 0 || !!(old && old.keep),
      words: [...new Set([...((old && old.words) || []), ...words])],
    };
  }
  // 복습 결과를 반영한 카드. null이면 복습 끝
  function answerCard(card, ok, day) {
    if (!ok) return { ...card, keep: true, mode: "speak", due: addDays(day, 1) };
    const stage = card.stage + 1;
    return card.keep && stage < GAPS.length ? { ...card, stage, mode: "speak", due: addDays(day, GAPS[stage]) } : null;
  }
  // 오늘 복습할 것. keep이 먼저, 한 번에 cap개까지. 나머지는 사흘 지나면 뺀다
  function dueCards(cards, day, cap) {
    const due = Object.keys(cards).filter(id => cards[id].due <= day)
      .filter(id => cards[id].keep || cards[id].due >= addDays(day, -3))
      .sort((a, b) => cards[b].keep - cards[a].keep || (cards[a].due < cards[b].due ? -1 : cards[a].due > cards[b].due ? 1 : 0));
    return { ids: due.slice(0, cap), waiting: due.slice(cap).filter(id => cards[id].keep).length };
  }

  // ---------- 변화 ----------
  const isFresh = x => !x.repeat && !x.talk;
  // 일요일에 시작하는 주마다, 처음 들은 문장에서 놓친 비율
  function weekly(days, levelOf, level) {
    const weeks = {};
    Object.keys(days).forEach(d => {
      const [y, m, x] = d.split("-").map(Number);
      const start = addDays(d, -new Date(Date.UTC(y, m - 1, x)).getUTCDay());
      days[d].items.filter(i => isFresh(i) && levelOf(i.id) === level).forEach(i => (weeks[start] = weeks[start] || []).push(i));
    });
    return Object.keys(weeks).sort().map(start => ({ start, count: weeks[start].length, rate: missRate(weeks[start]) }));
  }

  const missRate = items => {
    const total = items.reduce((a, x) => a + x.total, 0);
    return total ? items.reduce((a, x) => a + x.missed.length, 0) / total : 0;
  };

  // 최근 5일(처음 듣는 문장만)을 보고 한 번에 하나만 바꾸자고 제안
  function suggest(days, settings) {
    const recent = Object.keys(days).sort()
      .filter(d => d > (settings.changedOn || "") && days[d].items.some(isFresh)).slice(-5);
    if (recent.length < 5) return null;
    const rate = missRate(recent.flatMap(d => days[d].items.filter(isFresh)));
    const { count, level } = settings;
    if (rate <= 0.1) {
      const countFirst = count < 7 && (settings.lastRaised !== "count" || level === 3);
      if (countFirst) return { key: "count", value: count + 1, text: "최근 5일 동안 거의 다 들으셨어요. 하루 문장을 " + (count + 1) + "개로 늘려볼까요?" };
      if (level < 3) return { key: "level", value: level + 1, text: "최근 5일 동안 거의 다 들으셨어요. 더 긴 문장으로 올려볼까요?" };
    }
    if (rate >= 0.5) {
      if (level > 1) return { key: "level", value: level - 1, text: "최근 5일은 절반 넘게 놓치셨어요. 더 짧은 문장으로 바꿔볼까요?" };
      if (count > 1) return { key: "count", value: count - 1, text: "최근 5일은 절반 넘게 놓치셨어요. 문장을 하나 줄이고 더 천천히 들어볼까요?" };
    }
    return null;
  }

  // 묶음별로 들어본 문장 수, 길이별로 남은 수, 처음 들을 때 놓친 비율
  function setProgress(sets, all, seen, days) {
    const items = Object.values(days).flatMap(d => d.items).filter(isFresh);
    return sets.map(({ id, name }) => {
      const mine = all.filter(s => setOf(s) === id), ids = new Set(mine.map(s => String(s.id)));
      const first = items.filter(x => ids.has(String(x.id)));
      return {
        name, total: mine.length, done: mine.filter(s => seen[s.id]).length,
        left: [1, 2, 3].map(l => mine.filter(s => s.level === l && !seen[s.id]).length),
        rate: first.length ? missRate(first) : null,
      };
    }).filter(x => x.total);
  }

  window.Logic = { setProgress, clean, grade, pickNew, suggest, missRate, addDays, newCard, answerCard, dueCards, weekly };
})();
