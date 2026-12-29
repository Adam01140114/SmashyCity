// NOTHING IS LEFT DIAGNOSED-BUT-NOT-FIXED.
//
// Robert, three times, the last one plainly: "i am sick and tired of you telling me whats wrong and
// not actually fixing it." Each time the pattern was the same - a request worked down to its cause,
// the cause written up in detail, and the fix not done, handed over as though finding the lever were
// the deliverable. It is not. A diagnosis is an INPUT to the work.
//
// A promise not to do it again is worth nothing: it does not survive a new session or a context
// reset. A check does. This reads REQUESTS.json and fails if anything is left in a state that means
// "I know what is wrong and I stopped".
//
// There are exactly two honest resting states for a request:
//   done     - fixed, checked, and somebody looked at it in the real game
//   blocked  - genuinely waiting on Robert, with needs_from_robert saying what for
//
// 'open' is fine while there is still work in flight - that is what open MEANS - but an open request
// carrying a long write-up of its own cause is the thing being guarded against, so a diagnosis past
// a few lines on an unfinished request fails here. Write the cause into the CODE where the fix goes,
// not into the tracker as a substitute for it.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const d=JSON.parse(readFileSync(new URL('../REQUESTS.json',import.meta.url),'utf8'))
const rs=d.requests||[]
assert(rs.length>0,'REQUESTS.json holds no requests at all')

const ALLOWED=new Set(['done','open','in_progress','blocked'])
const bad=rs.filter(r=>!ALLOWED.has(r.status))
assert.equal(bad.length,0,'requests with a status that is not one of '+[...ALLOWED].join('/')+': '
 +bad.map(r=>r.id+' "'+r.status+'"').join(', '))

// 1. BLOCKED MEANS BLOCKED ON ROBERT, and says what for. Without that it is just a word for stopped.
const blocked=rs.filter(r=>r.status==='blocked')
const vague=blocked.filter(r=>!r.needs_from_robert||String(r.needs_from_robert).trim().length<12)
assert.equal(vague.length,0,'requests marked blocked with no needs_from_robert saying what they are '
 +'waiting on: '+vague.map(r=>r.id).join(', ')+' - blocked means Robert has to decide or provide '
 +'something, not that the work is hard')

// 2. AN UNFINISHED REQUEST MAY NOT CARRY A WRITE-UP OF ITS OWN CAUSE. This is the actual failure
//    mode: the work stops, the reasoning goes into the tracker, and the diagnosis is handed over as
//    the result. If the cause is known well enough to write five lines about, it is known well
//    enough to fix - and the explanation belongs in the code beside the fix.
const LIMIT=400
const essays=rs.filter(r=>r.status!=='done'&&String(r.notes||'').length>LIMIT)
assert.equal(essays.length,0,essays.length+' unfinished request(s) carry a diagnosis instead of a '
 +'fix: '+essays.map(r=>r.id+' ('+String(r.notes).length+' chars)').join(', ')
 +'. A cause written up at that length is a cause you can act on - fix it, and put the reasoning in '
 +'the code where the fix lives. If you are genuinely waiting on Robert, mark it blocked and say '
 +'what for in needs_from_robert.')

const open=rs.filter(r=>r.status==='open'||r.status==='in_progress')
console.log('requests: '+rs.length+' logged - '+rs.filter(r=>r.status==='done').length+' done, '
 +open.length+' still being worked, '+blocked.length+' blocked on Robert'
 +(open.length?' ('+open.map(r=>r.id).join(', ')+')':'')
 +'; none left diagnosed-but-not-fixed')
