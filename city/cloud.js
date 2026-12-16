// Your progress in the cloud - the owner's Firebase project: Firestore (smashycity/<your uid>) and Firebase sign-in.
// What's kept: the cash in the bank, the cars you own and the one you drive, your best scores and your totals. It's
// always kept on this device too (main.js prefs, in localStorage); the cloud copy is written a few seconds after
// anything changes and read when the game starts.
//
// New guests save locally. Existing anonymous Firebase users retain their uid.
// Account changes drain pending saves before switching identities.
const CONFIG={
 apiKey:'AIzaSyD1Y03WXB63ysihv8j8Xjjm4NkwHiAXZx0',
 authDomain:'onbase-public-vendor-test.firebaseapp.com',
 projectId:'onbase-public-vendor-test',
 storageBucket:'onbase-public-vendor-test.firebasestorage.app',
 messagingSenderId:'707962072102',
 appId:'1:707962072102:web:344c076ee6a4cc13320ae7'
}
const V='10.12.2',SDK=n=>`https://www.gstatic.com/firebasejs/${V}/firebase-${n}.js`
let queued=null,inFlight=null
let A=null,F=null,auth=null,db=null,user=null,state='off',why='',timer=0,last='',hooks={}
// how it stands: off / starting / on / failed (why), and who you are
export const status=()=>({state,why,pending:!!(queued||inFlight),guest:!user||user.isAnonymous,email:user&&!user.isAnonymous?(user.email||user.displayName||'your account'):'',uid:user?.uid||''})
const explain=e=>{
 const c=String(e?.code||e?.message||e)
 return /operation-not-allowed|admin-restricted/.test(c)?'that kind of sign-in is switched off in Firebase'
  :/permission-denied|insufficient permissions|Missing or insufficient/i.test(c)?'the cloud won\'t let players save yet (Firestore rules)'
  :/unauthorized-domain/.test(c)?'this address isn\'t on Firebase\'s list of authorized domains'
  :/popup-closed|cancelled-popup/.test(c)?'the sign-in window was closed'
  :/popup-blocked/.test(c)?'the browser blocked the sign-in window'
  :/wrong-password|invalid-credential|invalid-login/.test(c)?'that email and password don\'t match an account'
  :/user-not-found/.test(c)?'there\'s no account with that email'
  :/email-already-in-use|credential-already-in-use/.test(c)?'that email already has an account - sign in instead'
  :/weak-password/.test(c)?'the password needs at least 6 letters or numbers'
  :/invalid-email/.test(c)?'that doesn\'t look like an email address'
  :/network|fetch|Failed to fetch|import|offline/i.test(c)?'no connection to the cloud':c
}
// start: the SDK, your sign-in (the one this browser remembers, or a new guest), your record - handed to
// hooks.merge (which returns what to write back); hooks.joined(remote) when you sign in to an account, hooks.left()
// when you sign out
export async function start(h){
 if(state!=='off')return
 hooks=h||{};state='starting'
 try{
  const [app,au,fs]=await Promise.all([import(SDK('app')),import(SDK('auth')),import(SDK('firestore'))])
  A=au;F=fs
  const fa=app.initializeApp(CONFIG,'smashycity');auth=A.getAuth(fa);db=F.getFirestore(fa)
  user=await new Promise(res=>{const off=A.onAuthStateChanged(auth,u=>{off();res(u)})})
  hooks.identify?.(user?.uid||"")
  if(user){
   const out=hooks.merge?.(await read())
   state='on';why=''
   if(out)write(out,true)
  }else state='local'
 }catch(e){state='failed';why=explain(e)}
 hooks.changed?.()
}
async function read(){
 const s=await F.getDoc(F.doc(db,'smashycity',user.uid))
 return s.exists()?s.data():null
}
export function write(data,now=false){
 if(!user||!db||state!=='on'||auth.currentUser?.uid!==user.uid)return
 const json=JSON.stringify(data)
 if(!queued&&json===last)return
 queued={json,uid:user.uid}
 if(now)flush()
 else if(!timer)timer=setTimeout(flush,1500)
}
export function flush(){
 clearTimeout(timer);timer=0
 if(!queued)return inFlight
 const {uid,json}=queued;queued=null
 if(uid!==auth.currentUser?.uid||uid!==user?.uid)return
 last=json
 const job=F.setDoc(F.doc(db,'smashycity',uid),{...JSON.parse(json),updated:Date.now()})
 inFlight=job
 job.catch(e=>{
  if(uid!==user?.uid||job!==inFlight)return
  last='';state='failed';why=explain(e)
 }).finally(()=>{
  if(inFlight===job){inFlight=null;hooks.changed?.()}
 })
 return job
}
async function ready(){
 if(!auth||state==='starting')throw new Error(why||'Firebase is connecting. Try again shortly.')
 if(user&&!user.isAnonymous)throw new Error('Sign out before switching accounts.')
 await flush()
}
export async function makeAccount(kind,email,pass){
 await ready()
 try{
  if(!auth.currentUser){
   if(kind==='google')return await signIn(kind)
   user=(await A.createUserWithEmailAndPassword(auth,email,pass)).user
  }else if(kind==='google'){
   const p=new A.GoogleAuthProvider()
   try{user=(await A.linkWithPopup(auth.currentUser,p)).user}
   catch(e){
    if(!/credential-already-in-use|email-already-in-use/.test(e?.code||''))throw e
    user=(await A.signInWithCredential(auth,A.GoogleAuthProvider.credentialFromError(e))).user
    return await joined()
   }
  }else user=(await A.linkWithCredential(auth.currentUser,A.EmailAuthProvider.credential(email,pass))).user
  last='';state='on';why='';hooks.saved?.();hooks.changed?.()
  await flush()
 }catch(e){throw new Error(explain(e))}
}
export async function signIn(kind,email,pass){
 await ready()
 try{
  user=kind==='google'?(await A.signInWithPopup(auth,new A.GoogleAuthProvider())).user:(await A.signInWithEmailAndPassword(auth,email,pass)).user
  await joined()
 }catch(e){throw new Error(explain(e))}
}
async function joined(){
 state='starting';last=''
 try{
  const remote=await read()
  const out=hooks.joined?.(remote)
  state='on';why=''
  if(out)write(out,true)
  hooks.changed?.()
  await flush()
 }catch(e){
  if(state==='starting'){
   await A.signOut(auth)
   user=null
  }
  state='failed';why=explain(e);hooks.changed?.()
  throw e
 }
}
export async function signOutNow(){
 if(!auth)return
 try{
  await flush()
  if(state==='failed')hooks.identify?.('')
  await A.signOut(auth)
  user=null;last='';state='local';why=''
  hooks.left?.();hooks.changed?.()
 }catch(e){throw new Error(explain(e))}
}
export async function resetPassword(email){
 if(!auth)throw new Error(why||'the cloud isn\'t on')
 try{await A.sendPasswordResetEmail(auth,email)}catch(e){throw new Error(explain(e))}
}
