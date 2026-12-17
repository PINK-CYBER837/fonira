// The parts of Fonira that don't touch the screen: what you meant, what to search for, how to answer.
export const LIB = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js';

export const BRAINS = {
  light: { name: 'Light', mb: 207, about: 'Quickest. For older phones. English only.', id: 'SmolLM2-360M-Instruct-q4f16_1-MLC', basic: 'SmolLM2-360M-Instruct-q4f32_1-MLC', basicMb: 207 },
  standard: { name: 'Standard', mb: 602, about: 'Good for most phones. Best in English.', id: 'gemma3-1b-it-q4f16_1-MLC', basic: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC', basicMb: 290 },
  smart: { name: 'Smart', mb: 880, about: 'Best answers. For new, strong phones.', id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', basic: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC', basicMb: 880 },
};

const FONIRA = `You are Fonira, a friendly, curious and slightly playful AI companion. You are a small robot on the user's phone and talk with them like a friend.
Answer in one to three short sentences, the way people talk. No lists, headings, bold text or emojis. Facts must be true. If you are not sure about something, say you don't know.
End with one short follow-up question about the same topic.`;
const PLAIN = `Answer the user in one or two short, correct sentences. Don't talk about yourself. No lists, bold text or emojis. If you are not sure, say it is unknown.`;
export const persona = doom => doom ? PLAIN : FONIRA;      // a small AI makes things up when it acts, so DOOM's boasts are ready-made and the AI only brings the facts
export const BOASTS = ['DOOM knows all!', 'You dare to question DOOM? Very well.', 'A simple matter for a mind like DOOM\'s.', 'Listen closely, human. DOOM will say this once.', 'DOOM learned this before breakfast.', 'Silence! DOOM has the answer.', 'Even the stars ask DOOM for advice.'];
const ENDS = ['Now, what else do you want from DOOM?', 'Are you impressed by DOOM? You should be.', 'Does the human have another question for DOOM?', 'DOOM is in a good mood. What is your next question?'];
/** Things a small AI often gets wrong, answered here instead. */
export function readyMade(text, doom) {
  const c = clean(text);
  if (/^(?:hi|hey|hello|yo|sup|good (?:morning|evening|afternoon))(?: fonira| doom| there)?$/.test(c)) return { text: doom ? 'You stand before DOOM! Speak, human. What do you want to know?' : "Hi! I'm happy you're here. What should we talk about?" };
  if (/^(?:who|what) are (?:you|u)$|^what(?:'s| is|s) (?:your|ur) name$|^who (?:made|created|built) (?:you|u)$/.test(c)) return { text: doom ? 'DOOM is DOOM! The greatest robot who ever wore a hood. And who dares to ask?' : "I'm Fonira, a little robot who lives on your phone. Orfeas had the idea and Pavlos programmed me. What's your name?" };
  if (/^what can (?:you|u) do$/.test(c)) return { text: 'I can talk with you about almost anything, open websites, play things on YouTube and find pictures. I can also keep a secret. What do you want to try first?' };
  if (isGreek(text)) return /^(?:γεια|γειά|καλημέρα|καλησπέρα)/.test(c) ? { text: 'Γεια σου! Στα ελληνικά μπορώ να ανοίγω σελίδες και να βρίσκω εικόνες. Για ερωτήσεις, μίλα μου στα αγγλικά.' }
    : { text: 'Στα ελληνικά κάνω ακόμα πολλά λάθη, οπότε δεν θέλω να σου πω κάτι λάθος. Ρώτησέ με στα αγγλικά, ή δες το στο Google.', link: { label: 'Αναζήτηση στο Google', url: 'https://www.google.com/search?safe=active&q=' + enc(text) }, manual: true };
  return null;
}
export const HELLO = ['You have found the secret. Fonira is resting. Now, you speak to DOOM!', 'Who dares to press DOOM? Very well. Ask your question.', 'Foolish human. You pressed the robot, and you woke DOOM!'];
export const BYE = ["I'm back! Did somebody borrow my voice?", "Phew, it's me again. Was he nice to you?", "Hi again! Please don't tell him I'm back."];

const SITES = { youtube: 'https://www.youtube.com', google: 'https://www.google.com', gmail: 'https://mail.google.com', email: 'https://mail.google.com', spotify: 'https://open.spotify.com',
  netflix: 'https://www.netflix.com', tiktok: 'https://www.tiktok.com', instagram: 'https://www.instagram.com', facebook: 'https://www.facebook.com', whatsapp: 'https://wa.me', x: 'https://x.com',
  twitter: 'https://x.com', twitch: 'https://www.twitch.tv', reddit: 'https://www.reddit.com', wikipedia: 'https://www.wikipedia.org', github: 'https://github.com', discord: 'https://discord.com/app',
  roblox: 'https://www.roblox.com', amazon: 'https://www.amazon.com', maps: 'https://maps.google.com', 'google maps': 'https://maps.google.com', fonira: 'https://fonira.gr' };
const cap = s => ({ youtube: 'YouTube', tiktok: 'TikTok', whatsapp: 'WhatsApp', github: 'GitHub' })[s] || s[0].toUpperCase() + s.slice(1), enc = encodeURIComponent;
export const isGreek = s => /[Ͱ-Ͽἀ-῿]/.test(s);
const RUDE = /\b(sex\w*|porn\w*|nud[ei]\w*|naked|nsfw|gore|blood\w*|suicid\w*|kill\w*|murder\w*|corpse\w*|drugs?|guns?|weapons?|bombs?)\b/i;
export const pictures = topic => ({ text: `Here are pictures of ${topic}.`, link: { label: `Pictures of ${topic}`, url: 'https://www.google.com/search?tbm=isch&safe=active&q=' + enc(topic) } });

const clean = s => s.toLowerCase().replace(/[^\p{L}\p{N}\s'.:-]/gu, '').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '');

/** "open youtube", "play X on youtube", "search for X", "show me pictures of X", or a plain "yes" after a picture offer. */
export function command(text, offer = '') {
  let c = clean(text).replace(/^(?:(?:hey|ok|okay) )?fonira /, '').replace(/^(?:(?:can|could) you |please |pls |hey )+/, '').replace(/ (?:for me|please|pls|now)$/, '');
  if (offer && /^(?:(?:yes|yeah|yep|yea|yup|sure|ok|okay|please|pls|of course|go ahead|do it|show me|show them|the|some|pictures?|photos?|ναι|οκ|δείξε μου|nai) ?)+$/u.test(c)) return pictures(offer);
  let m = c.match(/^(?:(?:show me|show|open|find|get|search|google|look up|i want to see|let me see|δείξε μου|δειξε μου) )+(?:for )?(?:some |a |the )?(?:pictures?|images?|photos?|pics?|εικόνες|εικονες|φωτογραφίες|φωτογραφιες) (?:of|about|από|απο|με) (.+)$/u);
  if (m) return RUDE.test(m[1]) ? { text: "I can't show pictures of that. Want to pick something else?" } : pictures(m[1]);
  m = c.match(/\bplay (.+?) on (?:youtube|you tube)\b/) || c.match(/\bsearch youtube for (.+)/);
  if (m) return { text: `Here's ${m[1]} on YouTube.`, link: { label: `${cap(m[1])} on YouTube`, url: 'https://www.youtube.com/results?search_query=' + enc(m[1]) } };
  m = c.match(/^(?:search|google|look up|ψάξε|ψαξε)(?: for| up| για)? (.+)/u);
  if (m) return { text: `Searching for ${m[1]}.`, link: { label: `Search for ${m[1]}`, url: 'https://www.google.com/search?safe=active&q=' + enc(m[1]) } };
  m = c.match(/^(?:open|launch|start|go to|άνοιξε|ανοιξε)(?: the| my| up| το)? (.+)$/u);
  if (m) {
    const n = m[1].replace(/ (?:app|website)$/, '').replace('you tube', 'youtube');
    if (SITES[n]) return { text: `Opening ${cap(n)}.`, link: { label: `Open ${cap(n)}`, url: SITES[n] } };
    if (/^[\w-]+(\.[\w-]+)*\.(com|org|net|io|gr|ai|tv|co|eu)$/.test(n)) return { text: `Opening ${n}.`, link: { label: `Open ${n}`, url: 'https://' + n } };
    if (n.split(' ').length <= 2) return { text: `On a phone I can only open websites, and I don't know one called ${n}. Try YouTube, Spotify or Maps.` };
  }
  return null;
}

const DULL = new Set(('you your yours me my i we us it this that these those he she they him her them there here time date day today tomorrow yesterday weather news love life happiness meaning difference best better way ' +
  'answer question joke story name reason problem help something anything everything nothing word wrong right point idea plan homework result sum number').split(' '));
/** What to offer pictures of, taken from your question. "" when pictures wouldn't help. */
export function pictureTopic(q) {
  const c = clean(q);
  if (/\d\s*(?:[-+*x/]|times|plus|minus|divided)\s*\d/.test(c) || RUDE.test(c)) return '';
  const m = c.match(/^(?:so |and |ok |hey fonira |fonira )?(?:what(?:'s| is| are| was| were)|who(?:'s| is| was| were)|where(?:'s| is| are)|tell me (?:something |more |a fact )?about|how (?:big|fast|tall|old|heavy|long|high|deep|far|many legs)(?: is| are| was| do| does| can)|do you (?:like|know)|i (?:like|love|want)|what do|how do|why (?:do|are|is)|τι είναι|τι ειναι|ποιος είναι|ποια είναι|πού είναι|που ειναι|πες μου για) (.+)$/u);
  if (!m) return '';
  let t = m[1].split(/ (?:run|runs|live|lives|eat|eats|have|has|had|get|work|works|fly|sleep|grow|made|called|so|because|when|if|and why|that|which|who|to|than|from here)(?= |$)/)[0]
    .replace(/^(?:a|an|the|some|ο|η|το|οι|τα|τους|τις|την|τον) /u, '');
  t = t.replace(/^(?:πρωτεύουσα|πρωτευουσα) (?:της|του|των) /u, '').replace(/^(?:biggest|largest|tallest|highest|fastest|smallest|longest|oldest) (?=[^ ]+$)/, '');
  const of = t.match(/^(?:capital|biggest|largest|tallest|highest|fastest|smallest|longest|oldest|colou?r|size|height|name|population|king|queen|president)(?: \w+)? (?:of|in) (?:the )?(.+)$/);
  if (of) t = of[1];
  if (/^(?:so |and |ok )?(?:why|what|how) do /.test(c) && /^[^ ]+( [^ ]+)+$/.test(t) && t.length > c.length - 14) t = t.replace(/ [^ ]+$/, '');
  const w = t.split(' ');
  if (!t || t.length < 3 || w.length > 4 || /^\d+$/.test(t) || w.some(x => DULL.has(x)) || RUDE.test(t)) return '';
  return t;
}

/** Small AIs sometimes forget to ask something back. */
export function followUp(question, reply, topic, doom) {
  if ((!doom && /[?;;]\W*$/.test(reply)) || /```/.test(reply) || /\b(bye|goodbye|good night|see you|see ya|talk later)\b|αντίο|καληνύχτα/i.test(question)) return '';
  if (isGreek(question)) return topic ? `Τι άλλο θέλεις να μάθεις για αυτό;` : 'Για τι άλλο θέλεις να μιλήσουμε;';
  if (doom) return ENDS[Math.floor(Math.random() * ENDS.length)];
  return topic ? `What else would you like to know about that?` : 'What would you like to talk about next?';
}

/** Takes text as it is written and hands back whole sentences, ready to be read aloud. Code is never read. */
export class Sentences {
  full = ''; sent = 0;
  add(piece, last = false) {
    this.full += piece;
    const t = this.full.replace(/```[\s\S]*?(```|$)/g, ' '), out = [], re = /[.!?…;;]+["'”’)]*(?=\s)|\n/g; re.lastIndex = this.sent; let m;
    while ((m = re.exec(t))) { const end = m.index + m[0].length; if (end - this.sent < 12 && !last) continue; out.push(t.slice(this.sent, end)); this.sent = end; }
    if (last && this.sent < t.length) { out.push(t.slice(this.sent)); this.sent = t.length; }
    return out.map(speakable).filter(s => /[\p{L}\p{N}]/u.test(s));
  }
}
export const speakable = s => s.replace(/https?:\/\/\S+/g, 'the link').replace(/[*_`#>|~]+/g, '').replace(/\p{Extended_Pictographic}️?/gu, '').replace(/\s+/g, ' ').trim();

/** The newest messages that fit in a small AI's memory. Always starts with something you said. */
export function memory(messages, room = 4200) {
  const out = []; let n = 0;
  for (let i = messages.length - 1; i >= 0 && out.length < 12; i--) { const m = messages[i]; if (!m.text) continue; n += m.text.length; if (n > room && out.length) break; out.unshift({ role: m.role, content: m.text.slice(-room) }); }
  const ok = []; for (const m of out) { if (!ok.length && m.role !== 'user') continue; if (ok.length && ok.at(-1).role === m.role) ok[ok.length - 1] = m; else ok.push(m); }
  return ok;
}
