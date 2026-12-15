// Your progress in the cloud - the owner's Firebase project: Firestore (smashycity/<your uid>) and Firebase sign-in.
// What's kept: the cash in the bank, the cars you own and the one you drive, your best scores and your totals. It's
// always kept on this device too (main.js prefs, in localStorage); the cloud copy is written a few seconds after
// anything changes and read when the game starts.
//
// Who you are: a guest at first (Firebase's anonymous sign-in, remembered by this browser) - your progress is in the
// cloud, but only this browser can get at it. Make an account (Google, or an email and a password) and it's yours on
// any computer: making one from a guest keeps the same record (Firebase links the two), and signing in on another
// computer brings your account's progress there (anything you'd earned there as a guest is added to it).
//
// Needs, in the Firebase console: Authentication - Anonymous, Email/Password and Google on (and, for Google, the
// game's addresses in Authentication > Settings > Authorized domains); Firestore rules letting each player read and
// write their own smashycity/<uid> (README / the owner's message). Until then, or offline, status() says so and the
// game carries on, saving on this device. (Firebase's web settings below aren't secret: they name the project; what
// may be read or written is up to its rules. No analytics.)
const CONFIG={
 apiKey:'AIzaSyD1Y03WXB63ysihv8j8Xjjm4NkwHiAXZx0',
 authDomain:'onbase-public-vendor-test.firebaseapp.com',
 projectId:'onbase-public-vendor-test',
 storageBucket:'onbase-public-vendor-test.firebasestorage.app',
 messagingSenderId:'707962072102',
 appId:'1:707962072102:web:344c076ee6a4cc13320ae7'
}
const V='10.12.2',SDK=n=>`https://www.gstatic.com/firebasejs/${V}/firebase-${n}.js`
let A=null,F=null,auth=null,db=null,user=null,state='off',why='',timer=0,last='',hooks={}
// how it stands: off / starting / on / failed (why), and who you are
export const status=()=>({state,why,guest:!user||user.isAnonymous,email:user&&!user.isAnonymous?(user.email||user.displayName||'your account'):'',uid:user?.uid||''})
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
  if(!user)user=(await A.signInAnonymously(auth)).user
  const out=hooks.merge?.(await read())
  state='on';why=''
  if(out)write(out,true)
 }catch(e){state='failed';why=explain(e)}
 hooks.changed?.()
}
async function read(){const s=await F.getDoc(F.doc(db,'smashycity',user.uid));return s.exists()?s.data():null}
// write: a few seconds after the last change (now: straight away)
export function write(data,now=false){
 if(!user||!db||state!=='on')return
 const json=JSON.stringify(data);if(json===last)return
 clearTimeout(timer)
 timer=setTimeout(()=>{last=json;F.setDoc(F.doc(db,'smashycity',user.uid),{...data,updated:Date.now()}).catch(e=>{why=explain(e);state='failed';hooks.changed?.()})},now?0:4000)
}
// make an account out of the guest you are (the same record - nothing to merge): Google, or an email and password;
// if that Google account already has one, you're signed in to it instead (hooks.joined)
export async function makeAccount(kind,email,pass){
 if(!auth)throw new Error(why||'the cloud isn\'t on')
 try{
  if(kind==='google'){
   const p=new A.GoogleAuthProvider()
   try{user=(await A.linkWithPopup(auth.currentUser,p)).user}
   catch(e){
    if(!/credential-already-in-use|email-already-in-use/.test(e?.code||''))throw e
    const cred=A.GoogleAuthProvider.credentialFromError(e);user=(await A.signInWithCredential(auth,cred)).user;await joined();return
   }
  }else{
   user=(await A.linkWithCredential(auth.currentUser,A.EmailAuthProvider.credential(email,pass))).user
  }
  last='';state='on';why='';hooks.changed?.();hooks.saved?.()
 }catch(e){throw new Error(explain(e))}
}
// sign in to an account you already have (on another computer, or after signing out): its progress comes here
export async function signIn(kind,email,pass){
 if(!auth)throw new Error(why||'the cloud isn\'t on')
 try{
  user=kind==='google'?(await A.signInWithPopup(auth,new A.GoogleAuthProvider())).user:(await A.signInWithEmailAndPassword(auth,email,pass)).user
  await joined()
 }catch(e){throw new Error(explain(e))}
}
async function joined(){last='';state='on';why='';const out=hooks.joined?.(await read());if(out)write(out,true);hooks.changed?.()}
// sign out: your progress stays with your account; this computer goes back to being a new guest
export async function signOutNow(){
 if(!auth)return
 try{await A.signOut(auth);user=(await A.signInAnonymously(auth)).user;last='';hooks.left?.();hooks.changed?.()}catch(e){throw new Error(explain(e))}
}
export async function resetPassword(email){
 if(!auth)throw new Error(why||'the cloud isn\'t on')
 try{await A.sendPasswordResetEmail(auth,email)}catch(e){throw new Error(explain(e))}
}
