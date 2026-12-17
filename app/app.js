// Fonira on your phone. The AI, the chats and the robot all live on the phone; there is no server.
import { LIB, BRAINS, persona, HELLO, BYE, BOASTS, readyMade, command, pictureTopic, followUp, Sentences, speakable, memory, isGreek } from './logic.js';

const $ = id => document.getElementById(id), root = $('app'), body = document.body;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('fonira.' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('fonira.' + k, JSON.stringify(v)); } catch { toast("Your phone's storage is full, so this chat won't be saved."); } };
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pick = a => a[Math.floor(Math.random() * a.length)];

const set = Object.assign({ voice: true, lang: 'en-US', brain: '', mode: 'talk' }, load('settings', {}));
let chats = load('chats', []), chat = null, doom = false, state = 'idle', turn = 0, engine = null, engineBusy = null, basic = false, brainState = 'none';

// ── little helpers ──
let toastT; function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 5000); }
function setState(s) { state = s; $('mic').classList.toggle('on', s === 'listening'); const busy = s === 'thinking' || s === 'speaking'; $('stop').hidden = !busy; $('send').classList.toggle('halt', busy); $('send').setAttribute('aria-label', busy ? 'Stop' : 'Send'); $('send').innerHTML = busy ? '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M5 12 20 5l-5 15-3.5-6.5z"/></svg>'; status(); }
function status(t) {
  $('status').textContent = t ?? { listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking' }[state] ?? (brainState === 'loading' ? 'Waking up' : brainState === 'none' ? 'No brain yet. Open settings to get one.' : set.mode === 'talk' ? 'Tap or hold the button and talk' : '');
}
const overlays = ['chats', 'settings', 'setup']; let back;
function open(id) { overlays.forEach(o => { const on = o === id; $(o).classList.toggle('open', on); $(o).inert = !on; }); root.inert = !!id; $('shade').hidden = !id; if (id) { back ??= document.activeElement; $(id).querySelector('button,input')?.focus({ preventScroll: true }); } else { back?.focus?.({ preventScroll: true }); back = null; } }

// ── chats ──
const store = () => { chats = chats.filter(c => c.messages.length || c === chat).slice(0, 60); save('chats', chats.filter(c => c.messages.length)); };
function newChat() { if (chat && !chat.messages.length) return; halt(); chat = { id: Date.now().toString(36), title: 'New chat', messages: [] }; chats.unshift(chat); draw(); }
function drawChats() {
  $('chatList').replaceChildren(...chats.filter(c => c.messages.length).map(c => {
    const row = document.createElement('div'), a = document.createElement('button'), d = document.createElement('button'); row.className = 'chat' + (c === chat ? ' on' : '');
    a.textContent = c.title; a.onclick = () => { halt(); chat = c; draw(); open(); }; d.className = 'del'; d.textContent = 'Delete';
    d.onclick = () => { if (!d.classList.contains('sure')) { d.classList.add('sure'); d.textContent = 'Sure?'; return; } if (c === chat) halt(); chats = chats.filter(x => x !== c); if (c === chat) { chat = null; newChat(); } store(); drawChats(); };
    row.append(a, d); return row; }));
}
const IDEAS = ['How fast is a cheetah?', 'Tell me about black holes', 'Open YouTube'];
function draw() {
  $('msgs').replaceChildren(...chat.messages.map(bubble));
  if (!chat.messages.length) { const d = document.createElement('div'); d.className = 'ideas'; d.append(...IDEAS.map(t => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => ask(t); return b; })); $('msgs').append(d); }
  bottom(true);
}
const near = () => $('msgs').scrollHeight - $('msgs').scrollTop - $('msgs').clientHeight < 90;
function bottom(force) { if (force || near()) $('msgs').scrollTop = $('msgs').scrollHeight; }
function bubble(m) { const e = document.createElement('div'); e.className = 'm ' + m.role; fill(e, m); return e; }
function fill(e, m) {
  e.replaceChildren(); e.classList.toggle('wait', !m.text && !!m.live);
  if (!m.text && m.live) { e.append(...[1, 2, 3].map(() => document.createElement('i'))); return; }
  m.text.split('```').forEach((part, i) => {
    if (i % 2 === 0) { if (part.trim()) e.append(part.replace(/\*+(?=\S)([^*\n]+)\*+/g, '$1').replace(/^#+ /gm, '').replace(/^\n+|\n+$/g, '')); return; }
    const pre = document.createElement('pre'), code = part.replace(/^\w*\n/, ''); pre.textContent = code; e.append(pre);
    if (!m.live) { const b = document.createElement('button'); b.className = 'act'; b.textContent = 'Copy code'; b.onclick = () => navigator.clipboard.writeText(code).then(() => toast('Copied.'), () => toast("Couldn't copy that.")); e.append(b); } });
  const links = [m.link, m.offer && { label: `See pictures of ${m.offer}`, url: command('yes', m.offer).link.url }].filter(Boolean);
  if (links.length) { const d = document.createElement('div'); d.className = 'acts'; d.append(...links.map(l => { const a = document.createElement('a'); a.className = 'act'; a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = l.label; return a; })); e.append(d); }
}

// ── asking ──
function halt() { turn++; hush(); if (engineBusy) engine?.interruptGenerate(); const m = chat?.messages.at(-1); if (m?.live) { delete m.live; if (!m.text) chat.messages.pop(); store(); draw(); } if (state !== 'listening') setState('idle'); }
async function ask(text) {
  text = text.trim(); if (!text) return; halt(); const me = turn, here = chat, offer = chat.messages.at(-1)?.offer || '';
  if (!chat.messages.length) $('msgs').replaceChildren();
  if (!chat.messages.some(m => m.role === 'user')) { chat.title = text.length > 34 ? text.slice(0, 33) + '…' : text; }
  const q = { role: 'user', text }, a = { role: 'assistant', text: '', live: true }, box = bubble(a); chat.messages.push(q, a);
  chats = [chat, ...chats.filter(c => c !== chat)]; $('msgs').append(bubble(q), box); bottom(true);
  const finish = () => { delete a.live; fill(box, a); bottom(); store(); if (me === turn && !talking()) setState('idle'); };
  const done = command(text, offer) || readyMade(text, doom), villain = doom;
  if (done) { Object.assign(a, done); if (done.link && !done.manual && navigator.userActivation?.isActive) window.open(done.link.url, '_blank', 'noopener'); say(done.text); return finish(); }
  setState('thinking');
  if (brainState === 'loading') { status('Waking up, one moment'); await loading; if (me !== turn) return; }
  if (!engine) { a.text = 'I need a brain before I can answer that. Press the button below to get one, it is free.'; finish(); const b = document.createElement('button'); b.className = 'act'; b.textContent = 'Get a brain'; b.onclick = showSetup; const d = document.createElement('div'); d.className = 'acts'; d.append(b); box.append(d); say(a.text); return; }
  const cut = new Sentences();
  try {
    await engineBusy; if (me !== turn) return; status();
    if (villain) { a.text = pick(BOASTS) + ' '; say(a.text); fill(box, a); }
    const job = (async () => {
      const stream = await engine.chat.completions.create({ stream: true, temperature: villain ? .15 : .25, top_p: .9, max_tokens: 280, messages: [{ role: 'system', content: persona(villain) }, ...memory(here.messages.slice(0, -1))] });
      for await (const c of stream) { const p = c.choices[0]?.delta?.content; if (!p || me !== turn) continue; a.text += /\s$/.test(a.text) ? p.trimStart() : p; fill(box, a); bottom(); cut.add(p).forEach(say); } })();
    engineBusy = job.catch(() => {}).finally(() => engineBusy = null); await job;
    if (me !== turn) return;
    if (!a.text.trim()) a.text = "Sorry, I lost my words. Can you ask that again?";
    const topic = pictureTopic(text), more = followUp(text, a.text.trim(), topic, villain); let extra = ''; if (more) extra = ' ' + more; a.text = a.text.trim() + extra; cut.add(extra, true).forEach(say);
    if (topic && !a.text.includes('```')) { a.offer = topic; if (!isGreek(topic)) say(`Want to see pictures of ${topic}?`); }
    finish();
  } catch (err) {
    console.error(err); if (me !== turn) return; engine = null; brainState = 'none'; a.text = a.text || 'My brain stopped working. Your phone may be low on memory. Close some apps and open me again, or pick a lighter brain in settings.'; finish();
  }
}

// ── the brain ──
let loading = null, worker = null;
async function canThink() { if (!navigator.gpu) return false; const ad = await navigator.gpu.requestAdapter().catch(() => null); if (!ad) return false; basic = !ad.features.has('shader-f16'); return true; }
const modelOf = k => basic ? BRAINS[k].basic : BRAINS[k].id, sizeOf = k => basic ? BRAINS[k].basicMb : BRAINS[k].mb;
function wake(key, onProgress) {
  brainState = 'loading'; status();
  loading = (async () => {
    let lock; try {
      if (!await canThink()) throw new Error('no-gpu');
      const { CreateWebWorkerMLCEngine } = await import(LIB); lock = await navigator.wakeLock?.request('screen').catch(() => null);
      worker?.terminate(); worker = new Worker('worker.js', { type: 'module' }); const broke = new Promise((_, no) => worker.onerror = e => no(new Error(e.message || 'worker')));
      const e = await Promise.race([broke, CreateWebWorkerMLCEngine(worker, modelOf(key), { initProgressCallback: r => { if (r.progress >= 1 || /shader|from cache/i.test(r.text)) save('waking', key); onProgress?.(r); } })]);
      await e.chat.completions.create({ max_tokens: 2, messages: [{ role: 'system', content: persona(false) }, { role: 'user', content: 'Hi' }] });      // the first thought is slow, so have it now
      engine = e; brainState = 'ready'; set.brain = key; save('settings', set); navigator.storage?.persist?.();
    } catch (err) { console.error(err); worker?.terminate(); worker = null; engine = null; brainState = 'none'; throw err; }
    finally { localStorage.removeItem('fonira.waking'); lock?.release?.(); if (state === 'idle') status(); }
  })(); loading.catch(() => {}); const l = loading; return l; }
addEventListener('pagehide', () => localStorage.removeItem('fonira.waking'));

let choice = 'standard';
function drawBrains() {
  $('brains').replaceChildren(...Object.entries(BRAINS).map(([k, b]) => { const l = document.createElement('label'); l.className = 'brain'; const i = Object.assign(document.createElement('input'), { type: 'radio', name: 'brain', value: k, checked: k === choice }); i.onchange = () => { choice = k; label(); };
    const n = document.createElement('b'), s = document.createElement('em'), p = document.createElement('span'); n.textContent = b.name; s.textContent = sizeOf(k) + ' MB'; p.textContent = b.about; l.append(i, n, s, p); return l; })); label(); }
function label() { $('download').textContent = `Download ${BRAINS[choice].name} (${sizeOf(choice)} MB)`; }
function note(t) { $('setupNote').textContent = t || ''; $('setupNote').hidden = !t; }
async function showSetup() {
  choice = set.brain || (navigator.deviceMemory && navigator.deviceMemory <= 4 ? 'light' : 'standard'); const ok = await canThink(); drawBrains(); $('download').disabled = !ok; $('progress').hidden = true;
  if (!ok) note(iOS ? "This iPhone can't run Fonira's brain yet. Update to iOS 26 or newer, then open this page in Safari." : "This browser can't run Fonira's brain. Use the newest Chrome, on Android 12 or newer.");
  $('installTip').textContent = installed ? '' : iOS ? 'To add Fonira to your home screen, press Share in Safari, then Add to Home Screen.' : ''; open('setup');
}
$('download').onclick = async () => {
  note(); halt(); $('download').disabled = true; $('download').textContent = 'Downloading'; $('progress').hidden = false; $('brains').inert = true; $('progressText').textContent = 'Starting the download'; $('bar').style.transform = 'scaleX(0)';
  try {
    await wake(choice, r => { const got = r.progress >= 1 || /shader|from cache/i.test(r.text); $('bar').style.transform = `scaleX(${r.progress})`; $('progressText').textContent = got ? 'Almost ready. Waking the brain up, this can take a minute.' : `${Math.round(r.progress * 100)}%. Keep this page open, and use Wi-Fi.`; });
    open(); const hi = "Hi, I'm Fonira! What would you like to talk about?"; if (!chat.messages.length) { $('msgs').replaceChildren(); chat.messages.push({ role: 'assistant', text: hi }); $('msgs').append(bubble(chat.messages[0])); } say(hi);
  } catch (e) { note(e.message === 'no-gpu' ? "This phone can't run the brain." : navigator.onLine === false ? 'The internet dropped. Press download again to continue where it stopped.' : "That didn't work. Check your internet and free space, then try again, or pick a lighter brain."); }
  $('brains').inert = false; $('download').disabled = false; $('progress').hidden = true; label();
};

// ── voice ──
const synth = window.speechSynthesis; let voices = [], queue = [], current = null, pulse = 0, primed = false;
const voicesNow = () => voices = synth?.getVoices() ?? []; voicesNow(); synth?.addEventListener?.('voiceschanged', voicesNow);
const talking = () => !!current || queue.length > 0;
function prime() { if (primed || !synth) return; primed = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); }   // iPhones only talk after a touch
addEventListener('pointerup', prime, { once: true });
function say(t) { t = speakable(t); if (!set.voice || !synth || !t) return; queue.push(t); next(); }
function voiceFor(lang) { const same = voices.filter(v => v.lang.replace('_', '-').startsWith(lang.slice(0, 2))); if (doom) return same.find(v => /male|daniel|alex|george|david|guy|andrew|brian/i.test(v.name) && !/female/i.test(v.name)) || same[0]; return same.find(v => /natural|enhanced|premium/i.test(v.name)) || same.find(v => /samantha|ava|google us|female|zira|jenny|aria/i.test(v.name)) || same[0]; }
function next() {
  if (current || !queue.length) return; const t = queue.shift(), u = new SpeechSynthesisUtterance(t), lang = isGreek(t) ? 'el-GR' : 'en-US'; u.lang = lang; const v = voiceFor(lang); if (v) u.voice = v;
  u.rate = doom ? .86 : 1.04; u.pitch = doom ? .3 : 1.12; current = u; const me = turn; u.onstart = () => { if (me === turn) setState('speaking'); }; u.onboundary = () => pulse = 1;
  let over = false; const end = () => { if (over) return; over = true; clearTimeout(guard); if (current !== u) return; current = null; if (me !== turn) return; if (queue.length) next(); else if (!engineBusy) setState('idle'); else setState('thinking'); }; const guard = setTimeout(end, 4000 + t.length * 130); u.onend = u.onerror = end; synth.speak(u);
}
function hush() { queue = []; current = null; synth?.cancel(); }

// ── ears ──
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null, heard = '', pressed = 0;
function listen() {
  if (!SR) return toast("This browser can't listen. Press Type, then use the microphone on your keyboard."); halt(); heard = '';
  const r = rec = new SR(); r.lang = set.lang; r.interimResults = true; r.maxAlternatives = 1;
  r.onresult = e => { heard = [...e.results].map(x => x[0].transcript).join(' ').trim(); status(heard || undefined); };
  r.onerror = e => { if (rec !== r || e.error === 'aborted') return; heard = ''; toast({ 'not-allowed': 'Allow the microphone for Fonira in your browser settings.', 'service-not-allowed': iOS && installed ? "iPhone apps on the home screen can't use this microphone. Press Type and use the one on your keyboard." : 'Speech recognition is turned off on this phone.', network: 'Listening needs internet. You can still type.', 'no-speech': "I didn't hear anything." }[e.error] || "The microphone didn't work. You can still type."); };
  r.onend = () => { if (rec !== r) return; rec = null; const t = heard; setState('idle'); if (t) ask(t); };
  try { r.start(); setState('listening'); } catch { rec = null; toast("The microphone is busy. Try again."); }
}
const micBtn = $('mic');
micBtn.onpointerdown = e => { e.preventDefault(); micBtn.setPointerCapture(e.pointerId); pressed = 0; if (state === 'listening') return rec?.stop(); pressed = performance.now(); listen(); };
micBtn.onpointerup = micBtn.onpointercancel = () => { if (pressed && performance.now() - pressed > 450) rec?.stop(); pressed = 0; };      // a short tap keeps listening until you pause
micBtn.onclick = e => { if (e.detail === 0) state === 'listening' ? rec?.stop() : listen(); };                                            // keyboards and screen readers
micBtn.oncontextmenu = e => e.preventDefault();

// ── the robot ──
const catmull = p => p.map((_, i) => { const [a, b, c, d] = [-1, 0, 1, 2].map(k => p[(i + k + p.length) % p.length]); return (i ? '' : `M${b}`) + `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (d[0] - b[0]) / 6} ${c[1] - (d[1] - b[1]) / 6} ${c}`; }).join('') + 'Z';
const mirror = h => [...h, ...h.filter(p => p[0]).reverse().map(([x, y]) => [-x, y])], poly = (p, f) => `<polygon points="${p.map(q => q.join()).join(' ')}" fill="${f}"/>`, hood = (p, f) => `<path d="${catmull(mirror(p))}" fill="${f}"/>`, two = f => [-1, 1].map(f).join('');
$('doom').innerHTML = hood([[0, -206], [112, -176], [184, -84], [206, 40], [208, 150], [160, 212], [0, 226]], '#164228') + hood([[0, -196], [106, -167], [175, -80], [196, 40], [196, 146], [150, 202], [0, 214]], '#2c7646') + hood([[0, -172], [94, -146], [153, -70], [168, 40], [164, 150], [120, 200], [0, 206]], '#1e5834') + hood([[0, -152], [84, -130], [138, -62], [150, 40], [140, 140], [90, 190], [0, 200]], '#070e0e') +
  two(x => `<circle cx="${x * 160}" cy="178" r="27" fill="#7a5a1e"/><circle cx="${x * 160}" cy="178" r="23" fill="#e2b44c"/><circle cx="${x * 160}" cy="178" r="14" fill="#ac8230"/>`) + '<rect id="dfire" x="-82" y="56" width="164" height="32" rx="6" fill="#6eff82"/>' +
  `<g id="jaw">${poly([[-90, 44], [90, 44], [78, 108], [42, 150], [-42, 150], [-78, 108]], '#96a2aa')}${poly([[-40, 112], [40, 112], [30, 143], [-30, 143]], '#b0bcc3')}${[-40, -20, 0, 20, 40].map(x => `<rect x="${x - 5}" y="72" width="10" height="30" rx="4" fill="#181e24"/>`).join('')}</g>` +
  poly([[-80, -118], [80, -118], [114, -60], [116, 18], [97, 60], [-97, 60], [-116, 18], [-114, -60]], 'url(#steel)') + poly([[-70, -110], [70, -110], [98, -62], [-98, -62]], '#d2dce2') + poly([[-15, -30], [15, -30], [24, 36], [-24, 36]], '#86929b') + poly([[-8, -34], [8, -34], [14, 30], [-14, 30]], '#ced8de') +
  two(x => poly([[x * 24, -14], [x * 98, -36], [x * 92, 6], [x * 40, 14]], '#0a1012') + poly([[x * 14, -32], [x * 104, -66], [x * 106, -42], [x * 20, -14]], '#626e76') + `<circle cx="${x * 64}" cy="-9" r="44" fill="url(#ghalo)"/>` + [[100, 26], [84, 48], [72, -98]].map(([a, b]) => `<circle cx="${x * a}" cy="${b}" r="5" fill="#5c676f"/>`).join('')) +
  `<g id="deyes">${two(x => `<ellipse cx="${x * 64}" cy="-9" rx="18" ry="12" fill="#6eff82"/><ellipse cx="${x * 64}" cy="-9" rx="9" ry="6" fill="#f0fff2"/>`)}</g>`;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), E = Object.fromEntries(['fon', 'look', 'eyesOpen', 'eyesHappy', 'smile', 'mouth', 'bulbGlow', 'jaw', 'dfire', 'deyes'].map(k => [k, $(k)])), svg = $('robot').firstElementChild;
let blinkAt = 2, happyTill = 0, mouth = 0, gx = 0, gy = 0, tx = 0, ty = 0, gazeAt = 0, lastT = 0;
const at = (e, cx, cy, sx, sy, dx = 0, dy = 0) => e.setAttribute('transform', `translate(${cx + dx} ${cy + dy}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`);
function tick(ms) {
  requestAnimationFrame(tick); if (document.hidden || ms - lastT < 30) return; const t = ms / 1000; lastT = ms;
  if (t > blinkAt + .16) blinkAt = t + 2 + Math.random() * 3.5; const bl = t > blinkAt ? Math.max(.08, Math.abs((t - blinkAt) / .08 - 1)) : 1;
  if (t > gazeAt) { gazeAt = t + 1.2 + Math.random() * 2.5; [tx, ty] = state === 'thinking' ? [16, -20] : state === 'idle' ? [Math.random() * 30 - 15, Math.random() * 14 - 7] : [0, 0]; } gx += (tx - gx) * .18; gy += (ty - gy) * .18;
  pulse *= .8; const want = state === 'speaking' ? Math.min(1, .2 + .5 * Math.abs(Math.sin(t * 10.5)) * (.6 + .4 * Math.sin(t * 3.1)) + .4 * pulse) : 0; mouth += (want - mouth) * .5;
  const m = calm.matches, happy = t < happyTill, tall = state === 'listening' ? 1.14 : state === 'thinking' ? .72 : 1;
  svg.style.transform = m ? '' : `translateY(${Math.sin(t * 2) * 1.6}%) rotate(${state === 'thinking' ? 5 : state === 'listening' ? -4 : Math.sin(t * 1.1) * 1.5}deg)`;
  if (doom) { E.jaw.setAttribute('transform', `translate(0 ${mouth * 20})`); E.dfire.style.opacity = mouth > .1 ? 1 : 0; at(E.deyes, 0, -9, 1, bl * tall, gx * .4, gy * .3); return; }
  E.eyesHappy.style.display = happy ? 'block' : 'none'; E.eyesOpen.style.display = happy ? 'none' : 'block'; at(E.eyesOpen, 512, 504, 1, bl * tall, gx, gy);
  const talk = mouth > .06; E.mouth.style.display = talk ? 'block' : 'none'; E.smile.style.display = talk ? 'none' : 'block'; if (talk) at(E.mouth, 512, 610, .75 + mouth * .25, .25 + mouth * .85);
  E.bulbGlow.style.opacity = state === 'idle' ? .7 : .6 + .4 * Math.sin(t * 7);
}
requestAnimationFrame(tick);
$('robot').onclick = () => { if (state === 'thinking' || state === 'listening') return; halt(); doom = !doom; body.classList.toggle('doom', doom); happyTill = performance.now() / 1000 + 1.6; navigator.vibrate?.(doom ? [60, 40, 120] : 30); const t = pick(doom ? HELLO : BYE); say(t); if (!set.voice || !synth) toast(t); };

// ── buttons ──
function mode(m, focus) { set.mode = m; save('settings', set); root.classList.toggle('type', m === 'type'); $('tabTalk').setAttribute('aria-selected', m === 'talk'); $('tabType').setAttribute('aria-selected', m === 'type'); status(); if (focus && m === 'type') $('input').focus(); setTimeout(() => bottom(true), 320); }
$('tabTalk').onclick = () => mode('talk'); $('tabType').onclick = () => mode('type', true);
$('menuBtn').onclick = () => { drawChats(); open('chats'); }; $('shade').onclick = () => { if (!($('setup').classList.contains('open') && brainState === 'loading')) open(); };
$('setBtn').onclick = () => { $('voiceOn').checked = set.voice; $('lang').value = set.lang; $('brainNow').textContent = brainState === 'ready' ? `${BRAINS[set.brain].name}, on this phone` : brainState === 'loading' ? 'Waking up' : 'None yet'; $('wipeBrain').hidden = !set.brain; open('settings'); };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => open()); addEventListener('keydown', e => { if (e.key === 'Escape' && !$('shade').hidden) $('shade').click(); });
$('newChat').onclick = () => { newChat(); open(); }; $('later').onclick = () => { if (brainState === 'loading') return toast('The download continues. Keep this page open.'), open(); open(); };
$('voiceOn').onchange = e => { set.voice = e.target.checked; save('settings', set); if (!set.voice) hush(); }; $('lang').onchange = e => { set.lang = e.target.value; save('settings', set); }; $('changeBrain').onclick = showSetup;
const sure = (b, text, f) => { const was = b.textContent; b.onclick = async () => { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = was; await f(); return; } b.dataset.sure = 1; b.textContent = text; setTimeout(() => { delete b.dataset.sure; b.textContent = was; }, 4000); }; };
sure($('wipeChats'), 'Press again to delete every chat', () => { halt(); chats = []; chat = null; save('chats', []); newChat(); open(); toast('All chats are deleted.'); });
sure($('wipeBrain'), 'Press again to delete it', async () => { halt(); worker?.terminate(); worker = null; engine = null; for (const k of await caches.keys()) if (k.startsWith('webllm')) await caches.delete(k); set.brain = ''; brainState = 'none'; save('settings', set); status(); open(); toast('The brain is deleted and the space is free.'); });
$('stop').onclick = halt; const input = $('input'), grow = () => { input.style.height = 'auto'; input.style.height = Math.min(132, input.scrollHeight + 2) + 'px'; }; input.oninput = grow;
const submit = () => { const t = input.value; if (!t.trim()) return; input.value = ''; grow(); ask(t); };
$('typebar').onsubmit = e => { e.preventDefault(); if ((state === 'thinking' || state === 'speaking') && !input.value.trim()) halt(); else submit(); };
input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } };
let askInstall; addEventListener('beforeinstallprompt', e => { e.preventDefault(); askInstall = e; $('install').hidden = false; }); $('install').onclick = () => { askInstall?.prompt(); $('install').hidden = true; };
document.addEventListener('visibilitychange', () => { if (document.hidden) { hush(); rec?.abort(); } });

// ── start ──
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
newChat(); mode(set.mode); setState('idle');
const crashed = load('waking', '');
if (crashed) { localStorage.removeItem('fonira.waking'); set.brain = ''; save('settings', set); showSetup().then(() => { choice = 'light'; drawBrains(); note(`${BRAINS[crashed]?.name ?? 'That brain'} was too big for this phone's memory. Try the Light one.`); }); }
else if (set.brain) wake(set.brain).catch(() => { status(); toast("I couldn't wake my brain up. Open settings to get it again."); }); else showSetup();
