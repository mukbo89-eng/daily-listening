(function () {
  const KEY = "daily-listening-v1";
  const { grade, pickNew, suggest, addDays, newCard, answerCard, dueCards, weekly, setProgress } = window.Logic;
  const byId = Object.fromEntries(TALKS.flatMap(t => t.lines).concat(SENTENCES).map(s => [s.id, s]));
  const REVIEW_MAX = 8, DEEP_MAX = 2, TALK_EVERY = 3;
  const app = document.getElementById("app");
  const LEVELS = { 1: "짧게", 2: "보통", 3: "길게" };
  const WHY = { unknown: "몰랐던 단어", sound: "아는데 안 들림" };

  // ---------- 저장 ----------
  const blank = () => ({ v: 1, settings: { count: 5, level: 1, changedOn: "", lastRaised: "" }, seen: {}, carry: [], cards: {}, talks: {}, days: {}, session: null });
  let state = load();
  let view = "home", saveFailed = false, graphLevel = null;

  function valid(s) {
    const c = s && s.settings;
    return !!c && s.v === 1 && c.count >= 1 && c.count <= 7 && !!LEVELS[c.level] &&
      !!s.seen && typeof s.seen === "object" && Array.isArray(s.carry) && !!s.days && typeof s.days === "object" &&
      Object.entries(s.days).every(([d, x]) => /^\d{4}-\d\d-\d\d$/.test(d) && Array.isArray(x.items) &&
        x.items.every(i => Array.isArray(i.missed) && Number.isFinite(i.total)));
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (valid(s)) return upgrade(s);
    } catch (e) { /* 저장된 것이 없거나 읽을 수 없음 */ }
    return blank();
  }
  // 이전 버전 기록에 새 항목을 채운다
  function upgrade(s) {
    if (!s.cards || typeof s.cards !== "object") {
      s.cards = {};
      const last = Object.keys(s.days).sort().pop();
      if (last) s.days[last].items.forEach(x => { s.cards[x.id] = newCard(s.cards[x.id], x, last); });
      if (s.settings.count === 2 && !s.settings.changedOn) s.settings.count = 5;
      const old = s.session;
      s.session = old && old.phase === "practice" && old.cur && ["write", "check"].includes(old.cur.step)
        ? { ...old, review: [], deep: [], di: 0, talk: null, busy: old.total === 1 } : null;
    }
    Object.keys(s.cards).forEach(id => { if (!byId[id] || !/^\d{4}-\d\d-\d\d$/.test(s.cards[id].due)) delete s.cards[id]; });
    if (!s.talks || typeof s.talks !== "object") s.talks = {};
    return s;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveFailed = false; }
    catch (e) { saveFailed = true; }
  }

  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = () => iso(new Date());
  const nice = d => { const [, m, x] = d.split("-"); return `${+m}월 ${+x}일`; };
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const itemsOf = d => (state.days[d] || { items: [] }).items;

  // ---------- 음성: 녹음이 없거나 실패하면 읽어주기 ----------
  // 아이폰은 눌러서 한 번 재생한 플레이어만 이어서 재생할 수 있어 하나를 계속 쓴다
  const player = new Audio();
  let playToken = 0;
  function stop() {
    playToken++;
    player.onended = player.onerror = null;
    player.pause();
    if (window.speechSynthesis) speechSynthesis.cancel();
    mark(false);
  }
  function mark(on) {
    document.querySelectorAll(".play").forEach(b => { b.classList.toggle("on", on); b.setAttribute("aria-label", on ? "처음부터 다시 듣기" : "듣기"); });
  }
  function play(ids, slow, onEnd) {
    stop();
    const token = playToken, live = () => token === playToken;
    mark(true);
    const next = k => {
      if (!live()) return;
      if (k === ids.length) { mark(false); if (onEnd) onEnd(); return; }
      let spoken = false;
      const after = () => { if (live()) setTimeout(next, k + 1 < ids.length ? 350 : 0, k + 1); };
      const speak = () => {
        if (spoken || !live()) return;
        spoken = true;
        if (!window.speechSynthesis) { mark(false); message("이 브라우저에서는 소리를 낼 수 없어요."); return; }
        const u = new SpeechSynthesisUtterance(byId[ids[k]].en);
        u.lang = "en-US"; u.rate = slow ? 0.65 : 0.95;
        u.onend = after;
        u.onerror = () => { if (live()) { mark(false); message("소리를 재생하지 못했어요. 다시 눌러 주세요."); } };
        speechSynthesis.speak(u);
      };
      player.onended = after;
      player.onerror = speak;
      player.src = audioFile(ids[k]);
      player.preservesPitch = true;
      player.defaultPlaybackRate = player.playbackRate = slow ? 0.7 : 1;
      player.play().catch(speak);
    };
    next(0);
  }
  function message(text) {
    const m = document.getElementById("msg");
    if (m) m.textContent = text;
  }

  // ---------- 하루 진행: 복습 -> 듣고 적기 -> 놓친 문장 깊게 -> (가끔) 짧은 대화 ----------
  function plan(total) {
    const day = today(), first = !itemsOf(day).length, busy = total === 1;
    const { ids, waiting } = first ? dueCards(state.cards, day, busy ? 3 : REVIEW_MAX) : { ids: [], waiting: 0 };
    const talked = Object.values(state.talks).sort().pop();
    const talk = first && !busy && Object.keys(state.days).length && (!talked || talked <= addDays(day, -TALK_EVERY))
      ? TALKS.find(t => !state.talks[t.id]) : null;
    // 대화가 있거나 복습이 밀린 날은 문장을 줄이되, 많아야 2문장까지만
    const sentences = Math.max(1, total - (talk ? 2 : Math.min(2, Math.ceil(waiting / 3))));
    return { day, review: ids, sentences, talk: talk ? talk.id : null };
  }
  function start(total) {
    const p = plan(total);
    state.session = {
      date: p.day, phase: "review", total: p.sentences, talk: p.talk, busy: total === 1,
      review: p.review.map(id => ({ id, mode: state.cards[id].mode })), ri: 0, queue: [], qi: 0, deep: [], di: 0, cur: null,
    };
    if (!p.review.length) buildQueue();
    save(); go("session");
  }
  function buildQueue() {
    const s = state.session;
    const again = state.carry.filter(id => byId[id]).slice(0, s.total);
    const used = [...s.review.map(r => r.id), ...state.carry, ...Object.keys(state.cards), ...itemsOf(s.date).map(x => x.id)].map(String);
    s.queue = again.map(id => ({ id, repeat: true }))
      .concat(pickNew(SENTENCES.filter(x => !used.includes(String(x.id))), state.seen, state.settings.level, s.total - again.length, [])
        .map(id => ({ id, repeat: !!state.seen[id] })));
    s.phase = "practice"; s.qi = 0; s.cur = fresh("write");
    if (!s.queue.length) startDeep();
  }
  const fresh = step => ({ step, answer: "", plays: 0, slow: 0, result: null, why: {}, heard: 0 });

  // 채점이 끝난 문장을 기록하고 복습 카드를 만든다
  function record(id, extra) {
    const s = state.session, c = s.cur, words = c.result.words;
    const item = {
      id, total: words.length, plays: c.plays, slow: c.slow, ...extra,
      missed: words.flatMap((w, i) => w.status === "miss" ? [{ w: Logic.clean(w.w), why: c.why[i] }] : []),
    };
    item.heard = !item.missed.length;
    (state.days[s.date] = state.days[s.date] || { items: [] }).items.push(item);
    state.seen[id] = s.date;
    state.carry = state.carry.filter(x => x !== id);
    state.cards[id] = newCard(state.cards[id], item, s.date);
    return item;
  }
  function nextSentence() {
    const s = state.session, q = s.queue[s.qi], item = record(q.id, { repeat: q.repeat });
    if (item.missed.length) s.deep.push({ id: q.id, missed: item.missed.map(m => m.w) });
    s.qi++;
    if (s.qi < s.queue.length) s.cur = fresh("write"); else startDeep();
  }
  function startDeep() {
    const s = state.session;
    s.deep = s.deep.sort((a, b) => b.missed.length - a.missed.length).slice(0, s.busy ? 1 : DEEP_MAX);
    s.phase = "deep"; s.di = 0; s.cur = fresh("speak");
    if (!s.deep.length) startTalk();
  }
  function endDeep(heard) {
    const s = state.session, id = s.deep[s.di].id;
    itemsOf(s.date).filter(x => x.id === id).forEach(x => { x.heard = heard; });
    if (state.cards[id]) state.cards[id].mode = heard ? "speak" : "listen";
    s.di++;
    if (s.di < s.deep.length) s.cur = fresh("speak"); else startTalk();
  }
  function startTalk() {
    const s = state.session;
    if (!s.talk || !talkOf(s)) { s.phase = "done"; s.cur = null; return; }
    s.phase = "talk"; s.cur = fresh("hear"); s.cur.pick = null;
    s.cur.order = [0, 1, 2].sort(() => Math.random() - 0.5);
  }
  const talkOf = s => TALKS.find(t => t.id === s.talk);

  // ---------- 화면 조각 ----------
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  const playerHtml = cls => `<div class="player ${cls}"><button class="play" data-do="play" aria-label="듣기">${ICON}</button><button class="slow" data-do="slow">느리게</button></div>`;
  const footer = html => `<div class="foot"><p id="msg" class="soft" role="status"></p>${html}</div>`;
  const page = (title, body) => `<div class="bar"><h1>${title}</h1><button class="link" data-go="home">홈으로</button></div><div class="main">${body}</div>`;

  function hints(sentence, missedWords) {
    if (!sentence.hints.length) return "";
    const hit = h => h[0].split(" ").some(w => missedWords.includes(Logic.clean(w)));
    const list = [...sentence.hints].sort((a, b) => hit(b) - hit(a));
    return `<div class="block"><h2>소리 힌트</h2>${list.map(h => `<p class="hint"><b lang="en">${esc(h[0])}</b><span>${esc(h[1])}</span><small>${esc(h[2])}</small></p>`).join("")}</div>`;
  }

  // ---------- 홈 ----------
  function home() {
    const day = today(), done = itemsOf(day).length, s = state.session;
    const open = s && s.date === day && s.phase !== "done";
    const now = new Date(), first = new Date(now);
    first.setDate(now.getDate() - now.getDay() - 7);
    const cells = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(first); d.setDate(first.getDate() + i);
      const k = iso(d), on = itemsOf(k).length;
      return `<span class="day ${on ? "on" : ""} ${k === day ? "today" : ""} ${k > day ? "later" : ""}" aria-label="${nice(k)}${on ? " 연습함" : ""}">${d.getDate()}</span>`;
    }).join("");
    const idea = !open && suggest(state.days, state.settings), p = plan(state.settings.count);
    const title = open ? "하던 연습이 있어요" : done ? `오늘 ${done}문장을 연습했어요` : `오늘은 ${p.sentences}문장이에요`;
    const more = [p.review.length ? `복습 ${p.review.length}문장` : "", p.talk ? "짧은 대화 1개" : ""].filter(Boolean).join(", ");
    return `<div class="bar"><span class="where">하루 듣기</span><span class="nav"><button class="link" data-go="log">기록</button><button class="link" data-go="settings">설정</button></span></div>
      <div class="main">
        <div class="block"><h1>${title}</h1>${more && !open && !done ? `<p>${more}도 함께 해요.</p>` : ""}</div>
        <div class="week">${["일", "월", "화", "수", "목", "금", "토"].map(x => `<span>${x}</span>`).join("")}${cells}</div>
        ${idea ? `<div class="note"><p>${idea.text}</p><div class="pair"><button class="btn" data-do="idea-no">그대로 할게요</button><button class="btn go" data-do="idea-yes">바꿀게요</button></div></div>` : ""}
      </div>
      ${footer(open ? '<button class="btn go" data-do="resume">이어서 하기</button>'
        : done ? '<button class="btn" data-do="one">1문장 더 하기</button>'
        : `<button class="btn go" data-do="start">시작</button>${state.settings.count > 1 ? '<button class="btn" data-do="one">바쁜 날이에요, 1문장만</button>' : ""}`)}`;
  }

  // ---------- 연습 ----------
  function session() {
    const s = state.session, c = s.cur;
    if (s.phase === "done") return doneView();
    const where = {
      review: () => `복습 ${s.ri + 1}/${s.review.length}`,
      practice: () => `문장 ${s.qi + 1}/${s.queue.length} · ${c.step === "write" ? "듣고 적기" : "정답 확인"}`,
      deep: () => `놓친 문장 ${s.di + 1}/${s.deep.length} · ${c.step === "speak" ? "따라 말하기" : "다시 듣기"}`,
      talk: () => "짧은 대화",
    }[s.phase]();
    const top = `<div class="bar"><span class="where">${where}</span><button class="link" data-go="home">나가기</button></div>`;
    if (s.phase === "review") return top + (s.review[s.ri].mode === "speak" ? reviewSpeak(s) : reviewListen(s));
    if (s.phase === "talk" && !["write", "check"].includes(c.step)) return top + talkView(talkOf(s), c);
    return top + { write, check, speak, again }[c.step](byId[currentId()], c);
  }

  function reviewListen(s) {
    const off = s.heardOnce ? "" : "disabled";
    return `<div class="main center"><h1>지난번에 놓친 문장이에요.<br>한 번 듣고 골라 주세요</h1>${playerHtml("big")}</div>
      ${footer(`<div class="pair"><button class="btn" data-do="review-no" ${off}>안 들려요</button><button class="btn go" data-do="review-yes" ${off}>들려요</button></div>`)}`;
  }
  function reviewSpeak(s) {
    const x = byId[s.review[s.ri].id], words = (state.cards[x.id] || { words: [] }).words;
    if (!s.shown) return `<div class="main"><p class="soft">이 말을 영어로 소리 내어 말해 보세요.</p><h1>${esc(x.ko)}</h1></div>
      ${footer('<button class="btn go" data-do="reveal">녹음으로 확인하기</button>')}`;
    return `<div class="main"><h1>${esc(x.ko)}</h1>${playerHtml("small")}
      <p class="en" lang="en">${esc(x.en)}</p>
      ${words.length ? `<p>몰랐던 단어: <strong lang="en">${words.map(esc).join(", ")}</strong></p>` : ""}
      <p class="soft">똑같지 않아도 뜻이 통하면 말한 거예요. 녹음을 한 번 따라 말하고 넘어가세요.</p></div>
      ${footer('<div class="pair"><button class="btn" data-do="review-no">막혔어요</button><button class="btn go" data-do="review-yes">말했어요</button></div>')}`;
  }

  function write(x, c) {
    return `<div class="main">${state.session.phase === "talk" ? "<h1>방금 대화에 나온 문장이에요</h1>" : ""}${playerHtml("")}
      <p id="tip" class="soft">${tip(c)}</p>
      <textarea class="write" id="answer" lang="en" aria-label="들은 문장" placeholder="들은 대로 영어로 적어요" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">${esc(c.answer)}</textarea>
      <button class="tool" data-do="blank">안 들린 곳에 ___ 넣기</button></div>
      ${footer(`<button class="btn go" data-do="check" ${c.plays ? "" : "disabled"}>정답 보기</button>`)}`;
  }
  const tip = c => c.plays >= 3 ? "세 번 들었어요. 안 들리는 곳은 빈칸으로 두고 넘어가도 괜찮아요."
    : "어떤 뜻인지 먼저 떠올린 다음 적어 보세요.";

  const marked = c => c.result.words.map((w, i) => w.status === "ok" ? esc(w.w)
    : `<button class="${w.status}" data-do="flip" data-i="${i}" aria-label="${esc(w.w)}, ${w.status === "miss" ? "놓침, 누르면 맞음으로 바꾸기" : "맞음, 누르면 놓침으로 바꾸기"}">${esc(w.w)}</button>`).join(" ");
  const missedIn = c => c.result.words.map((w, i) => ({ ...w, i })).filter(w => w.status === "miss");

  function check(x, c) {
    const missed = missedIn(c), left = missed.filter(w => !c.why[w.i]).length;
    const mine = c.result.raw.map((r, i) => c.result.extra.includes(i) && /[a-z0-9]/i.test(r) ? `<s>${esc(r)}</s>` : esc(r)).join(" ");
    return `<div class="main">${playerHtml("small")}
      <div class="block"><p class="en" lang="en">${marked(c)}</p><p>${esc(x.ko)}</p></div>
      ${c.result.words.some(w => w.status !== "ok") ? '<p class="soft">채점이 다르면 단어를 눌러 바꿀 수 있어요. 점선은 철자만 달라 맞은 것으로 본 단어예요.</p>' : ""}
      <div class="block"><h2>내가 적은 문장</h2>${mine ? `<p class="mine" lang="en">${mine}</p>` : '<p class="soft">적지 않았어요</p>'}</div>
      ${missed.length ? `<div class="block"><h2>왜 놓쳤나요?</h2>${missed.length > 2 && left ? '<button class="tool" data-do="why-rest">나머지는 모두 아는데 안 들림</button>' : ""}<ul class="why">${missed.map(w => `<li><b lang="en">${esc(w.w.replace(/[.,?!]+$/, ""))}</b><span class="seg">${Object.keys(WHY).map(k => `<button data-do="why" data-i="${w.i}" data-k="${k}" aria-pressed="${c.why[w.i] === k}">${WHY[k]}</button>`).join("")}</span></li>`).join("")}</ul></div>` : "<p><strong>모두 들으셨어요.</strong></p>"}
      ${hints(x, missed.map(w => Logic.clean(w.w)))}</div>
      ${footer(`<button class="btn go" data-do="next" ${left ? "disabled" : ""}>${left ? `놓친 이유를 골라 주세요 (${left}개 남음)` : "다음으로"}</button>`)}`;
  }

  function speak(x) {
    const { missed } = state.session.deep[state.session.di];
    const text = x.en.split(" ").map(w => missed.includes(Logic.clean(w)) ? `<span class="miss">${esc(w)}</span>` : esc(w)).join(" ");
    return `<div class="main">${playerHtml("")}
      <div class="block"><p class="en" lang="en">${text}</p><p>${esc(x.ko)}</p></div>
      <p>듣고 바로 소리와 리듬을 흉내 내 보세요. 두세 번이면 충분해요.</p>
      ${hints(x, missed)}</div>
      ${footer('<button class="btn go" data-do="to-again">글자 없이 다시 듣기</button>')}`;
  }

  function again(x, c) {
    const off = c.heard ? "" : "disabled";
    return `<div class="main center"><h1>이제 들리나요?</h1>${playerHtml("big")}</div>
      ${footer(`<div class="pair"><button class="btn" data-do="end-no" ${off}>아직이에요</button><button class="btn go" data-do="end-yes" ${off}>이제 들려요</button></div>`)}`;
  }

  // ---------- 짧은 대화 ----------
  function talkView(t, c) {
    if (c.step === "hear") return `<div class="main center"><h1>두 사람의 대화예요.<br>무슨 상황인지 들어 보세요</h1>${playerHtml("big")}</div>
      ${footer(`<button class="btn go" data-do="talk-ask" ${c.heard ? "" : "disabled"}>문제 풀기</button>`)}`;
    if (c.step === "ask") {
      const picked = c.pick !== null;
      return `<div class="main">${playerHtml("small")}<h1>${esc(t.ask)}</h1>
        <div class="options">${c.order.map(i => `<button class="btn ${picked && i === 0 ? "right" : picked && i === c.pick ? "wrong" : ""}" data-do="talk-pick" data-i="${i}" ${picked ? "disabled" : ""}>${esc(t.options[i])}${picked && i === 0 ? " (정답)" : picked && i === c.pick ? " (내 답)" : ""}</button>`).join("")}</div>
        ${picked ? `<p>${c.pick === 0 ? "맞아요." : "괜찮아요. 뒤에서 대본을 보며 다시 들을 수 있어요."}</p>` : ""}</div>
        ${footer(`<button class="btn go" data-do="talk-write" ${picked ? "" : "disabled"}>한 문장 받아쓰기</button>`)}`;
    }
    return `<div class="main">${playerHtml("small")}<p class="soft">대본을 보며 다시 들어 보세요. 한 줄을 누르면 그 줄만 나와요.</p>
      <ul class="script">${t.lines.map((l, i) => `<li class="${i % 2 ? "b" : "a"}"><button data-do="line" data-id="${l.id}"><span class="en" lang="en">${esc(l.en)}</span><span class="soft">${esc(l.ko)}</span></button></li>`).join("")}</ul></div>
      ${footer('<button class="btn go" data-do="talk-end">마치기</button>')}`;
  }

  function doneView() {
    const list = itemsOf(state.session.date), missed = list.flatMap(x => x.missed);
    const sound = missed.filter(m => m.why === "sound").length;
    return `<div class="bar"><span class="where">${nice(state.session.date)}</span></div>
      <div class="main"><h1>오늘 연습을 마쳤어요</h1>
      <p>${list.length}문장을 듣고 ${missed.length ? `단어 ${missed.length}개를 놓쳤어요. 그중 ${sound}개는 아는데 안 들린 단어예요.` : "모든 단어를 들었어요."}</p>
      <p>다 들린 문장은 내일 한국어 뜻을 보고 영어로 말해 봐요.${missed.length ? " 많이 놓쳤거나 모르는 단어가 있던 문장은 간격을 두고 몇 번 더 나와요." : ""}</p></div>
      ${footer('<button class="btn go" data-go="home">홈으로</button>')}`;
  }

  // ---------- 기록 ----------
  function log() {
    const days = Object.keys(state.days).filter(d => itemsOf(d).length).sort().reverse();
    if (!days.length) return page("기록", "<p>아직 기록이 없어요. 첫 문장을 연습하면 여기에 쌓여요.</p>");
    const all = days.flatMap(itemsOf), missed = all.flatMap(x => x.missed);
    const sound = missed.filter(m => m.why === "sound").length, unknown = missed.length - sound;
    const pct = missed.length ? Math.round(sound / missed.length * 100) : 0;
    const verdict = missed.length < 20 ? "놓친 단어가 20개쯤 쌓이면 어느 쪽이 원인인지 알려드릴게요."
      : pct >= 60 ? "아는 단어인데 소리가 달라서 놓치는 경우가 더 많아요. 따라 말하기에 시간을 더 써 보세요."
      : pct <= 40 ? "모르는 단어라서 놓치는 경우가 더 많아요. 난이도를 낮추거나 단어를 먼저 익혀 보세요."
      : "두 가지 원인이 비슷해요.";
    const count = {};
    missed.filter(m => m.why === "sound").forEach(m => count[m.w] = (count[m.w] || 0) + 1);
    const often = Object.entries(count).filter(e => e[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return page("기록", `<p>${days.length}일 동안 ${all.length}문장을 연습했어요.</p>
      ${graph()}
      ${setsView()}
      ${missed.length ? `<div class="block"><h2>놓친 이유</h2><div class="ratio" aria-hidden="true">${sound ? `<i class="a" style="flex:${sound}"></i>` : ""}${unknown ? `<i class="b" style="flex:${unknown}"></i>` : ""}</div>
        <div class="legend"><span><i class="a"></i>아는데 안 들림 ${sound}개</span><span><i class="b"></i>몰랐던 단어 ${unknown}개</span></div><p class="soft">${verdict}</p></div>` : ""}
      ${often.length ? `<div class="block"><h2>자주 안 들리는 단어</h2><p lang="en">${often.map(([w, n]) => `${esc(w)} (${n})`).join(", ")}</p></div>` : ""}
      ${days.slice(0, 14).map(d => `<div class="block"><h2>${nice(d)}</h2><ul class="rows">${itemsOf(d).map(x => `<li><span class="en" lang="en">${esc(byId[x.id] ? byId[x.id].en : "지워진 문장")}</span><span class="soft">${x.missed.length ? "놓친 단어: " + x.missed.map(m => esc(m.w)).join(", ") : "모두 들었어요"}</span></li>`).join("")}</ul></div>`).join("")}
      ${days.length > 14 ? '<p class="soft">문장 목록은 최근 14일만 보여요. 전체 기록은 저장돼 있어요.</p>' : ""}`);
  }

  function setsView() {
    return `<div class="block"><h2>문장 묶음</h2><ul class="rows">${setProgress(SETS, SENTENCES, state.seen, state.days).map(x => `<li>
      <span class="setname"><strong>${esc(x.name)}</strong><span>${x.done}/${x.total}문장</span></span>
      <span class="meter" aria-hidden="true"><i style="width:${x.done / x.total * 100}%"></i></span>
      <span class="soft">${x.rate === null ? "아직 시작하지 않았어요" : `처음 들을 때 놓친 단어 ${Math.round(x.rate * 100)}%`}</span>
      <span class="soft">${x.done < x.total ? `남은 문장: ${x.left.map((n, i) => `${LEVELS[i + 1]} ${n}개`).join(", ")}` : "모두 들어봤어요"}</span></li>`).join("")}</ul></div>`;
  }

  // 처음 들은 문장에서 놓친 비율, 주별
  function graph() {
    const level = graphLevel || state.settings.level;
    const w = weekly(state.days, id => byId[id] && byId[id].level, level).slice(-8);
    const seg = `<span class="seg">${[1, 2, 3].map(l => `<button data-do="graph" data-v="${l}" aria-pressed="${l === level}">${LEVELS[l]}</button>`).join("")}</span>`;
    const head = `<div class="block"><h2>처음 들은 문장에서 놓친 단어 비율</h2>${seg}`;
    if (w.length < 2) return `${head}<p class="soft">이 길이의 문장을 두 주 이상 연습하면 변화를 그래프로 보여드려요.${w.length ? ` 이번까지는 ${Math.round(w[0].rate * 100)}%예요.` : ""}</p></div>`;
    const t = d => Date.parse(d), t0 = t(w[0].start), span = t(w[w.length - 1].start) - t0;
    const x = p => 40 + (t(p.start) - t0) / span * 262, y = p => 132 - p.rate * 112;
    const short = d => `${+d.slice(5, 7)}/${+d.slice(8)}`, pct = p => Math.round(p.rate * 100) + "%";
    const tell = p => `${nice(p.start)}부터 한 주: ${p.count}문장, ${pct(p)}`;
    const last = w[w.length - 1];
    return `${head}<svg class="graph" viewBox="0 0 335 160" role="group" aria-label="주별로 놓친 비율">
        ${[0, 50, 100].map(v => `<line x1="40" x2="310" y1="${132 - v * 1.12}" y2="${132 - v * 1.12}"/><text x="32" y="${136 - v * 1.12}" text-anchor="end">${v}%</text>`).join("")}
        <polyline points="${w.map(p => `${x(p)},${y(p)}`).join(" ")}"/>
        ${w.map((p, i) => `<g tabindex="0" role="img" aria-label="${tell(p)}" data-tell="${tell(p)}"><circle class="hit" cx="${x(p)}" cy="${y(p)}" r="18"/><circle class="dot" cx="${x(p)}" cy="${y(p)}" r="5"/></g>${i === 0 || i === w.length - 1 ? `<text x="${x(p)}" y="154" text-anchor="middle">${short(p.start)}</text>` : ""}`).join("")}
        <text class="now" x="${x(last)}" y="${y(last) - 12}" text-anchor="middle">${pct(last)}</text></svg>
      <p id="tell" class="soft" role="status">${tell(last)}</p>
      <details><summary>표로 보기</summary><table>${w.map(p => `<tr><td>${nice(p.start)}부터</td><td>${p.count}문장</td><td>${pct(p)}</td></tr>`).join("")}</table></details>
      <p class="soft">선이 내려가면 잘 들리고 있다는 뜻이에요. 4주쯤 지나도 그대로면 방식을 바꿔 볼 때예요.</p></div>`;
  }

  // ---------- 설정 ----------
  function settings() {
    const { count, level } = state.settings;
    return page("설정", `<div>
      <div class="field"><span>하루 문장 수</span><span class="step"><button data-do="count" data-v="-1" aria-label="줄이기" ${count <= 1 ? "disabled" : ""}>−</button><output>${count}개</output><button data-do="count" data-v="1" aria-label="늘리기" ${count >= 7 ? "disabled" : ""}>+</button></span></div>
      <div class="field"><span>문장 길이</span><span class="seg">${[1, 2, 3].map(l => `<button data-do="level" data-v="${l}" aria-pressed="${l === level}">${LEVELS[l]}</button>`).join("")}</span></div>
      <p class="soft">짧게는 5~7단어, 보통은 8~9단어, 길게는 10~12단어예요. 바꾼 내용은 다음에 시작할 때 적용돼요. 대화가 있거나 복습이 밀린 날은 1~2문장 줄어요.</p></div>
      <div class="block"><h2>기록 백업</h2><p class="soft">기록은 이 기기의 브라우저에만 저장돼요. 가끔 파일로 내보내 두세요.</p>
        <div class="pair"><button class="btn" data-do="export">내보내기</button><button class="btn" data-do="import">가져오기</button></div>
        <input type="file" id="file" accept="application/json,.json" hidden><p id="msg" class="soft" role="status"></p></div>
      <div class="block"><h2>문장과 녹음 출처</h2>${CREDITS.map(c => `<p class="soft"><a href="${c.url}" target="_blank" rel="noopener">${c.name}</a>, ${c.by} (<a href="${c.licenseUrl}" target="_blank" rel="noopener">${c.license}</a>). ${c.note}</p>`).join("")}<p class="soft">한국어 뜻과 소리 힌트는 따로 붙였어요.</p></div>`);
  }

  // ---------- 그리기와 동작 ----------
  function render() {
    app.innerHTML = { home, session, log, settings }[view]();
    if (saveFailed) message("기록을 저장하지 못했어요. 브라우저 저장 공간이나 비공개 모드를 확인해 주세요.");
  }
  function go(next) { stop(); view = next; render(); scrollTo(0, 0); }
  function currentId() {
    const s = state.session;
    return { review: () => s.review[s.ri].id, practice: () => s.queue[s.qi].id, deep: () => s.deep[s.di].id, talk: () => talkOf(s).target }[s.phase]();
  }
  function change(key, value) {
    state.settings.lastRaised = value > state.settings[key] ? key : "";
    state.settings[key] = value; state.settings.changedOn = today();
  }

  function listen(slow) {
    const s = state.session, c = s.cur;
    if (c && c.step === "write") {
      c.plays++; if (slow) c.slow++;
      document.getElementById("tip").textContent = tip(c);
      document.querySelector("[data-do=check]").disabled = false;
      save();
    }
    const whole = s.phase === "talk" && ["hear", "ask", "script"].includes(c.step);
    play(whole ? talkOf(s).lines.map(l => l.id) : [currentId()], slow, () => {
      if (s.phase === "review" && s.review[s.ri].mode === "listen") s.heardOnce = true;
      else if (c && ["again", "hear"].includes(c.step)) c.heard = 1;
      else return;
      document.querySelectorAll(".foot .btn").forEach(b => b.disabled = false);
      save();
    });
  }
  function review(ok) {
    const s = state.session, { id, mode } = s.review[s.ri];
    if (mode === "listen" && !ok) {
      // 다시 받아쓰면 record()가 새 카드를 만든다
      if (!state.carry.includes(byId[id].id)) state.carry.push(byId[id].id);
      delete state.cards[id];
    } else {
      const card = answerCard(state.cards[id], ok, s.date);
      if (card) state.cards[id] = card; else delete state.cards[id];
    }
    s.ri++; s.heardOnce = false; s.shown = false;
    if (s.ri >= s.review.length) buildQueue();
  }
  const step = name => { state.session.cur.step = name; save(); go("session"); };

  const actions = {
    start: () => start(state.settings.count),
    one: () => start(1),
    resume: () => go("session"),
    "idea-yes": () => { const i = suggest(state.days, state.settings); change(i.key, i.value); save(); render(); },
    "idea-no": () => { state.settings.changedOn = today(); save(); render(); },
    play: () => listen(false),
    slow: () => listen(true),
    "review-yes": () => { review(true); save(); go("session"); },
    "review-no": () => { review(false); save(); go("session"); },
    blank: () => {
      const t = document.getElementById("answer"), a = t.selectionStart;
      const before = a && !/\s/.test(t.value[a - 1]) ? " " : "";
      t.setRangeText(before + "___ ", a, t.selectionEnd, "end");
      t.focus(); state.session.cur.answer = t.value; save();
    },
    check: () => { const c = state.session.cur; c.result = grade(byId[currentId()], c.answer); c.step = "check"; save(); go("session"); },
    flip: b => {
      const c = state.session.cur, w = c.result.words[b.dataset.i];
      w.status = w.status === "miss" ? "typo" : "miss";
      delete c.why[b.dataset.i]; save(); render();
    },
    why: b => { state.session.cur.why[b.dataset.i] = b.dataset.k; save(); render(); },
    "why-rest": () => { const c = state.session.cur; missedIn(c).forEach(w => { c.why[w.i] = c.why[w.i] || "sound"; }); save(); render(); },
    next: () => {
      const s = state.session;
      if (s.phase === "practice") nextSentence();
      else { record(talkOf(s).target, { repeat: false, talk: true }); s.cur.step = "script"; }
      save(); go("session");
    },
    reveal: () => { state.session.shown = true; save(); go("session"); listen(false); },
    "to-again": () => step("again"),
    "end-yes": () => { endDeep(true); save(); go("session"); },
    "end-no": () => { endDeep(false); save(); go("session"); },
    "talk-ask": () => step("ask"),
    "talk-pick": b => { state.session.cur.pick = Number(b.dataset.i); save(); render(); },
    "talk-write": () => { state.session.cur = { ...fresh("write"), pick: state.session.cur.pick }; save(); go("session"); },
    line: b => play([b.dataset.id], false),
    "talk-end": () => { const s = state.session; state.talks[s.talk] = s.date; s.phase = "done"; s.cur = null; save(); go("session"); },
    graph: b => { graphLevel = Number(b.dataset.v); render(); },
    count: b => { change("count", state.settings.count + Number(b.dataset.v)); save(); render(); },
    level: b => { change("level", Number(b.dataset.v)); save(); render(); },
    export: () => {
      const file = new File([JSON.stringify(state, null, 1)], `하루듣기-기록-${today()}.json`, { type: "application/json" });
      // 휴대폰에서는 공유 창으로 저장할 곳을 고른다. 지원하지 않으면 내려받기
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).catch(e => { if (e.name !== "AbortError") message("내보내지 못했어요. 다시 눌러 주세요."); });
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    import: () => document.getElementById("file").click(),
  };

  app.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.go) go(b.dataset.go);
    else if (b.dataset.do) actions[b.dataset.do](b);
  });
  ["click", "focusin", "pointerover"].forEach(type => app.addEventListener(type, e => {
    const g = e.target.closest("[data-tell]");
    if (g) document.getElementById("tell").textContent = g.dataset.tell;
  }));
  app.addEventListener("input", e => {
    if (e.target.id === "answer") { state.session.cur.answer = e.target.value; save(); }
  });
  app.addEventListener("change", async e => {
    if (e.target.id !== "file" || !e.target.files[0]) return;
    let next = null;
    try { next = JSON.parse(await e.target.files[0].text()); } catch (err) { /* 아래에서 안내 */ }
    e.target.value = "";
    if (!valid(next)) return message("이 앱에서 내보낸 기록 파일이 아니에요.");
    if (!confirm("지금 기록을 지우고 이 파일의 기록으로 바꿀까요?")) return;
    state = upgrade(next); state.session = null; save(); render(); message("기록을 가져왔어요.");
  });
  // 밤을 넘겨 켜 둔 화면은 날짜가 바뀌면 홈을 새로 그린다
  document.addEventListener("visibilitychange", () => { if (!document.hidden && view === "home") render(); });

  // 저장 공간이 부족해도 기록을 지우지 말아 달라고 브라우저에 요청한다
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  render();
})();
