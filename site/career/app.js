'use strict';
// OBM Career Center V1.1. No analytics, no third-party scripts, no personal data sent anywhere.
const $ = (id) => document.getElementById(id);
const make = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const safeUrl = (v) => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; } };
function anchor(label, url, newTab = true) {
  const a = make('a', '', label);
  a.href = safeUrl(url) || '#';
  if (newTab) { a.target = '_blank'; a.rel = 'noopener noreferrer'; a.append(make('span', 'sr-only', ' (opens in a new tab)')); }
  return a;
}
function button(label, fn, cls = 'button ghost') { const b = make('button', cls, label); b.type = 'button'; b.onclick = fn; return b; }

// ---- Application tracker (this device only) -------------------------------------------
const STATES = ['Saved', 'Applied', 'Interview', 'Offer', 'Closed'];
let tracking = [];
try {
  const parsed = JSON.parse(localStorage.getItem('obm-career-tracker-v1') || '[]');
  if (Array.isArray(parsed)) tracking = parsed.filter((x) => x && typeof x.title === 'string' && typeof x.employer === 'string' && STATES.includes(x.state));
} catch { /* storage unavailable or damaged: start empty */ }
function persist() { try { localStorage.setItem('obm-career-tracker-v1', JSON.stringify(tracking)); return true; } catch { return false; } }
function addTrack(title, employer, url, sourceId) {
  if (tracking.some((x) => (sourceId && x.sourceId === sourceId) || (x.title.toLowerCase() === title.toLowerCase() && x.employer.toLowerCase() === employer.toLowerCase()))) {
    $('tracker-status').textContent = 'This opportunity is already in your tracker.';
    return false;
  }
  tracking.unshift({ id: crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random(), title, employer, url: safeUrl(url) || '', sourceId: sourceId || '', state: 'Saved' });
  $('tracker-status').textContent = persist() ? 'Opportunity saved on this device.' : 'Added for this session; browser storage unavailable.';
  renderTracker();
  return true;
}
function renderTracker() {
  const list = $('tracker-list');
  list.replaceChildren();
  if (!tracking.length) { list.append(make('div', 'empty', 'No saved opportunities yet. Add one manually or save an opening from JobFinder.')); return; }
  tracking.forEach((x) => {
    const row = make('div', 'tracker-row'), info = make('div');
    info.append(make('strong', '', x.title), make('p', '', x.employer));
    if (safeUrl(x.url)) info.append(anchor('Open listing', x.url));
    const sel = make('select');
    sel.setAttribute('aria-label', 'Status for ' + x.title);
    STATES.forEach((s) => { const opt = make('option', '', s); opt.value = s; sel.append(opt); });
    sel.value = x.state;
    sel.onchange = () => { x.state = sel.value; $('tracker-status').textContent = persist() ? 'Status updated.' : 'Status changed for this session only.'; };
    const remove = button('Remove', () => { tracking = tracking.filter((t) => t.id !== x.id); persist(); renderTracker(); $('tracker-status').textContent = 'Removed.'; });
    remove.setAttribute('aria-label', 'Remove ' + x.title);
    row.append(info, sel, remove);
    list.append(row);
  });
}
$('tracker-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('t-title').value.trim(), employer = $('t-employer').value.trim(), raw = $('t-url').value.trim();
  if (!title || !employer) return;
  if (raw && !safeUrl(raw)) { $('tracker-status').textContent = 'Enter a valid HTTPS link.'; return; }
  if (addTrack(title, employer, raw)) e.target.reset();
});
$('clear-tracker').onclick = () => {
  if (confirm('Remove all saved opportunities from this device?')) { tracking = []; persist(); renderTracker(); $('tracker-status').textContent = 'Tracker cleared.'; }
};

// ---- Portals (links only; not job listings) ---------------------------------------------
function renderPortals() {
  const filter = $('portal-filter').value;
  const list = PORTALS.filter((p) => !filter || filter === p.group);
  $('portals').replaceChildren(...list.map((p) => {
    const card = make('article', 'card');
    card.append(make('span', 'tag portal', 'Portal · ' + p.kind), make('h3', '', p.title), make('p', '', p.description));
    const bottom = make('div', 'bottom');
    bottom.append(anchor('Visit official source', p.url));
    card.append(bottom);
    return card;
  }));
}
$('portal-filter').onchange = renderPortals;

// ---- JobFinder: live openings from approved sources ---------------------------------------
let page = 1, lastQuery = null, requestId = 0, controller = null;
function formatSalary(job) {
  if (!job.salaryMin && !job.salaryMax) return 'Pay: see listing';
  const f = (v) => { const n = Number(v); return Number.isFinite(n) && v !== '' ? '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : ''; };
  const a = f(job.salaryMin), b = f(job.salaryMax);
  return [a && b && a !== b ? a + ' – ' + b : a || b, job.salaryInterval].filter(Boolean).join(' ') || 'Pay: see listing';
}
function reportListingLink(job) {
  if (!REPORT_EMAIL) return null; // no report address configured yet
  const subject = 'Report a listing: ' + job.title;
  const body = 'Source: ' + (job.source ? job.source.name : '') + '\nEmployer: ' + job.employer + '\nLink: ' + job.url + '\n\nWhat looks wrong:\n';
  const a = make('a', '', 'Report a problem');
  a.href = 'mailto:' + REPORT_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  return a;
}
function renderJobs(jobs) {
  const note = $('report-note');
  note.hidden = !(REPORT_EMAIL && jobs.length);
  note.textContent = REPORT_EMAIL ? 'See something wrong with a listing? Tap "Report a problem" or email ' + REPORT_EMAIL + ' from any email app.' : '';
  $('job-results').replaceChildren(...jobs.map((j) => {
    const card = make('article', 'card');
    const src = j.source ? j.source.name : 'Source';
    card.append(make('span', 'tag opening', 'Opening · ' + src), make('h3', '', j.title), make('p', '', j.employer + ' · ' + j.location));
    if (j.remote === 'remote-filter') card.append(make('p', '', 'Matched the remote-work filter'));
    card.append(make('p', '', formatSalary(j)), make('p', '', j.schedule || 'Schedule: see listing'));
    card.append(make('p', '', j.postedDate ? 'Posted ' + j.postedDate : 'Posted date: see listing'));
    card.append(make('p', j.flags && j.flags.includes('closing-soon') ? 'warn-text' : '', j.closeDate ? 'Closes ' + j.closeDate + (j.flags && j.flags.includes('closing-soon') ? ' · closing soon' : '') : 'Closing date: not confirmed. Check the listing.'));
    if (j.alsoListedBy && j.alsoListedBy.length) card.append(make('p', '', 'Also listed by ' + j.alsoListedBy.map((s) => s.name).join(', ')));
    const row = make('div', 'bottom');
    row.append(anchor('View & apply', j.url));
    const save = button('Save', () => { if (addTrack(j.title, j.employer, j.url, j.id)) { save.textContent = 'Saved'; } });
    save.setAttribute('aria-label', 'Save ' + j.title + ' to my applications');
    const report = reportListingLink(j);
    row.append(save);
    if (report) row.append(report);
    card.append(row);
    return card;
  }));
}
function describeSources(providers) {
  const names = { ok: 'searched', not_configured: 'not connected', error: 'did not respond', rate_limited: 'busy', budget_exhausted: 'busy' };
  return 'Sources: ' + providers.map((p) => p.name + ' (' + (names[p.status] || p.status) + ')').join(', ') + '.';
}
async function searchJobs(nextPage = 1) {
  if (!lastQuery) return;
  const current = ++requestId;
  if (controller) controller.abort();
  controller = new AbortController();
  page = nextPage;
  $('job-status').textContent = 'Searching…';
  $('job-results').replaceChildren();
  $('pagination').hidden = true;
  try {
    const params = new URLSearchParams({ ...lastQuery, page: String(page) });
    const resp = await fetch('/.netlify/functions/jobs?' + params, { signal: controller.signal });
    const data = await resp.json();
    if (current !== requestId) return;
    if (Array.isArray(data.providers)) { $('job-sources').textContent = describeSources(data.providers); $('job-sources').hidden = false; }
    if (!resp.ok || !data.configured) { $('job-status').textContent = data.message || 'Live search unavailable. Use the official job portals below.'; return; }
    renderJobs(data.jobs);
    $('job-status').textContent = data.jobs.length
      ? data.jobs.length + ' open listing(s) shown on this page · ' + data.total.toLocaleString() + ' total from the source before our date and safety screening. Confirm details on the source.'
      : 'No open listings on this page after screening. Try another search.';
    $('pagination').hidden = data.total <= data.pageSize;
    $('page-number').textContent = 'Page ' + page;
    $('prev-page').disabled = page <= 1;
    $('next-page').disabled = page * data.pageSize >= data.total;
  } catch (err) {
    if (current !== requestId) return;
    $('job-status').textContent = 'Live search is unavailable here. Use the official portals below.';
  }
}
$('job-form').addEventListener('submit', (e) => {
  e.preventDefault();
  lastQuery = { keyword: $('job-keyword').value.trim(), location: $('job-location').value.trim(), remote: $('job-remote').value };
  searchJobs(1);
});
$('prev-page').onclick = () => searchJobs(Math.max(1, page - 1));
$('next-page').onclick = () => searchJobs(page + 1);

// ---- CareerMatch: paths plus free courses from the OBM University catalog snapshot -------
let learningMap = null, learningMapTried = false;
async function loadLearningMap() {
  if (learningMapTried) return learningMap;
  learningMapTried = true;
  try {
    const r = await fetch('learning-map.json');
    if (r.ok) {
      const data = await r.json();
      if (data && data.paths && typeof data.paths === 'object') learningMap = data;
    }
  } catch { /* offline or missing: fall back to topic suggestions */ }
  return learningMap;
}
function matchPaths(selected) {
  return PATHS.map((p) => ({ ...p, overlap: p.skills.filter((s) => selected.includes(s)) }))
    .filter((p) => p.overlap.length)
    .sort((a, b) => b.overlap.length - a.overlap.length || a.title.localeCompare(b.title))
    .slice(0, 6);
}
SKILLS.forEach((s) => {
  const label = make('label', 'skill'), check = make('input');
  check.type = 'checkbox'; check.value = s;
  label.append(check, make('span', '', s));
  $('skills').append(label);
});
function courseList(path, map) {
  const courses = map && map.paths && Array.isArray(map.paths[path.title]) ? map.paths[path.title] : [];
  const wrap = make('div', 'courses');
  if (!courses.length) { wrap.append(make('p', '', 'Search learning topics: ' + path.topics.join(', '))); return wrap; }
  wrap.append(make('h4', 'small-h', 'Free courses to start'));
  const ul = make('ul', 'plain');
  courses.forEach((c) => {
    if (!safeUrl(c.url)) return;
    const li = make('li');
    li.append(anchor(c.title, c.url));
    li.append(make('span', 'course-meta', c.provider + (c.time ? ' · ' + c.time : '') + ' · ' + (c.credentialNote || 'Certificate cost not confirmed')));
    ul.append(li);
  });
  wrap.append(ul);
  return wrap;
}
$('match-button').onclick = async () => {
  const selected = [...$('skills').querySelectorAll('input:checked')].map((e) => e.value);
  const matches = matchPaths(selected);
  $('match-status').textContent = selected.length ? matches.length + ' suggested paths based on shared skills. Explore requirements before applying.' : 'Choose at least one skill or interest.';
  if (!selected.length) { $('match-results').replaceChildren(); $('course-note').hidden = true; return; }
  const map = await loadLearningMap();
  $('match-results').replaceChildren(...matches.map((p) => {
    const card = make('article', 'card');
    card.append(make('span', 'tag', p.overlap.length + ' shared interest(s)'), make('h3', '', p.title), make('p', '', 'Matched: ' + p.overlap.join(', ')), courseList(p, map), make('p', '', p.note));
    const row = make('div', 'bottom');
    row.append(anchor('Browse all free courses', 'https://obmworld.org/#courses'), button('Find jobs', () => { $('job-keyword').value = p.keyword; location.hash = 'jobs'; $('job-keyword').focus(); }));
    card.append(row);
    return card;
  }));
  if (map) {
    $('course-note').textContent = 'Course links come from a read-only snapshot of the OBM University catalog' + (map.builtOn ? ' (built ' + map.builtOn + ')' : '') + '. Courses are taught by their providers, not by OBM. Learning is free; certificate or badge costs are set by each provider and are shown with each course. Check the provider before you start.';
    $('course-note').hidden = false;
  } else {
    $('course-note').textContent = 'Course suggestions are unavailable right now. Use the topics above and browse the free catalog at OBM University.';
    $('course-note').hidden = false;
  }
};
$('match-reset').onclick = () => {
  $('skills').querySelectorAll('input').forEach((e) => { e.checked = false; });
  $('match-results').replaceChildren();
  $('course-note').hidden = true;
  $('match-status').textContent = 'Select one or more skills to get suggestions.';
};

// ---- CareerReady: résumé ------------------------------------------------------------------
const SECTION_HEADS = [['PROFESSIONAL SUMMARY', 'summary'], ['EXPERIENCE', 'exp'], ['EDUCATION & TRAINING', 'edu'], ['SKILLS', 'skills']];
function resumeModel(v) {
  return {
    name: v.name,
    contact: [v.email, v.phone].filter(Boolean).join(' | '),
    role: v.role,
    sections: SECTION_HEADS.map(([head, key]) => ({ head, body: (v[key] || '').trim() })).filter((s) => s.body),
  };
}
function resumeText(m) {
  const top = [m.name.toUpperCase(), m.contact, m.role].filter(Boolean).join('\n');
  return [top, ...m.sections.map((s) => s.head + '\n' + s.body)].join('\n\n') + '\n';
}
const buildResume = (v) => resumeText(resumeModel(v));
function renderResume(el, m) {
  el.replaceChildren();
  el.append(make('h4', 'r-name', m.name));
  if (m.contact) el.append(make('p', 'r-contact', m.contact));
  el.append(make('p', 'r-role', m.role));
  m.sections.forEach((s) => {
    el.append(make('h5', '', s.head));
    let list = null;
    s.body.split(/\r?\n/).forEach((line) => {
      const t = line.trim();
      if (!t) { list = null; return; }
      const bullet = t.match(/^[-•*]\s+(.*)$/);
      if (bullet) { if (!list) { list = make('ul'); el.append(list); } list.append(make('li', '', bullet[1])); }
      else { list = null; el.append(make('p', '', t)); }
    });
  });
}
const SENSITIVE = [
  [/\b\d{3}-\d{2}-\d{4}\b/, 'Looks like a Social Security number. Remove it.'],
  [/\b(social security|ssn)\b/i, 'Mentions a Social Security number. Employers do not need it on a résumé.'],
  [/\b(date of birth|dob|born on)\b/i, 'Mentions a birth date. Remove it; it is not needed.'],
  [/\b(driver'?s licen[sc]e number|passport number|bank account|routing number|account number)\b/i, 'Mentions an ID or bank number. Remove it.'],
];
function resumeWarnings(v) {
  const out = [], all = Object.values(v).join('\n');
  SENSITIVE.forEach(([re, msg]) => { if (re.test(all)) out.push({ level: 'high', text: msg }); });
  if (!v.email && !v.phone) out.push({ level: 'info', text: 'Add an email or phone number so employers can reach you.' });
  if (!v.exp.trim()) out.push({ level: 'info', text: 'Add experience, volunteer work or projects. Start each point with a dash (-).' });
  if (!v.summary.trim()) out.push({ level: 'info', text: 'A short summary helps employers see your goal quickly.' });
  return out;
}
let resume = '';
$('resume-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const values = Object.fromEntries(['name', 'email', 'phone', 'role', 'summary', 'exp', 'edu', 'skills'].map((k) => [k, $('r-' + k).value.trim()]));
  if (!values.name || !values.role) return;
  const model = resumeModel(values);
  resume = resumeText(model);
  renderResume($('resume-preview'), model);
  $('resume-preview').hidden = false;
  $('resume-help').hidden = true;
  $('resume-actions').hidden = false;
  const warnings = resumeWarnings(values);
  $('resume-warnings').replaceChildren(...warnings.map((w) => make('li', w.level === 'high' ? 'warn-high' : '', (w.level === 'high' ? 'Privacy: ' : 'Tip: ') + w.text)));
  $('resume-warnings').hidden = !warnings.length;
});
$('resume-clear').onclick = () => {
  $('resume-form').reset();
  resume = '';
  $('resume-preview').replaceChildren();
  $('resume-preview').hidden = true;
  $('resume-warnings').replaceChildren();
  $('resume-warnings').hidden = true;
  $('resume-help').hidden = false;
  $('resume-actions').hidden = true;
};
$('download-resume').onclick = () => {
  if (!resume) return;
  const url = URL.createObjectURL(new Blob([resume], { type: 'text/plain;charset=utf-8' }));
  const a = make('a');
  a.href = url; a.download = 'OBM-resume.txt';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('print-resume').onclick = () => { if (resume) window.print(); };

// ---- CareerReady: interview practice (no AI, nothing saved) ---------------------------------
let questionIndex = 0;
function showQuestion() {
  const set = INTERVIEWS[$('interview-topic').value];
  const q = set[questionIndex];
  $('question-count').textContent = 'QUESTION ' + (questionIndex + 1) + ' OF ' + set.length;
  $('question').textContent = q[0];
  $('hint').textContent = q[1];
  $('hint').hidden = true;
  $('hint-button').textContent = 'Show tips';
  $('hint-button').setAttribute('aria-expanded', 'false');
  $('answer').value = '';
  updateCount();
}
function updateCount() {
  const n = $('answer').value.trim() ? $('answer').value.trim().split(/\s+/).length : 0;
  $('answer-count').textContent = n + (n === 1 ? ' word.' : ' words.') + ' Aim for 60 to 120 words, about a minute out loud.';
}
$('answer').addEventListener('input', updateCount);
$('hint-button').onclick = () => {
  $('hint').hidden = !$('hint').hidden;
  $('hint-button').textContent = $('hint').hidden ? 'Show tips' : 'Hide tips';
  $('hint-button').setAttribute('aria-expanded', String(!$('hint').hidden));
};
$('interview-topic').onchange = () => { questionIndex = 0; showQuestion(); };
$('next-question').onclick = () => { questionIndex = (questionIndex + 1) % INTERVIEWS[$('interview-topic').value].length; showQuestion(); };

// ---- Safety: offer checker and reporting (nothing stored or sent) ---------------------------
function renderFraud() {
  const box = $('fraud-flags');
  FRAUD_FLAGS.forEach((f) => {
    const label = make('label', 'skill'), check = make('input');
    check.type = 'checkbox'; check.value = f.id;
    label.append(check, make('span', '', f.text));
    check.addEventListener('change', evaluateFraud);
    box.append(label);
  });
  REPORT_LINKS.forEach((l) => { const li = make('li'); li.append(anchor(l.label, l.url)); $('report-links').append(li); });
}
function fraudVerdict(ids) {
  const chosen = FRAUD_FLAGS.filter((f) => ids.includes(f.id));
  const high = chosen.filter((f) => f.level === 'high').length, medium = chosen.length - high;
  if (high) return { level: 'high', text: 'Stop. This matches a common job scam. Do not send money, codes, bank details or ID. Do not reply. Report it using the links below.' };
  if (medium >= 2) return { level: 'medium', text: 'Several warning signs. Do not share personal information. Find the employer yourself and contact them using details you looked up independently.' };
  if (medium === 1) return { level: 'medium', text: 'One warning sign. Verify the employer through its official website before you go further.' };
  return { level: 'none', text: 'No warning signs ticked. Still confirm the employer through its official site and apply only there.' };
}
function evaluateFraud() {
  const ids = [...$('fraud-flags').querySelectorAll('input:checked')].map((e) => e.value);
  const v = fraudVerdict(ids);
  $('fraud-result').textContent = v.text;
  $('fraud-result').className = 'fraud-result ' + v.level;
}

renderPortals();
renderTracker();
showQuestion();
renderFraud();
