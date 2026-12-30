// The server owns both deadlines. A focused editor may extend the idle deadline
// only in response to user input, never a dashboard refresh or autosave.
(()=>{
  const idle=30*60*1000;
  let absolute=Infinity,deadline=0,lastSent=0,timer,pending=false,owner,lock;
  const admin=Boolean(document.querySelector('#loginPanel'));
  const request=(path,method='GET')=>fetch('/api/auth/'+path,{method,credentials:'same-origin',cache:'no-store',
    ...(method==='POST'?{headers:{'Content-Type':'application/json'},body:'{}'}:{})});
  function schedule(at){
    clearTimeout(timer);
    deadline=at;
    timer=setTimeout(check,Math.max(0,at-Date.now()));
  }
  function pause(){
    clearTimeout(timer);
    if(lock?.open)return;
    lock=document.createElement('dialog');
    lock.className='cms-lock';
    lock.setAttribute('aria-labelledby','cmsLockTitle');
    lock.innerHTML='<h2 id="cmsLockTitle">Workspace locked</h2><p>Sign in again in a separate tab using your CMS address, then return here to resume your work.</p><p role="status"></p><button type="button">Check sign-in</button>';
    lock.addEventListener('cancel',e=>e.preventDefault());
    if(admin){
      const link=document.createElement('a');
      link.href=location.pathname;
      link.target='_blank';link.rel='noopener';link.textContent='Open sign-in ↗';
      lock.lastElementChild.before(link);
    }
    lock.querySelector('button').onclick=()=>check(true);
    document.body.append(lock);lock.showModal();
  }
  function start(data){
    const at=Date.parse(data.idleExpiresAt);
    if(!data.user?.id||!Number.isFinite(at))return;
    if(owner&&owner!==data.user.id){
      pause();
      lock.querySelector('[role=status]').textContent='A different account is signed in. Reload to switch workspaces.';
      return;
    }
    owner=data.user.id;
    lock?.remove();lock=null;
    if(at<=Date.now())return pause();
    absolute=Date.parse(data.sessionExpiresAt)||Infinity;
    schedule(Math.min(absolute,at));
    warn(data.securityWarning);
  }
  function warn(message){
    if(admin&&message){
      const notice=document.createElement('p');
      notice.className='notice';notice.setAttribute('role','alert');
      notice.textContent=message;
      if(!document.querySelector('#cmsSessionWarning')){
        notice.id='cmsSessionWarning';
        document.querySelector('#cms .admin-main')?.prepend(notice);
      }
    }
  }
  async function check(manual=false){
    if(owner)pause();
    try{
      const response=await request('me');
      if(!response.ok)throw Error();
      start(await response.json());
    }catch{
      if(manual&&lock)lock.querySelector('[role=status]').textContent='Sign-in could not be verified. Try again after signing in.';
    }
  }
  async function activity(e){
    if(!e.isTrusted||!owner||lock||pending||document.hidden)return;
    const now=Date.now();
    if(now>=deadline)return check();
    if(now-lastSent<60000)return;
    pending=true;lastSent=now;
    try{
      const response=await request('activity','POST');
      if(response.status===401)return pause();
      if(response.ok&&!lock)schedule(Math.min(now+idle,absolute));
    }catch{ /* Keep the last confirmed deadline while offline. */ }
    finally{pending=false}
  }
  for(const event of ['keydown','pointerdown','wheel','input','touchstart'])
    document.addEventListener(event,activity,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&owner&&Date.now()>=deadline)check();
  });
  window.CmsSession={start,warn};
  if(!admin)check();
})();
