// NO PLACEHOLDER TEXT REACHES A PLAYER.
//
// The pause screen read "Activities · X" - the literal letter X, sitting in index.html since the
// panel was written, on a screen every player opens. Nothing had ever replaced it, and nothing ever
// would have: the only other `dispatch` in this codebase is an unrelated EVENT name, so anybody
// grepping for the thing that fills it found six honest matches and none of them the one.
//
// It was found by opening the game and reading the screen. Two hundred and sixty-odd checks did not
// have an opinion about it, because a placeholder is not a crash, not a layout fault, not a wrong
// number and not a missing element. It is CORRECT TEXT THAT MEANS NOTHING, and the only test that
// catches that is somebody reading the words.
//
// So this reads the words. Every piece of text the markup ships with, against the shapes a
// placeholder takes: a bare X or N where a count belongs, TBD, TODO, FIXME, lorem ipsum, "foo",
// "xxx", "...", a bare "0/0", an empty label. It reads index.html rather than the live page on
// purpose - a placeholder that IS replaced at runtime is not a bug, and one that is only sometimes
// replaced is exactly the bug here, so the markup is the honest place to ask. Anything legitimately
// left for the code to fill goes in KNOWN below with the line that fills it.
import {readFileSync} from 'node:fs'

const fail = m => { console.error('FAIL: ' + m); process.exit(1) }
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

// Text the markup ships that IS replaced before anybody sees it, each with the line that does it.
// A name here is a promise that something fills it; take one out when it stops being true.
const KNOWN = {
  // The frame-rate readout before it has a frame to report. `#fps` ships `hidden`, main.js unhides
  // it only when the counter is switched on, and it writes a number into `#fpsNow` on the first
  // frame after that - so "--" is a state, not an unfinished sentence, and nobody sees it unasked.
  '--': 'city/main.js writes #fpsNow every frame once the counter is on; the element ships hidden',
}

// Every run of visible text between tags, with the tag it sits in.
const bits = []
for (const m of html.matchAll(/<(h1|h2|h3|h4|summary|button|label|legend|option|small|p|span|td|th|figcaption)\b[^>]*>([^<]{1,120})<\/\1>/g)) {
  const tag = m[1], text = m[2].replace(/\s+/g, ' ').trim()
  if (text) bits.push({ tag, text })
}
if (bits.length < 40) fail('only ' + bits.length + ' pieces of text were found in index.html, which '
 + 'is too few for this check to be measuring the page. The markup shape it reads has changed.')

// A placeholder, by shape. Each pattern says what it is so the message can explain itself.
const SHAPES = [
  [/(^|\s|·)[XN](\s|$)/,              'a bare X or N where a value belongs'],
  [/\b(TBD|TODO|FIXME|XXX|HACK)\b/i,  'a note to the author'],
  [/lorem ipsum|dolor sit amet/i,     'lorem ipsum'],
  [/\b(foo|bar|baz|qux)\b/i,          'a throwaway name'],
  [/^\.{2,}$|^-+$|^\?+$/,             'nothing but punctuation'],
  [/\b0\s*\/\s*0\b/,                  'a 0/0 that no code could mean'],
  [/\b(placeholder|sample text|your text here)\b/i, 'the word placeholder itself'],
]

const bad = []
for (const b of bits) {
  if (KNOWN[b.text]) continue
  for (const [re, why] of SHAPES) if (re.test(b.text)) { bad.push({ ...b, why }); break }
}

if (bad.length) fail(bad.length + ' piece(s) of placeholder text ship in index.html where a player '
 + 'reads them: ' + bad.map(b => '<' + b.tag + '> "' + b.text + '" - ' + b.why).join(' · ')
 + '. Either fill it from the code that builds that panel (and count it from what is actually in '
 + 'there, so it cannot drift), or write the real words. If it IS filled at runtime, add the exact '
 + 'text to KNOWN in this file together with the line that fills it - a name in KNOWN is a promise '
 + 'that something replaces it, and "Activities · X" is what happens when nobody kept that promise.')

console.log('placeholder: ' + bits.length + ' pieces of shipped text read, none of them a bare X, a '
 + 'TODO, a lorem ipsum or an empty count')
