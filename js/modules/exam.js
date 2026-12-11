/* ExamLoop business module: local question bank, timed papers, Leitner review.
   Flow: add questions by hand or generate from notes (Gemini BYOK) → build a timed
   paper → take it → score + explanations → Leitner review of misses (localStorage boxes).
   v1 is multiple-choice only; grading is instant. No servers, no accounts, no telemetry.
   Factory module contract: MODULE = { id, title, order, init(ctx), render(el) }. */
import { makeLimit } from './limit.js';

export const MODULE = {
  id: 'exam',
  title: 'Exam',
  order: 70,
  async init(ctx) {
    const api = makeExam(ctx.config, ctx);
    ctx.exam = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeExam(config, ctx) {
  const cfg = config || {};
  const manualLimit = makeLimit({ prefix: cfg.limitPrefix || 'examloop_manual_', max: cfg.manualMax || 20 });
  const aiLimit = (ctx && ctx.limit) || makeLimit({ prefix: 'examloop_ai_', max: 20 });
  const LEITNER_KEY = 'examloop_leitner';
  const BOX_DAYS = [1, 2, 4, 8, 15];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function nowIso() { return new Date().toISOString(); }

  async function listQuestions() {
    const rows = await ctx.db.getAll('questions');
    return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }
  async function listPapers() {
    const rows = await ctx.db.getAll('papers');
    return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  async function addQuestion(q) {
    if (!ctx.pro.isPro() && !manualLimit.canUse()) {
      return { ok: false, error: 'Question limit reached for this month (up to ' + manualLimit.max + ' hand-written). Pro removes the limit.' };
    }
    if (!q.q || !Array.isArray(q.options) || q.options.length < 2 || !q.answer) return { ok: false, error: 'Enter a question, at least two options, and the correct answer.' };
    manualLimit.recordUsage();
    const row = Object.assign({ q: q.q, options: q.options, answer: q.answer, topic: q.topic || 'General', level: Number(q.level) || 1, explanation: q.explanation || '', source: 'manual', createdAt: nowIso(), updatedAt: nowIso() });
    const id = await ctx.db.add('questions', row);
    return { ok: true, id };
  }

  async function removeQuestion(id) { return ctx.db.remove('questions', id); }

  /* Generate questions from notes. Returns { ok, data: [questions] } or { ok:false, error }. */
  async function generateQuestions(input, opts) {
    opts = opts || {};
    const text = String(input.text || '').trim();
    if (!text) return { ok: false, error: 'Paste some material first.' };
    if (opts.mock) {
      const arr = ((cfg.ai && cfg.ai.mock && cfg.ai.mock.questions) || []);
      if (!ctx.pro.isPro() && !aiLimit.canUse()) return { ok: false, error: 'AI limit reached for this month (up to ' + aiLimit.max + '). Pro removes the limit.' };
      aiLimit.recordUsage();
      const clean = normalize(arr);
      for (const q of clean) await ctx.db.add('questions', q);
      return { ok: true, data: clean };
    }
    if (!ctx.pro.isPro() && !aiLimit.canUse()) return { ok: false, error: 'AI limit reached for this month (up to ' + aiLimit.max + '). Pro removes the limit.' };
    const key = (ctx.settings && ctx.settings.getKey()) || '';
    const r = await ctx.gemini.extract(text, { apiKey: key, provider: 'gemini' });
    if (!r.ok) return r;
    const arr = (r.data && r.data.questions) || [];
    if (!Array.isArray(arr) || !arr.length) return { ok: false, error: 'Generation did not return questions. Try again.' };
    aiLimit.recordUsage();
    const clean = normalize(arr);
    for (const q of clean) await ctx.db.add('questions', q);
    return { ok: true, data: clean };
  }

  function normalize(arr) {
    return arr.filter((q) => q.q && Array.isArray(q.options) && q.options.length >= 2 && q.answer).map((q) => ({
      q: q.q, options: q.options.slice(0, 4), answer: q.answer, topic: q.topic || 'General', level: Number(q.level) || 2, explanation: q.explain || q.explanation || '', source: 'ai', createdAt: nowIso(), updatedAt: nowIso()
    }));
  }

  function makePaper({ topic, level, count, maxSec }) {
    return listQuestions().then((all) => {
      let pool = all.filter((q) => (!topic || q.topic === topic) && (!level || Number(q.level) === Number(level)));
      if (!pool.length) pool = all;
      const n = Math.min(Number(count) || 10, pool.length);
      if (!n) throw new Error('Add some questions first.');
      const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, n);
      return { questions: picked, maxSec: Number(maxSec) || 600 };
    });
  }

  async function savePaper({ title, topic, level, maxSec, count, answers }) {
    const paper = { title, topic, level, maxSec, count, answers, score: 0, total: answers.length, scorePct: 0, wrong: [], createdAt: nowIso() };
    return paper;
  }

  function grade(paper, answers) {
    const wrong = [];
    let score = 0;
    paper.questions.forEach((q, i) => {
      const a = answers[i];
      const ok = a === q.answer;
      if (ok) score += 1; else wrong.push({ q, given: a });
      leitner(q.id, ok);
    });
    const total = paper.questions.length;
    const pct = total ? Math.round((score / total) * 100) : 0;
    return { score, total, pct, wrong };
  }

  function leitner(qid, ok) {
    let box = readLeitner()[qid] || { box: 1, next: Date.now() };
    if (ok) box = { box: Math.min((box.box || 1) + 1, 5), next: Date.now() + (BOX_DAYS[(box.box || 1) - 1] || 1) * 86400000 };
    else box = { box: 1, next: Date.now() };
    const all = readLeitner(); all[qid] = box; saveLeitner(all);
  }
  function readLeitner() { try { return JSON.parse(window.localStorage.getItem(LEITNER_KEY) || '{}'); } catch (e) { return {}; } }
  function saveLeitner(o) { try { window.localStorage.setItem(LEITNER_KEY, JSON.stringify(o)); } catch (e) {} }
  async function dueQueue() {
    const all = readLeitner();
    const now = Date.now();
    const ids = Object.keys(all).filter((k) => all[k].next <= now);
    const bank = await listQuestions();
    return bank.filter((q) => ids.includes(String(q.id)));
  }

  function render(el) {
    el.innerHTML =
      '<div class="panel narrow">' +
        '<h2>Question bank and timed papers</h2>' +
        '<div class="row between"><p class="muted small" data-x="limits"></p>' +
        '<button class="ghost" data-x="upgrade">Upgrade to Pro ($24)</button></div>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>Add a question</h3>' +
        '<label><span>Question</span><input data-x="q" placeholder="What is X?" /></label>' +
        '<label><span>Options (one per line)</span><textarea data-x="opts" rows="3" placeholder="Option A&#10;Option B&#10;Option C&#10;Option D"></textarea></label>' +
        '<div class="grid2">' +
          '<label><span>Correct answer (exact text)</span><input data-x="ans" placeholder="Option B" /></label>' +
          '<label><span>Topic</span><input data-x="topic" placeholder="basics" /></label>' +
        '</div>' +
        '<div class="grid2">' +
          '<label><span>Difficulty (1-5)</span><input data-x="level" type="number" min="1" max="5" value="1" /></label>' +
          '<label><span>Explanation</span><input data-x="explain" placeholder="Why this is correct" /></label>' +
        '</div>' +
        '<button class="primary" data-x="addQ">Add question</button>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>Generate from notes (AI, optional)</h3>' +
        '<label><span>Material</span><textarea data-x="genText" rows="3" placeholder="Paste notes to make questions from"></textarea></label>' +
        '<div class="row"><button class="ghost" data-x="gen">Generate 4 questions</button>' +
        '<label class="inline"><input data-x="mock" type="checkbox" /> Mock (offline test)</label></div>' +
        '<p class="muted small" data-x="status"></p>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>Take a paper</h3>' +
        '<div class="grid2">' +
          '<label><span>Topic (blank = all)</span><input data-x="pTopic" placeholder="basics" /></label>' +
          '<label><span>Difficulty (0 = any)</span><input data-x="pLevel" type="number" min="0" max="5" value="0" /></label>' +
        '</div>' +
        '<div class="grid2">' +
          '<label><span>Questions</span><input data-x="pCount" type="number" min="1" max="50" value="5" /></label>' +
          '<label><span>Time limit (seconds)</span><input data-x="pMax" type="number" min="30" value="600" /></label>' +
        '</div>' +
        '<div class="row"><button class="primary" data-x="start">Start paper</button>' +
        '<button class="ghost" data-x="due">Review due misses</button></div>' +
        '<p class="muted small" data-x="paperStatus"></p>' +
      '</div>' +
      '<div class="panel narrow" data-x="paperBox" hidden></div>' +
      '<div class="panel narrow"><h3>Bank</h3><div data-x="bank"></div></div>' +
      '<div class="panel narrow"><h3>Papers</h3><div data-x="papers"></div></div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const upgradeBtn = el.querySelector('[data-x="upgrade"]');
    if (upgradeBtn) upgradeBtn.addEventListener('click', () => ctx.pro && ctx.pro.openCheckout());
    let active = null;
    let activeAnswers = [];
    let activeTimer = null;
    const renderLimits = () => {
      q('limits').textContent = 'Free limits this month — hand-written questions: ' + manualLimit.remaining() + '/' + manualLimit.max + ' · AI: ' + aiLimit.remaining() + '/' + aiLimit.max + '.';
    };
    const renderBank = async () => {
      const rows = await listQuestions();
      const box = q('bank');
      if (!rows.length) { box.innerHTML = '<p class="empty">No questions yet. Add or generate above.</p>'; return; }
      box.innerHTML = '<div class="table-wrap"><table class="mini"><thead><tr>' +
        '<th>Q</th><th>Topic</th><th>Lv</th><th></th></tr></thead><tbody>' +
        rows.map((r) => '<tr><td>' + esc(r.q.slice(0, 60)) + '</td><td>' + esc(r.topic) + '</td><td>' + esc(r.level) + '</td>' +
          '<td><button class="btn-inline danger" data-del="' + r.id + '">Delete</button></td></tr>').join('') +
        '</tbody></table></div>';
      box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        if (!confirm('Delete this question?')) return;
        await removeQuestion(Number(b.dataset.del)); renderBank();
      }));
    };
    const renderPapers = async () => {
      const rows = await listPapers();
      const box = q('papers');
      if (!rows.length) { box.innerHTML = '<p class="empty">No papers taken yet.</p>'; return; }
      box.innerHTML = '<div class="table-wrap"><table class="mini"><thead><tr>' +
        '<th>Title</th><th>Topic</th><th>Score</th><th>Time</th></tr></thead><tbody>' +
        rows.map((r) => '<tr><td>' + esc(r.title) + '</td><td>' + esc(r.topic) + '</td><td>' + esc(r.scorePct) + '%</td><td>' + esc(r.maxSec) + 's</td></tr>').join('') +
        '</tbody></table></div>';
    };

    const tick = () => {
      if (!active || active.done) return;
      active.left -= 1;
      if (active.left <= 0) { clearInterval(activeTimer); finish(); return; }
      q('paperStatus').textContent = 'Time left: ' + active.left + 's';
    };
    const start = async () => {
      try {
        const p = await makePaper({ topic: q('pTopic').value.trim(), level: Number(q('pLevel').value) || 0, count: Number(q('pCount').value) || 5, maxSec: Number(q('pMax').value) || 600 });
        active = { questions: p.questions, maxSec: p.maxSec, left: p.maxSec, title: q('pTopic').value.trim() || 'Mixed paper', topic: q('pTopic').value.trim() || 'Mixed', level: Number(q('pLevel').value) || 0, done: false };
        activeAnswers = [];
        q('paperBox').hidden = false;
        q('paperBox').innerHTML = '<h3>' + esc(active.title) + ' (' + active.questions.length + ' questions)</h3>' +
          active.questions.map((item, i) => '<div style="margin:10px 0;padding:10px;border:1px solid var(--line);border-radius:8px">' +
            '<p><strong>Q' + (i + 1) + '.</strong> ' + esc(item.q) + '</p>' +
            '<select data-a="' + i + '" style="max-width:280px"><option value="">— choose —</option>' +
            item.options.map((o) => '<option value="' + esc(o) + '">' + esc(o) + '</option>').join('') + '</select></div>').join('') +
          '<button class="primary" data-x="submit">Submit</button>';
        q('paperBox').querySelectorAll('[data-a]').forEach((s) => s.addEventListener('change', (e) => { activeAnswers[Number(e.target.dataset.a)] = e.target.value; }));
        q('paperBox').querySelector('[data-x="submit"]').addEventListener('click', finish);
        clearInterval(activeTimer); activeTimer = setInterval(tick, 1000);
        q('paperStatus').textContent = 'Time left: ' + active.left + 's';
      } catch (e) { q('paperStatus').textContent = e.message; }
    };
    const finish = async () => {
      clearInterval(activeTimer);
      if (!active || active.done) return;
      active.done = true;
      const g = grade(active, activeAnswers);
      const rec = { title: active.title, topic: active.topic, level: active.level, maxSec: active.maxSec, count: active.questions.length, score: g.score, total: g.total, scorePct: g.pct, wrong: g.wrong.map((w) => w.q.id), createdAt: nowIso() };
      await ctx.db.add('papers', rec);
      q('paperBox').innerHTML = '<h3>Result: ' + g.score + '/' + g.total + ' (' + g.pct + '%)</h3>' +
        (g.wrong.length ? '<p class="muted small">Review these (they are now in the Leitner queue):</p>' + g.wrong.map((w) =>
          '<div style="margin:8px 0;padding:8px;border:1px solid var(--line);border-radius:8px"><p>' + esc(w.q.q) + '</p>' +
          '<p class="muted small">You chose: ' + esc(w.given || '(none)') + ' · Correct: ' + esc(w.q.answer) + ' — ' + esc(w.q.explanation) + '</p></div>').join('') :
          '<p class="muted small">All correct. These move up a Leitner box.</p>') +
        '<p class="muted small" data-x="dueNote"></p>';
      q('paperStatus').textContent = 'Paper saved.';
      renderPapers();
    };

    q('addQ').addEventListener('click', async () => {
      const options = q('opts').value.split(/\n/).map((s) => s.trim()).filter(Boolean);
      const res = await addQuestion({ q: q('q').value.trim(), options, answer: q('ans').value.trim(), topic: q('topic').value.trim() || 'General', level: Number(q('level').value) || 1, explanation: q('explain').value.trim() });
      if (!res.ok) { q('status').textContent = res.error; return; }
      q('q').value = ''; q('opts').value = ''; q('ans').value = ''; q('explain').value = '';
      q('status').textContent = 'Question added.'; renderLimits(); renderBank();
    });
    q('gen').addEventListener('click', async () => {
      const mock = q('mock').checked;
      q('status').textContent = mock ? 'Generating (mock)...' : 'Generating…';
      const r = await generateQuestions({ text: q('genText').value }, { mock });
      if (!r.ok) { q('status').textContent = r.error; return; }
      q('status').textContent = 'Added ' + r.data.length + ' questions from your material.'; renderLimits(); renderBank();
    });
    q('start').addEventListener('click', start);
    q('due').addEventListener('click', async () => {
      const due = await dueQueue();
      q('paperStatus').textContent = due.length ? ('Due for review: ' + due.length + ' question(s). Take a paper (topic blank, all) to see them, or review in the bank.') : 'Nothing due for review right now.';
    });
    renderLimits(); renderBank(); renderPapers();
  }

  return { listQuestions, listPapers, addQuestion, removeQuestion, generateQuestions, makePaper, grade, dueQueue, render };
}
