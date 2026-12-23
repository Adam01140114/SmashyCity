// Does the painted street line up with the things standing on it?
//
// Robert: "fix the aligned chunk mismatch so paint and furniture line up".
//
// First, a correction to what I wrote in the last iteration. I said the ground was painted as straight
// rings while items were projected onto a curve, and that they disagreed by up to 4.6 m. That was
// wrong, and I should have read scene.js before writing it: the ground texture IS bent. scene.js paints
// the straight tile into a source canvas and then redraws it through the projection one triangle at a
// time (its `bent` tile cache). The 4.6 m I measured was the projection itself - which the paint
// follows - not a gap between them.
//
// The real fault was smaller and more specific. The bent tile was built on 8 m triangles, with the
// inside of each triangle filled by an AFFINE map between its three projected corners. But the
// displacement field is sampled on a 4 m lattice (alignment.js CELL) and interpolated linearly between
// those nodes, and items are projected off that lattice point by point. So an 8 m triangle spans two
// lattice cells and straightens the kink between them: the paint cut the corner the street actually
// turns, and drifted from the furniture standing on it by up to 0.20 m - the kerb line not quite under
// the lamp post, worst exactly where a street bends most.
//
// At the lattice's own spacing the affine map reproduces the field exactly rather than approximating
// it, so the gap is not merely smaller, it is zero. That is why this check asks for zero and not for
// "small": anything above a rounding error means something re-sampled the projection at the wrong
// spacing again.
import assert from 'assert'
import {readFileSync} from 'fs'
import {project,CELL} from '../city/alignment.js'
import {World,B} from '../city/world.js'

// This check has to READ the painter, not just reimplement it. Measuring my own copy of scene.js's
// triangulation proved nothing about scene.js: with the numbers below alone, putting 8 back in the
// painter still passed. The slice is found by matching the loop itself rather than by line number, so
// it cannot drift onto the wrong code.
{
 const src=readFileSync(new URL('../city/scene.js',import.meta.url),'utf8')
 const alias=(src.match(/import\s*\{[^}]*\bCELL as (\w+)[^}]*\}\s*from '\.\/alignment\.js'/)||[])[1]
 assert(alias,'scene.js no longer imports the lattice spacing from alignment.js, so the bent ground '
  +'tile is being triangulated at some size of its own')
 const loop=src.match(/for\(let x=0;x<48;x\+=([^)]+)\)for\(let y=0;y<48;y\+=([^)]+)\)\{([\s\S]*?)\n   \}/)
 assert(loop,'could not find the bent ground tile loop in scene.js')
 assert(loop[1]===alias&&loop[2]===alias,'the bent ground tile steps by '+loop[1]+'/'+loop[2]+', not by '
  +'the lattice spacing ('+alias+') - the paint will approximate a field it could reproduce exactly')
 const body=loop[3]
 assert(!/[^\w.]\d+(\.\d+)?\s*[,)]/.test(body.replace(/pt\(x,y\)|\(0,0\)/g,'')) || !/\b8\b/.test(body),
  'the bent tile loop still has a size typed into its body: '+body.trim().slice(0,90))
}

const SEED=413
assert(CELL===4,'the lattice spacing changed; this check and scene.js both read it, but the 13x13 grid '
 +'in alignment.js still assumes 48/CELL+1 nodes')

// the displacement at a point, which is what both the paint and the furniture are moved by
const disp=(bx,by,i,j)=>{const [a,b]=project(SEED,bx+i,by+j);return [a-bx-i,b-by-j]}

// the worst gap between the true displacement and the affine one a triangle of `step` metres gives,
// over one chunk - which is exactly what scene.js's bent tile does to the paint
function gap(bx,by,step){
 let worst=0
 for(let x=0;x<48;x+=step)for(let y=0;y<48;y+=step){
  const d00=disp(bx,by,x,y), d10=disp(bx,by,x+step,y)
  const d01=disp(bx,by,x,y+step), d11=disp(bx,by,x+step,y+step)
  for(let a=0;a<=1.0001;a+=.125)for(let b=0;b<=1.0001;b+=.125){
   // scene.js splits each cell corner (0,0)-(1,1); match that split or this measures a different shape
   const approx=a>=b
    ?[d00[0]+(d10[0]-d00[0])*a+(d11[0]-d10[0])*b, d00[1]+(d10[1]-d00[1])*a+(d11[1]-d10[1])*b]
    :[d00[0]+(d01[0]-d00[0])*b+(d11[0]-d01[0])*a, d00[1]+(d01[1]-d00[1])*b+(d11[1]-d01[1])*a]
   const t=disp(bx,by,x+a*step,y+b*step)
   worst=Math.max(worst,Math.hypot(t[0]-approx[0],t[1]-approx[1]))
  }
 }
 return worst
}

const w=new World(SEED)
let n=0, worstNow=0, worstOld=0, bendiest=0
for(let j=0;j<26&&n<120;j++)for(let i=0;i<26&&n<120;i++){
 w.stream(i*B,j*B,0);const c=w.at(i*B,j*B)
 if(!c||!c.aligned)continue
 n++
 worstNow=Math.max(worstNow,gap(i*B,j*B,CELL))
 worstOld=Math.max(worstOld,gap(i*B,j*B,CELL*2))
 for(let k=0;k<=48;k+=4)bendiest=Math.max(bendiest,Math.abs(disp(i*B,j*B,k,24)[0]),Math.abs(disp(i*B,j*B,24,k)[1]))
}
assert(n>=60,'expected aligned city chunks to sample, found '+n)
// the streets really do bend, or this check is measuring a flat field and proves nothing
assert(bendiest>2,'the sampled streets barely bend ('+bendiest.toFixed(2)+' m) - this check cannot tell '
 +'a faithful warp from a lazy one on a straight street')
// painting at the lattice spacing reproduces the field, it does not approximate it
assert(worstNow<.001,'the paint is '+worstNow.toFixed(3)+' m off the furniture standing on it; at the '
 +'lattice spacing it should be exact')
// and the old 8 m triangles really were off, so this check would have failed on the previous build
assert(worstOld>.05,'doubling the triangle size no longer moves the paint ('+worstOld.toFixed(3)+' m), '
 +'so this check would pass whatever scene.js does - it is not measuring the painter any more')
console.log('bent paint: over '+n+' aligned chunks whose streets bend up to '+bendiest.toFixed(1)+' m, '
 +'the paint sits '+worstNow.toFixed(3)+' m from the furniture at the '+CELL+' m lattice spacing '
 +'(it was '+worstOld.toFixed(2)+' m at the '+(CELL*2)+' m triangles scene.js used before)')
