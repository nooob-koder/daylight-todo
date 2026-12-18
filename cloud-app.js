(() => {
  const $ = selector => document.querySelector(selector);
  const iconOptions=[['🦋','Butterfly'],['🕊️','Dove with leaves'],['🧚','Fairy'],['🌻','Sunflower'],['🧸','Teddy bear'],['🚀','Rocket'],['🎈','Balloon'],['🚁','Helicopter'],['☄️','Meteor'],['🛸','UFO'],['🏄','Surfer'],['🥷','Ninja'],['🏮','Lantern'],['🎯','Bullseye target'],['🎸','Guitar'],['👑','Crown'],['❄️','Snowflake'],['🔥','Fire'],['💰','Moneybag'],['🪄','Magic wand'],['🔮','Crystal ball'],['🦚','Peacock'],['🎀','Pink ribbon'],['💎','Diamond'],['💭','Thought bubble']];
  const iconChoices=iconOptions.map(([icon])=>icon),iconLabels=Object.fromEntries(iconOptions);
  const profileIconFor=profile=>iconChoices.includes(profile?.icon)?profile.icon:iconChoices[0];
  const directionalProfileIcons=new Set(iconChoices);
  const reverseFacingProfileIcons=new Set(['🚁','☄️','🏄','🪄']);
  const dateKey = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const todayKey = dateKey(new Date());
  const fromDateKey = value => { const [y,m,d]=value.split('-').map(Number); return new Date(y,m-1,d); };
  const formatDate = (value, options={weekday:'short',month:'short',day:'numeric'}) => fromDateKey(value).toLocaleDateString(undefined,options);
  const timeLabel = value => { if(!value)return ''; const [h,m]=value.split(':').map(Number); return new Date(2000,0,1,h,m).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}); };
  const html = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const localKey = 'daylight.appearance';
    const startupParams=new URLSearchParams(location.search);
  let db=null, supabaseConfig={url:'',publishableKey:''}, authUser=null, currentProfile=null, profiles=[], selectedProfileId=null, tasks=[], view='important', editingId=null, voiceDraft=null, recognition=null, notificationWorker=null, toastTimer=null, autoThemeTimer=null, tabTransitionTimer=null, signupIcon=iconChoices[0], adminCreateIcon=iconChoices[0], remindersInFlight=new Set(), pushSubscriptionActive=false, swipeGesture=null, searchQuery='', categoryFilter='', showAllActiveTasks=false, collapsedDateGroups=new Set(), calendarViewOpen=false, calendarMonthDate=new Date(), calendarSelectedDate=todayKey, calendarOverdueMode=false, showCompletedInCalendar=false, showRepeatingInCalendar=true, defaultCalendarView=false, calendarExpanded=false, calendarSlideDirection=0, calendarSwipe=null, taskShortcutPending=['new-task','new-task-voice'].includes(startupParams.get('action')), voiceShortcutPending=startupParams.get('action')==='new-task-voice', deferredInstallPrompt=null, pendingSnoozeTask=null, pendingSnoozeTasks=[], appSettings={allow_signups:true,voice_entry_enabled:true,reminders_enabled:true,announcement_text:''}, passwordResetRequests=[], adminResetTarget=null, swRegistration=null, pendingSwWorker=null, swUpdateDismissed=false, lastSwCheckAt=0, pendingRememberLogin=false, addingAccountMode=false;
  const deviceSessionsKey='sunshine.device-sessions';
  function loadDeviceSessions(){try{const list=JSON.parse(localStorage.getItem(deviceSessionsKey)||'[]');return Array.isArray(list)?list.filter(item=>item&&item.id&&item.refresh_token):[]}catch{return[]}}
  function saveDeviceSessions(list){try{localStorage.setItem(deviceSessionsKey,JSON.stringify(list||[]))}catch{}}
  function upsertDeviceSession(profile,session){
    if(!profile?.id||!session?.refresh_token)return;
    const list=loadDeviceSessions().filter(item=>item.id!==profile.id);
    list.unshift({id:profile.id,username:profile.username,display_name:profile.display_name||profile.username,icon:profileIconFor(profile),role:profile.role,access_token:session.access_token||'',refresh_token:session.refresh_token,updated_at:Date.now()});
    saveDeviceSessions(list);
  }
  function removeDeviceSession(profileId){if(!profileId)return;saveDeviceSessions(loadDeviceSessions().filter(item=>item.id!==profileId))}
  function updateDeviceSessionTokens(session){
    if(!session?.user?.id||!session?.refresh_token)return;
    const list=loadDeviceSessions(),index=list.findIndex(item=>item.id===session.user.id);
    if(index<0)return;
    list[index]={...list[index],access_token:session.access_token||list[index].access_token,refresh_token:session.refresh_token,updated_at:Date.now()};
    saveDeviceSessions(list);
  }
  async function syncActiveDeviceSession(){
    if(!db||!currentProfile?.id)return;
    if(!loadDeviceSessions().some(item=>item.id===currentProfile.id))return;
    const {data}=await db.auth.getSession();
    if(data?.session)upsertDeviceSession(currentProfile,data.session);
  }
  async function rememberCurrentProfileOnDevice(){
    if(!db||!currentProfile?.id)return;
    const {data}=await db.auth.getSession();
    if(data?.session)upsertDeviceSession(currentProfile,data.session);
  }
  const isAdminProfile=()=>currentProfile?.role==='admin';

const offlineDbName='sunshine-offline-v1';let offlineDbPromise;
  function offlineDb(){if(!('indexedDB'in window))return Promise.reject(new Error('Offline storage is unavailable'));if(!offlineDbPromise)offlineDbPromise=new Promise((resolve,reject)=>{const request=indexedDB.open(offlineDbName,1);request.onupgradeneeded=()=>{const store=request.result.createObjectStore('records',{keyPath:'key'});store.createIndex('kind','kind',{unique:false})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});return offlineDbPromise}
  async function offlineGet(key){const database=await offlineDb();return new Promise((resolve,reject)=>{const request=database.transaction('records').objectStore('records').get(key);request.onsuccess=()=>resolve(request.result?.value);request.onerror=()=>reject(request.error)})}
  async function offlinePut(key,kind,value){const database=await offlineDb();return new Promise((resolve,reject)=>{const request=database.transaction('records','readwrite').objectStore('records').put({key,kind,value});request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error)})}
  async function offlineDelete(key){const database=await offlineDb();return new Promise((resolve,reject)=>{const request=database.transaction('records','readwrite').objectStore('records').delete(key);request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error)})}
  const snapshotKey=id=>`tasks:${id}`,profileCacheKey=id=>`profile:${id}`,queueKey=id=>`change:${id}`;
  function profileName(profile){return String(profile?.display_name||profile?.username||'').trim()}
  function setOfflineIndicator(){const node=$('#offlineStatus');if(!node)return;if(!navigator.onLine||localStorage.getItem('sunshine.pending-changes'))node.dataset.pending='true';node.hidden=navigator.onLine&&!node.dataset.pending;node.textContent=navigator.onLine?(node.dataset.pending?'Changes waiting to sync':''):'Offline · changes will sync when you’re back online'}
  async function cachedTasks(profileId){return await offlineGet(snapshotKey(profileId))||[]}
  async function cacheProfiles(list){await Promise.all((list||[]).map(profile=>offlinePut(profileCacheKey(profile.id),'profile',profile)));await offlinePut('profile-index','profile-index',(list||[]).map(profile=>profile.id))}
  async function enqueueChange(change){const items=await offlineGet('pending-changes')||[];items.push({...change,queue_id:crypto.randomUUID()});await offlinePut('pending-changes','queue',items);try{localStorage.setItem('sunshine.pending-changes','1')}catch{}const node=$('#offlineStatus');if(node)node.dataset.pending='true';setOfflineIndicator()}
  async function patchLocalTask(id,changes,base){const rows=await cachedTasks(selectedProfileId);const index=rows.findIndex(row=>row.id===id);if(index>=0)rows[index]={...rows[index],...changes};else if(base)rows.push({...base,...changes});await offlinePut(snapshotKey(selectedProfileId),'tasks',rows)}
  async function persistTaskUpdate(task,changes){const userId=task.user_id||selectedProfileId;tasks=collapseRepeatSeries(tasks.some(item=>item.id===task.id)?tasks.map(item=>item.id===task.id?{...item,...changes}:item):[...tasks,row]);render();const localWrite=patchLocalTask(task.id,changes,task);if(navigator.onLine){const {error}=await db.from('tasks').update(changes).eq('id',task.id).eq('user_id',userId);await localWrite;if(!error)return true;console.warn('Task update deferred until online.',error)}else await localWrite;await enqueueChange({type:'update',user_id:userId,id:task.id,changes});return true}
  async function persistTaskInsert(row){row={...row,id:row.id||crypto.randomUUID()};tasks=collapseRepeatSeries([...tasks,row]);render();const localWrite=(async()=>{const rows=await cachedTasks(row.user_id);rows.push(row);await offlinePut(snapshotKey(row.user_id),'tasks',rows)})();if(navigator.onLine){const {error}=await db.from('tasks').insert(row);await localWrite;if(!error)return row;console.warn('Task insert deferred until online.',error)}else await localWrite;await enqueueChange({type:'upsert',user_id:row.user_id,row});return row}
  async function persistTaskDelete(userId,selector){const matches=row=>selector.type==='id'?row.id===selector.id:selector.type==='ids'?selector.ids.includes(row.id):selector.type==='series'?row.repeat_series_id===selector.repeat_series_id:selector.type==='completed'?row.done:false;tasks=collapseRepeatSeries(tasks.filter(row=>!matches(row)));render();const localWrite=(async()=>{const rows=await cachedTasks(userId);await offlinePut(snapshotKey(userId),'tasks',rows.filter(row=>!matches(row)))})();if(navigator.onLine){let query=db.from('tasks').delete().eq('user_id',userId);if(selector.type==='id')query=query.eq('id',selector.id);else if(selector.type==='ids')query=query.in('id',selector.ids);else if(selector.type==='series')query=query.eq('repeat_series_id',selector.repeat_series_id);else query=query.eq('done',true);const {error}=await query;await localWrite;if(!error)return true;console.warn('Task deletion deferred until online.',error)}else await localWrite;await enqueueChange({type:'delete',user_id:userId,selector});return true}
  async function restoreDeletedTask(userId,row){const cached=await cachedTasks(userId),restored=[...cached.filter(item=>item.id!==row.id),row];await offlinePut(snapshotKey(userId),'tasks',restored);if(selectedProfileId===userId){tasks=collapseRepeatSeries([...tasks.filter(item=>item.id!==row.id),row]);render()}const queued=await offlineGet('pending-changes')||[],deletePending=queued.some(item=>{if(item.type!=='delete'||item.user_id!==userId)return false;const selector=item.selector||{};return selector.type==='id'&&selector.id===row.id||selector.type==='ids'&&selector.ids.includes(row.id)||selector.type==='completed'&&row.done});if(navigator.onLine&&!deletePending){const {error}=await db.from('tasks').upsert(row,{onConflict:'id'});if(!error){showToast('Task restored.');return}console.warn('Task restoration queued until online.',error)}await enqueueChange({type:'upsert',user_id:userId,row});if(navigator.onLine)syncPendingChanges();showToast('Task restored · syncing when online')}
  let syncingChanges=false;
  async function syncPendingChanges(){if(!db||!navigator.onLine||syncingChanges)return;syncingChanges=true;try{const queue=await offlineGet('pending-changes')||[];while(queue.length){const item=queue[0];let result;if(item.type==='profile-name')result=await db.from('profiles').update({display_name:item.display_name}).eq('id',item.user_id);else if(item.type==='upsert')result=await db.from('tasks').upsert(item.row,{onConflict:'id'});else if(item.type==='update')result=await db.from('tasks').update(item.changes).eq('id',item.id).eq('user_id',item.user_id);else{let query=db.from('tasks').delete().eq('user_id',item.user_id);if(item.selector.type==='id')query=query.eq('id',item.selector.id);else if(item.selector.type==='ids')query=query.in('id',item.selector.ids);else if(item.selector.type==='series')query=query.eq('repeat_series_id',item.selector.repeat_series_id);else query=query.eq('done',true);result=await query}if(result.error)throw result.error;queue.shift();await offlinePut('pending-changes','queue',queue)}try{localStorage.removeItem('sunshine.pending-changes')}catch{}const node=$('#offlineStatus');if(node){delete node.dataset.pending;setOfflineIndicator()}if(selectedProfileId)await loadTasks()}catch(error){console.warn('Offline changes will retry.',error)}finally{syncingChanges=false;setOfflineIndicator()}}
  window.addEventListener('online',()=>{setOfflineIndicator();syncPendingChanges();checkForAppUpdate(true)});window.addEventListener('offline',setOfflineIndicator);

  function setStatus(message, isError=false){const node=$('#authStatus');node.textContent=message;node.classList.toggle('error',isError)}
  function syncSignupAvailability(){const allowed=appSettings.allow_signups!==false;$('#signupPausedNote').hidden=allowed;$('#signupFields').hidden=!allowed}
  function showAuth(mode='login'){ $('#authGate').hidden=false;$('#appShell').hidden=true;$('#floatingActions').hidden=true;$('#loginForm').hidden=mode!=='login';$('#signupForm').hidden=mode!=='signup';$('#forgotForm').hidden=mode!=='forgot';$('.auth-tabs').hidden=mode==='forgot';$('#loginTab').classList.toggle('active',mode==='login');$('#signupTab').classList.toggle('active',mode==='signup');$('#authHeading').textContent=mode==='login'?(addingAccountMode?'Add another account':'Welcome back'):mode==='signup'?'Create your profile':'Reset your PIN';$('#authCopy').textContent=mode==='login'?(addingAccountMode?'Sign in to switch profiles easily on this device.':'Sign in to open your personal task list.'):mode==='signup'?'Choose a username, PIN, and profile icon.':'Enter your username to send a reset request to Admin.';if(mode==='login'){const remember=$('#loginRemember');if(remember)remember.checked=addingAccountMode;const cancelRow=$('#cancelAddAccountRow');if(cancelRow)cancelRow.hidden=!addingAccountMode}if(mode==='signup')syncSignupAvailability();setStatus(''); }
  function usernameEmail(username){return `${username.trim().toLowerCase()}@daylight-todo-nooob-koder.vercel.app`}
  function legacyUsernameEmail(username){return `${username.trim().toLowerCase()}@users.example.com`}
  function usernameError(username){return /^[A-Za-z0-9_]{3,24}$/.test(username)?'':'Use 3–24 letters, numbers, or underscores for your username.'}
  function setConfigError(message){$('#authHeading').textContent='One quick setup step';$('#authCopy').textContent=message;$('#loginForm').hidden=true;$('#signupForm').hidden=true;$('#forgotForm').hidden=true;$('.auth-tabs').hidden=true;setStatus('The app needs its Supabase project settings before profiles can sign in.',true)}

  function applyAppearance(){let prefs={};try{prefs=JSON.parse(localStorage.getItem(localKey)||'{}')}catch{}const requestedMode=prefs.mode||'light',hour=new Date().getHours(),effectiveMode=requestedMode==='auto'?(hour>=6&&hour<18?'light':'dark'):requestedMode;document.documentElement.dataset.theme=effectiveMode;document.documentElement.dataset.scheme=prefs.scheme==='indigo'?'white':(prefs.scheme||'sage');const meta=$('meta[name="theme-color"]');if(meta)meta.content=effectiveMode==='dark'?'#000000':'#ffffff';document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.mode===requestedMode));document.querySelectorAll('[data-scheme]').forEach(b=>b.classList.toggle('selected',b.dataset.scheme===document.documentElement.dataset.scheme));const toggle=$('#floatingMotionToggle');if(toggle)toggle.checked=prefs.floating!==false;setFloatingMode(prefs.floating!==false);showCompletedInCalendar=prefs.showCompletedInCalendar===true;const calDoneToggle=$('#showCompletedInCalendarToggle');if(calDoneToggle)calDoneToggle.checked=showCompletedInCalendar;defaultCalendarView=prefs.defaultCalendarView===true;const calDefaultToggle=$('#defaultCalendarToggle');if(calDefaultToggle)calDefaultToggle.checked=defaultCalendarView;showRepeatingInCalendar=prefs.showRepeatingInCalendar!==false;const calRepeatToggle=$('#showRepeatingInCalendarToggle');if(calRepeatToggle)calRepeatToggle.checked=showRepeatingInCalendar;clearTimeout(autoThemeTimer);if(requestedMode==='auto'){const next=new Date();if(hour<6)next.setHours(6,0,0,100);else if(hour<18)next.setHours(18,0,0,100);else{next.setDate(next.getDate()+1);next.setHours(6,0,0,100)}autoThemeTimer=setTimeout(applyAppearance,Math.max(1000,next.getTime()-Date.now()))}}
  function updateAppearance(key,value){let prefs={};try{prefs=JSON.parse(localStorage.getItem(localKey)||'{}')}catch{}prefs[key]=value;localStorage.setItem(localKey,JSON.stringify(prefs));applyAppearance()}
  function showToast(message,actionLabel='',action=null,durationMs=null){
    const node=$('#toast');node.replaceChildren();
    const copy=document.createElement('span');copy.textContent=message;node.append(copy);
    const hasAction=!!(actionLabel&&action),sticky=durationMs===0;
    node.classList.toggle('has-action',hasAction||sticky);
    if(hasAction){
      const button=document.createElement('button');button.type='button';button.className='toast-action';button.textContent=actionLabel;
      button.addEventListener('click',async()=>{clearTimeout(toastTimer);node.classList.remove('show','has-action');await action()},{once:true});
      node.append(button);
    }
    if(sticky){
      const dismiss=document.createElement('button');dismiss.type='button';dismiss.className='toast-dismiss';dismiss.setAttribute('aria-label','Dismiss');dismiss.textContent='×';
      dismiss.addEventListener('click',()=>{clearTimeout(toastTimer);node.classList.remove('show','has-action');node.replaceChildren();if(pendingSwWorker)swUpdateDismissed=true},{once:true});
      node.append(dismiss);
    }
    node.classList.add('show');clearTimeout(toastTimer);
    if(!sticky){
      const wait=typeof durationMs==='number'?durationMs:(action?6000:2500);
      toastTimer=setTimeout(()=>{
        node.classList.remove('show','has-action');node.replaceChildren();
        if(pendingSwWorker&&!swUpdateDismissed)promptForAppUpdate(pendingSwWorker);
      },wait);
    }
  }
  function promptForAppUpdate(worker){
    if(!worker||!('serviceWorker'in navigator)||!navigator.serviceWorker.controller)return;
    if(pendingSwWorker!==worker){pendingSwWorker=worker;swUpdateDismissed=false}
    if(swUpdateDismissed)return;
    showToast('A new version of Sunshine is ready.','Refresh',()=>{
      swUpdateDismissed=true;
      try{worker.postMessage({type:'SKIP_WAITING'})}catch{}
      setTimeout(()=>{if(!window.__sunshineControllerRefresh){window.__sunshineControllerRefresh=true;location.reload()}},600);
    },0);
  }
  function watchSwRegistration(reg){
    if(!reg||swRegistration===reg)return reg;
    swRegistration=reg;
    if(reg.waiting)promptForAppUpdate(reg.waiting);
    reg.addEventListener('updatefound',()=>{
      const installing=reg.installing;if(!installing)return;
      installing.addEventListener('statechange',()=>{
        if(installing.state==='installed'&&navigator.serviceWorker.controller)promptForAppUpdate(installing);
      });
    });
    return reg;
  }
  function checkForAppUpdate(force=false){
    if(!swRegistration||!navigator.onLine)return;
    const now=Date.now();if(!force&&now-lastSwCheckAt<30_000)return;
    lastSwCheckAt=now;swRegistration.update().catch(()=>{});
  }
  function setupServiceWorkerUpdates(){
    if(!('serviceWorker'in navigator)||!window.isSecureContext)return;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      if(window.__sunshineControllerRefresh)return;
      window.__sunshineControllerRefresh=true;
      location.reload();
    });
    navigator.serviceWorker.register('./sw.js').then(reg=>{watchSwRegistration(reg);checkForAppUpdate(true)}).catch(error=>console.warn('Offline app setup unavailable.',error));
  }
  const categoryEmojiMap=[
    {label:'Work',keys:['work','job','meeting','office','client'],icons:['💼','📊','🖥️']},
    {label:'Health',keys:['health','doctor','medicine','gym','fitness'],icons:['💪','🩺','🍳']},
    {label:'Study',keys:['study','school','book','learn','exam'],icons:['📚','✏️','🎓']},
    {label:'Errands',keys:['errand','shop','buy','grocery','store'],icons:['🛒','📦','🚗']},
    {label:'Home & family',keys:['family','home','house','clean','cook'],icons:['🏠','🥗','❤️']},
    {label:'Money',keys:['money','bill','bank','pay','finance'],icons:['💰','🏦','💳']},
    {label:'Travel',keys:['travel','trip','flight','holiday'],icons:['✈️','🧳','🌍']},
    {label:'Personal',keys:['personal','self','hobby','friend'],icons:['✨','💛','🌱']}
  ];
  let categoryEmojiIndex=0, categoryEmojiWasChosen=false;
  function emojiSuggestions(category){
    const value=(category||'').toLowerCase();
    const match=categoryEmojiMap.find(item=>item.keys.some(key=>value.includes(key)));
    return match?.icons||['📌','⭐','📝'];
  }
  function refreshCategoryEmoji(force=false){
    const button=$('#categoryEmoji');if(!button)return;
    const choices=emojiSuggestions($('#taskCategory').value);
    if(force||!categoryEmojiWasChosen){categoryEmojiIndex=0;button.textContent=choices[0]}
    button.dataset.choices=choices.join('|');button.setAttribute('aria-label',`Category emoji ${button.textContent}; tap to change`);
  }
  function paintCategoryEmojiPicker(){const picker=$('#categoryEmojiPicker'),selected=$('#categoryEmoji').textContent;picker.innerHTML=categoryEmojiMap.map(group=>`<div class="emoji-category-group"><div class="emoji-category-title">${html(group.label)}</div><div class="emoji-category-options">${group.icons.map(icon=>`<button type="button" class="emoji-choice ${selected===icon?'selected':''}" role="option" aria-label="${html(group.label)}: ${html(icon)}" aria-selected="${selected===icon?'true':'false'}" data-category-emoji="${html(icon)}" data-category="${html(group.label)}">${html(icon)}</button>`).join('')}</div></div>`).join('')+`<div class="emoji-category-group"><div class="emoji-category-title">General</div><div class="emoji-category-options">${['📌','⭐','📝'].map(icon=>`<button type="button" class="emoji-choice ${selected===icon?'selected':''}" role="option" aria-label="General: ${icon}" aria-selected="${selected===icon?'true':'false'}" data-category-emoji="${icon}" data-category="General">${icon}</button>`).join('')}</div></div>`}
  function chooseCategoryEmoji(event){const button=event.target.closest('[data-category-emoji]');if(!button)return;categoryEmojiWasChosen=true;$('#taskCategory').value=button.dataset.category;$('#categoryEmoji').textContent=button.dataset.categoryEmoji;refreshCategoryEmoji();$('#categoryEmojiPicker').hidden=true;$('#categoryEmoji').setAttribute('aria-expanded','false');paintCategoryEmojiPicker()}
    function renderProfileIconSettings(){
    const holder=$('#profileIconSettings');if(!holder)return;
    holder.innerHTML=iconChoices.map(icon=>`<button class="profile-icon-choice ${icon===profileIconFor(currentProfile)?'selected':''}" type="button" data-profile-icon="${icon}" aria-label="Use profile icon ${html(iconLabels[icon])}" title="${html(iconLabels[icon])}" aria-pressed="${icon===profileIconFor(currentProfile)?'true':'false'}">${icon}</button>`).join('');
  }
  async function saveProfileIcon(event){
    const button=event.target.closest('[data-profile-icon]');if(!button)return;
    const icon=button.dataset.profileIcon;if(icon===currentProfile?.icon)return;
    button.disabled=true;
    const {error}=await db.rpc('update_own_profile_icon',{p_icon:icon});
    button.disabled=false;
    if(error){console.error(error);showToast('Could not update your profile icon.');return}
    currentProfile.icon=icon;
    syncActiveDeviceSession();
    renderProfileControls();render();renderProfileIconSettings();showToast('Profile icon updated.');
  }
  async function saveDisplayName(){const value=$('#displayName').value.trim();if(!value||value.length>40){showToast('Enter a name between 1 and 40 characters.');return}currentProfile.display_name=value;profiles=profiles.map(profile=>profile.id===currentProfile.id?{...profile,display_name:value}:profile);await offlinePut(profileCacheKey(currentProfile.id),'profile',currentProfile);syncActiveDeviceSession();renderProfileControls();render();if(navigator.onLine){const {error}=await db.from('profiles').update({display_name:value}).eq('id',currentProfile.id);if(!error){showToast('Display name updated.');return}console.warn('Display name change queued.',error)}await enqueueChange({type:'profile-name',user_id:currentProfile.id,display_name:value});showToast('Name saved here · syncs when online')}
  function syncScheduleLabels(){const date=$('#taskDate').value,time=$('#taskTime').value;$('#datePickerLabel').textContent=date?formatDate(date,{month:'short',day:'numeric'}):'Date';$('#timePickerLabel').textContent=time?timeLabel(time):'Time';$('#datePickerToggle').setAttribute('aria-label',date?`Change date, ${formatDate(date,{weekday:'long',month:'long',day:'numeric'})}`:'Choose date');$('#timePickerToggle').setAttribute('aria-label',time?`Change time, ${timeLabel(time)}`:'Choose time')}
  function openNativePicker(inputId){const input=$(`#${inputId}`);input.hidden=false;input.focus();try{if(input.showPicker)input.showPicker();else input.click()}catch{input.click()}}
    function isInstalledApp(){return window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}
  function isGoogleChrome(){const ua=navigator.userAgent;return /(?:Chrome|Chromium)\//i.test(ua)&&!/(?:Edg|OPR|Brave|SamsungBrowser)\//i.test(ua)}
  function updateInstallButton(){const button=$('#installApp');if(button)button.hidden=isInstalledApp()}
  function showInstallHelp(title,message){const modal=$('#installHelpModal');if(!modal){showToast(message);return}$('#installHelpTitle').textContent=title;$('#installHelpText').textContent=message;openModal(modal)}
  async function installSunshine(){
    if(isInstalledApp()){updateInstallButton();return}
    if(isGoogleChrome()&&deferredInstallPrompt){
      const prompt=deferredInstallPrompt;deferredInstallPrompt=null;
      try{await prompt.prompt();const choice=await prompt.userChoice;updateInstallButton();if(choice.outcome==='accepted')showToast('Sunshine is installing');return}
      catch(error){console.warn('Chrome install prompt failed.',error);showInstallHelp('Install Sunshine in Chrome','Open Chrome’s menu and choose “Install app” or “Add to Home screen.”');return}
    }
    if(!isGoogleChrome()){showInstallHelp('Open Sunshine in Google Chrome','Please try this action with Google Chrome.');return}
    showInstallHelp('Install Sunshine in Chrome','Chrome has not offered the install prompt yet. Open Chrome’s menu and choose “Install app” or “Add to Home screen.”')
  }
  function setupSchedulePickers(){[['datePickerToggle','taskDate'],['timePickerToggle','taskTime']].forEach(([buttonId,inputId])=>{$(`#${buttonId}`).addEventListener('click',()=>openNativePicker(inputId));$(`#${inputId}`).addEventListener('change',()=>{$(`#${inputId}`).hidden=true;syncScheduleLabels()});$(`#${inputId}`).addEventListener('blur',()=>{if($(`#${inputId}`).value)$(`#${inputId}`).hidden=true})})}
  const modalCloseTimers=new WeakMap(),modalClosePromises=new WeakMap();
  const modalOpenerByBackdrop=new WeakMap();
  function openModal(backdrop,focusTarget=null){const timer=modalCloseTimers.get(backdrop);if(timer)clearTimeout(timer);modalCloseTimers.delete(backdrop);modalClosePromises.delete(backdrop);if(backdrop.hidden)modalOpenerByBackdrop.set(backdrop,document.activeElement);backdrop.classList.remove('is-closing');backdrop.querySelector('.modal')?.classList.remove('sheet-resting','is-sheet-dragging');const panel=backdrop.querySelector('.modal');panel?.querySelectorAll('.preferences-scroll').forEach(scrollArea=>scrollArea.scrollTop=0);panel?.querySelector('#profileIconSettings')?.scrollTo(0,0);panel?.style.removeProperty('--sheet-drag-y');panel?.style.removeProperty('transition');backdrop.hidden=false;void backdrop.offsetWidth;requestAnimationFrame(()=>{const modal=backdrop.querySelector('[role="dialog"]');(focusTarget||modal?.querySelector('input:not([hidden]),button:not([hidden]),select:not([hidden]),textarea:not([hidden]),[tabindex]:not([tabindex="-1"])')||modal)?.focus()})}
  function closeModal(backdrop,restoreFocus=true){if(!backdrop||backdrop.hidden)return Promise.resolve();const pending=modalClosePromises.get(backdrop);if(pending)return pending;backdrop.classList.add('is-closing');$('#categoryEmojiPicker').hidden=true;$('#categoryEmoji').setAttribute('aria-expanded','false');const promise=new Promise(resolve=>{const closeDelay=window.matchMedia('(prefers-reduced-motion: reduce)').matches?100:230;const id=setTimeout(()=>{backdrop.hidden=true;const panel=backdrop.querySelector('.modal');panel?.classList.remove('sheet-resting','is-sheet-dragging');panel?.style.removeProperty('--sheet-drag-y');panel?.style.removeProperty('transition');backdrop.classList.remove('is-closing');modalCloseTimers.delete(backdrop);modalClosePromises.delete(backdrop);const opener=modalOpenerByBackdrop.get(backdrop);if(restoreFocus&&opener?.isConnected)opener.focus();resolve()},closeDelay);modalCloseTimers.set(backdrop,id)});modalClosePromises.set(backdrop,promise);return promise}

  function setupSheetHandles(){
    document.querySelectorAll('.modal').forEach(modal=>{
      if(modal.querySelector('.sheet-handle'))return;
      const handle=document.createElement('button');
      handle.type='button';handle.className='sheet-handle';handle.setAttribute('aria-label','Swipe down or tap to close');
      handle.innerHTML='<span aria-hidden="true"></span>';modal.insertBefore(handle,modal.firstChild);
      let startY=0,startAt=0,moved=false,suppressClick=false;
      handle.addEventListener('pointerdown',event=>{
        if(event.pointerType==='mouse'&&event.button!==0)return;
        startY=event.clientY;startAt=performance.now();moved=false;
        modal.classList.add('is-sheet-dragging');
        try{handle.setPointerCapture(event.pointerId)}catch{}
      });
      handle.addEventListener('pointermove',event=>{
        if(!modal.classList.contains('is-sheet-dragging'))return;
        const distance=Math.max(0,event.clientY-startY);if(distance>5)moved=true;
        modal.style.setProperty('--sheet-drag-y',Math.min(distance,420)+'px');
      });
      const finish=event=>{
        if(!modal.classList.contains('is-sheet-dragging'))return;
        const distance=Math.max(0,event.clientY-startY),elapsed=Math.max(1,performance.now()-startAt),fast=distance>28&&distance/elapsed>.62;
        modal.classList.remove('is-sheet-dragging');
        suppressClick=moved;
        if(distance>96||fast){modal.style.setProperty('--sheet-drag-y',Math.min(distance,420)+'px');modal.classList.remove('sheet-resting');closeModal(modal.closest('.modal-backdrop'))}
        else{modal.classList.add('sheet-resting');modal.style.transition='transform 220ms cubic-bezier(.22,1,.36,1)';modal.style.setProperty('--sheet-drag-y','0px');setTimeout(()=>{modal.style.removeProperty('--sheet-drag-y');modal.style.removeProperty('transition')},240)}
        if(suppressClick)setTimeout(()=>{suppressClick=false},350);
      };
      handle.addEventListener('pointerup',finish);handle.addEventListener('pointercancel',finish);
      handle.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopPropagation();return}closeModal(modal.closest('.modal-backdrop'))});
    });
  }
  function syncReminderLabel(){
    const chip=$('#reminderChip'),btn=$('#reminderTimeToggle'),lbl=$('#reminderTimeLabel'),input=$('#taskReminderAt'),chk=$('#taskReminder');
    if(!chip||!btn||!lbl||!input||!chk)return;
    chip.classList.toggle('is-off',!chk.checked);
    if(!chk.checked){lbl.textContent='Off';btn.classList.remove('has-custom');return}
    if(input.value){
      const d=new Date(input.value);
      if(!Number.isNaN(d.getTime())){
        lbl.textContent=d.toLocaleDateString(undefined,{month:'short',day:'numeric'})+' · '+d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
        btn.classList.add('has-custom');
        return;
      }
    }
    lbl.textContent='At task time';
    btn.classList.remove('has-custom');
  }
  function openTask(task=null){if(isAdminProfile())return;editingId=task?.id||null;$('#taskDate').hidden=true;$('#taskTime').hidden=true;$('#deleteTask').hidden=!task;$('#taskTitle').value=task?.title||'';$('#taskDate').value=task?.task_date||task?.date||todayKey;$('#taskTime').value=(task?.task_time||task?.time||'09:00').slice(0,5);syncScheduleLabels();$('#taskImportant').checked=task?task.task_group==='important':false;$('#taskRepeat').value=task?.repeat_frequency||'none';$('#completionControl').hidden=!task||!task.done;$('#taskCompleted').checked=!!task?.done;$('#taskCategory').value=task?.category||'';categoryEmojiWasChosen=!!task?.category_emoji;$('#taskReminder').checked=appSettings.reminders_enabled?(task?.reminder??true):false;const remInput=$('#taskReminderAt');if(remInput){remInput.hidden=true;let customVal='';if(task?.scheduled_at){const baseIso=new Date((task.task_date||todayKey)+'T'+(task.task_time||'09:00').slice(0,5)+':00').toISOString();if(Math.abs(new Date(task.scheduled_at).getTime()-new Date(baseIso).getTime())>60000){const d=new Date(task.scheduled_at);if(!Number.isNaN(d.getTime())){const pad=n=>String(n).padStart(2,'0');customVal=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`}}}remInput.value=customVal}syncReminderLabel();refreshCategoryEmoji(true);if(task?.category_emoji)$('#categoryEmoji').textContent=task.category_emoji;$('#modalTitle').textContent=task?'Edit task':'Add a task';$('#taskHeaderSave').setAttribute('aria-label',task?'Save changes':'Save task');$('#taskHeaderSave').title=task?'Save changes':'Save task';updateReminderHint();$('#categoryEmojiPicker').hidden=true;$('#categoryEmoji').setAttribute('aria-expanded','false');openModal($('#taskModal'),$('#taskTitle'))}
      function clearLaunchAction(){const url=new URL(location.href);url.searchParams.delete('action');history.replaceState(null,'',url.pathname+url.search+url.hash)}
function openPendingTaskShortcut(){if(isAdminProfile()||!taskShortcutPending||!currentProfile)return;taskShortcutPending=false;const startVoice=voiceShortcutPending&&appSettings.voice_entry_enabled;voiceShortcutPending=false;clearLaunchAction();openTask();if(startVoice)setTimeout(startVoiceIntoTask,220)}
function updateReminderHint(permission=('Notification'in window?Notification.permission:'unsupported')){const note=$('#permissionNote');if(!note)return;if(permission==='denied')note.textContent='Notifications are blocked. Allow them in this site’s settings near the address bar.';else if(permission==='unsupported')note.textContent='This browser does not support desktop notifications.';else if(permission==='granted')note.textContent='Notifications are on. Keep Sunshine open to receive reminders.';else note.textContent='Allow notifications when your browser asks. Keep Sunshine open to receive reminders.';}
  async function permissionForReminders(){if(!('Notification'in window)){updateReminderHint('unsupported');return 'unsupported'}let permission=Notification.permission;if(permission==='default'){try{permission=await Notification.requestPermission()}catch{permission=Notification.permission}}updateReminderHint(permission);return permission;}
  function getNotificationWorker(){if(!('serviceWorker'in navigator)||!window.isSecureContext)return Promise.resolve(null);if(!notificationWorker)notificationWorker=navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).catch(()=>null);return notificationWorker}
    async function showReminder(task){if(!('Notification'in window)||Notification.permission!=='granted')return false;const options={body:'',tag:`${task.user_id}-${task.id}`,renotify:false,actions:[{action:'snooze',title:'Snooze'},{action:'complete',title:'Mark complete'}],data:{taskId:task.id,userId:task.user_id,url:'/'}};try{const reg=await getNotificationWorker();if(reg?.showNotification){try{await reg.showNotification(task.title,options);return true}catch(error){console.warn('Service worker notification failed; trying the page.',error)}}new Notification(task.title,options);return true}catch(error){console.warn('Unable to display task reminder.',error);return false}}
  const pushVapidPublicKey='BA-PcdfdAr0PKiNsKvc3ODAPfT_zWhC51hygCnUn1lZEzb-NwFmhaaPjQTgZE5zdnnqRAgRZrUeiyKIMt5RCyjE';
  function pushKeyBytes(value){const padded=value.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(value.length/4)*4,'=');return Uint8Array.from(atob(padded),char=>char.charCodeAt(0))}
  function isIOSDevice(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
  function isIOSInstalled(){return window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}
  function updatePushHelp(message){const help=$('#pushHelp');if(help)help.textContent=message}
  async function refreshPushState(){
    pushSubscriptionActive=false;const button=$('#enablePush');if(!button||isAdminProfile()||!appSettings.reminders_enabled)return;
    if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window)||!window.isSecureContext){button.disabled=true;button.textContent='Background reminders unavailable';updatePushHelp('This browser does not support background reminders.');return}
    if(isIOSDevice()&&!isIOSInstalled()){button.disabled=true;button.textContent='Add Sunshine to Home Screen';updatePushHelp('On iPhone or iPad, add Sunshine to your Home Screen first, then open it there to enable reminders.');return}
    if(authUser&&selectedProfileId!==authUser.id){button.disabled=true;button.textContent='Sign in as this profile';updatePushHelp('Background reminders are managed by each profile on its own signed-in devices.');return}
    button.disabled=false;
    try{
      const reg=await getNotificationWorker(),sub=await reg?.pushManager?.getSubscription();
      if(sub&&authUser&&selectedProfileId===authUser.id){
        const {error}=await db.from('push_subscriptions').upsert({user_id:authUser.id,endpoint:sub.endpoint,subscription:sub.toJSON(),updated_at:new Date().toISOString()},{onConflict:'user_id,endpoint'});
        if(error)throw error;pushSubscriptionActive=true;button.textContent='Disable background reminders';updatePushHelp('Enabled on this device. Reminders can arrive when Sunshine is closed.');
      }else{button.textContent='Enable background reminders';updatePushHelp(Notification.permission==='denied'?'Notifications are blocked for this site. Allow them in your browser or device settings, then try again.':'Availability depends on your browser and device. Enable reminders here to receive them when Sunshine is closed.')}
    }catch(error){console.warn('Could not check background reminder setup.',error);button.textContent='Enable background reminders';updatePushHelp('Could not check this device’s reminder setup. Try again when you are online.')}
  }
  async function togglePushSubscription(){
    const button=$('#enablePush');if(button.disabled)return;button.disabled=true;
    try{
      let permission=Notification.permission;if(permission==='default')permission=await Notification.requestPermission();
      if(permission!=='granted')throw new Error('Notifications are blocked. Allow them in browser or device settings and try again.');
      const reg=await getNotificationWorker();if(!reg)throw new Error('Service workers are unavailable');
      let sub=await reg.pushManager.getSubscription();
      if(sub){
        if(authUser&&selectedProfileId===authUser.id){const {error}=await db.from('push_subscriptions').delete().eq('user_id',authUser.id).eq('endpoint',sub.endpoint);if(error)throw error}
        await sub.unsubscribe();pushSubscriptionActive=false;showToast('Background reminders disabled on this device.');
      }else{
        sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushKeyBytes(pushVapidPublicKey)});
        const {error}=await db.from('push_subscriptions').upsert({user_id:authUser.id,endpoint:sub.endpoint,subscription:sub.toJSON(),updated_at:new Date().toISOString()},{onConflict:'user_id,endpoint'});
        if(error){await sub.unsubscribe();throw error}
        pushSubscriptionActive=true;showToast('Background reminders enabled on this device.');
      }
    }catch(error){console.error(error);showToast(error.message||'Could not enable background reminders.');}
    finally{button.disabled=false;await refreshPushState()}
  }
  async function showReminderBatch(items){if(!('Notification'in window)||Notification.permission!=='granted'||!items.length)return false;const title=items.length===1?items[0].title:items.length+' reminders due',body=items.length>1?items.map(item=>item.title).join(' · '):'';const options={body:body,tag:'sunshine-'+items[0].user_id+'-'+Math.floor(Date.now()/60000),renotify:false,actions:[{action:'snooze',title:'Snooze'},{action:'complete',title:'Mark complete'}],data:{taskIds:items.map(item=>item.id),userId:items[0].user_id,url:'/'}};try{const reg=await getNotificationWorker();if(reg&&reg.showNotification){await reg.showNotification(title,options);return true}new Notification(title,options);return true}catch(error){console.warn('Unable to display task reminders.',error);return false}}
  function checkReminders(){if(isAdminProfile()||!appSettings.reminders_enabled||pushSubscriptionActive||!authUser||!currentProfile||selectedProfileId!==authUser.id||!('Notification'in window)||Notification.permission!=='granted')return;const now=Date.now(),due=[];for(const task of tasks){if(task.done||!task.reminder)continue;const dueAt=task.reminder_snoozed_until?new Date(task.reminder_snoozed_until).getTime():new Date(task.task_date+'T'+task.task_time).getTime(),key='daylight.notified.'+task.user_id+'.'+task.id+'.'+dueAt;if(dueAt<=now&&now-dueAt<=5*60_000&&!localStorage.getItem(key)&&!remindersInFlight.has(key)){remindersInFlight.add(key);due.push({task:task,key:key})}}if(!due.length)return;showReminderBatch(due.map(item=>item.task)).then(shown=>{if(shown)due.forEach(item=>localStorage.setItem(item.key,'1'))}).catch(error=>console.warn('Unable to display task reminders.',error)).finally(()=>due.forEach(item=>remindersInFlight.delete(item.key)))}
  function clearNotificationAction(){const url=new URL(location.href);['notificationAction','taskId','taskIds','userId'].forEach(key=>url.searchParams.delete(key));history.replaceState(null,'',url.pathname+url.search+url.hash)}
  async function handleNotificationLaunch(){const params=new URLSearchParams(location.search),action=params.get('notificationAction'),ownerId=params.get('userId');let ids=params.getAll('taskIds').flatMap(value=>value.split(',')).filter(Boolean);if(params.get('taskId'))ids.push(params.get('taskId'));ids=Array.from(new Set(ids));if(!action||!ids.length||!authUser)return;if(isAdminProfile()){clearNotificationAction();return}if(ownerId&&ownerId!==authUser.id){clearNotificationAction();showToast('Sign in as the profile that owns this task to use its reminder.');return}const result=await db.from('tasks').select('*').eq('user_id',authUser.id).in('id',ids);clearNotificationAction();if(result.error||!result.data||!result.data.length){showToast('Could not open this reminder.');return}const data=result.data;pendingSnoozeTasks=data;pendingSnoozeTask=data[0];if(action==='snooze'){openModal($('#snoozeChoiceModal'));requestAnimationFrame(()=>$('#snoozeCustomMinutes').focus());return}if(action==='complete'){for(const task of data){const okay=await advanceTask(task);if(!okay){showToast('Could not schedule the next repeat.');return}}render();showToast(data.length>1?data.length+' tasks marked complete':(data[0].repeat_frequency&&data[0].repeat_frequency!=='none'?'Completed · next repeat scheduled':'Task marked complete'));return}pendingSnoozeTask=null;pendingSnoozeTasks=[]}
  async function snoozeNotification(minutes){const pending=pendingSnoozeTasks.length?pendingSnoozeTasks:(pendingSnoozeTask?[pendingSnoozeTask]:[]);if(!pending.length||!Number.isInteger(minutes)||minutes<1||minutes>10080)return;const until=new Date(Date.now()+minutes*60_000).toISOString();let saved=true;for(const task of pending)saved=(await persistTaskUpdate(task,{reminder_sent_at:null,reminder_snoozed_until:until}))&&saved;if(saved){pendingSnoozeTask=null;pendingSnoozeTasks=[];$('#snoozeCustomMinutes').value='';await closeModal($('#snoozeChoiceModal'));renderSnoozedReminders();const hours=Math.floor(minutes/60),mins=minutes%60,label=hours&&mins?hours+' hour'+(hours===1?'':'s')+' and '+mins+' minute'+(mins===1?'':'s'):hours?hours+' hour'+(hours===1?'':'s'):mins+' minute'+(mins===1?'':'s');showToast('Reminder snoozed for '+label+'.')}else showToast('Could not snooze this reminder.')}
  function renderSnoozedReminders(){const list=$('#snoozedReminderList');if(!list)return;const snoozed=tasks.filter(task=>!task.done&&task.reminder&&task.reminder_snoozed_until&&new Date(task.reminder_snoozed_until)>new Date()).sort((a,b)=>a.reminder_snoozed_until.localeCompare(b.reminder_snoozed_until));list.innerHTML=snoozed.length?snoozed.map(task=>'<div class="snoozed-reminder-item" data-snoozed-id="'+html(task.id)+'"><div><strong>'+html(task.title)+'</strong><small>Reminds '+html(new Date(task.reminder_snoozed_until).toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit'}))+'</small></div><div class="snoozed-reminder-actions"><button class="text-button" type="button" data-snoozed-action="again" data-id="'+html(task.id)+'">Snooze again</button><button class="text-button" type="button" data-snoozed-action="cancel" data-id="'+html(task.id)+'">Cancel</button></div></div>').join(''):'<p class="mode-note">No snoozed reminders.</p>'}
  async function manageSnoozedReminder(event){const button=event.target.closest('[data-snoozed-action]');if(!button)return;const task=tasks.find(item=>item.id===button.dataset.id);if(!task)return;if(button.dataset.snoozedAction==='again'){pendingSnoozeTask=task;pendingSnoozeTasks=[task];openModal($('#snoozeChoiceModal'));return}await persistTaskUpdate(task,{reminder_snoozed_until:null,reminder_sent_at:new Date().toISOString()});renderSnoozedReminders();showToast('Snoozed reminder cancelled.')}

async function loadProfiles(){if(navigator.onLine){const {data,error}=await db.from('profiles').select('id,username,display_name,icon,role').order('username');if(!error){profiles=data||[];await cacheProfiles(profiles);return}console.warn('Using saved profiles while offline.',error)}profiles=(await Promise.all((await offlineGet('profile-index')||[]).map(async id=>await offlineGet(profileCacheKey(id))))).filter(Boolean);if(currentProfile&&!profiles.some(profile=>profile.id===currentProfile.id))profiles.push(currentProfile);}
  async function cacheSingleProfile(profile){await offlinePut(profileCacheKey(profile.id),'profile',profile);const ids=await offlineGet('profile-index')||[];if(!ids.includes(profile.id))await offlinePut('profile-index','profile-index',[...ids,profile.id]);return profile}
  async function ensureProfile(user){if(navigator.onLine){const {data,error}=await db.from('profiles').select('id,username,display_name,icon,role').eq('id',user.id).maybeSingle();if(!error&&data)return await cacheSingleProfile(data);if(!error&&!data&&user.email!==usernameEmail('Admin')&&user.email!==legacyUsernameEmail('Admin')){const metaUsername=String(user.user_metadata?.username||'').trim(),metaIcon=iconChoices.includes(user.user_metadata?.icon)?user.user_metadata.icon:iconChoices[0];if(!usernameError(metaUsername)&&metaUsername.toLowerCase()!=='admin'){const created=await db.from('profiles').insert({id:user.id,username:metaUsername,display_name:metaUsername,icon:metaIcon,role:'user'}).select('id,username,display_name,icon,role').single();if(!created.error&&created.data)return await cacheSingleProfile(created.data)}}if(error)console.warn('Using saved profile while offline.',error)}const cached=await offlineGet(profileCacheKey(user.id));if(cached)return cached;if(user.email===usernameEmail('Admin'))throw new Error('This Admin profile has not been saved on this device yet. Connect once while online.');throw new Error('This profile has not been saved on this device yet. Connect once while online.');}
  async function migrateLocalTasks(profile){const marker=`daylight.cloud-migrated.${profile.id}`;if(localStorage.getItem(marker))return;let localUsers=[];try{localUsers=JSON.parse(localStorage.getItem('daylight.users')||'[]')}catch{}const match=localUsers.find(u=>String(u.name||'').toLowerCase()===profile.username.toLowerCase());const legacyKey=match?`daylight.tasks.${match.id}`:(profile.username.toLowerCase()==='parth'?'daylight.tasks':'');if(!legacyKey)return;let legacy=[];try{legacy=JSON.parse(localStorage.getItem(legacyKey)||'[]')}catch{}if(!legacy.length){localStorage.setItem(marker,'1');return}const existing=await db.from('tasks').select('id').eq('user_id',profile.id).limit(1);if(existing.error)throw existing.error;if(!existing.data.length){const rows=legacy.filter(t=>t.title&&t.date&&t.time).map(t=>({user_id:profile.id,title:t.title,task_date:t.date,task_time:t.time,reminder:!!t.reminder,done:!!t.done}));if(rows.length){const inserted=await db.from('tasks').insert(rows);if(inserted.error)throw inserted.error}}localStorage.setItem(marker,'1');}
  async function loadAppSettings(){
    try{const cached=JSON.parse(localStorage.getItem('sunshine.app-settings')||'null');if(cached&&typeof cached==='object')appSettings={...appSettings,...cached}}catch{}
    if(!db||!navigator.onLine)return appSettings;
    const {data,error}=await db.from('app_settings').select('allow_signups,voice_entry_enabled,reminders_enabled,announcement_text').eq('id',1).maybeSingle();
    if(!error&&data){appSettings={...appSettings,...data};try{localStorage.setItem('sunshine.app-settings',JSON.stringify(appSettings))}catch{}}
    return appSettings;
  }
  function applyAppSettingsToUI(){
    syncSignupAvailability();
    if(!currentProfile||isAdminProfile()){$('#announcementBanner').hidden=true;return}
    const notice=String(appSettings.announcement_text||'').trim();
    const dismissed=sessionStorage.getItem('sunshine.dismissed-announcement')===notice;
    $('#announcementBannerText').textContent=notice;
    $('#announcementBanner').hidden=!notice||dismissed;
    $('#voiceButton').hidden=!appSettings.voice_entry_enabled;
    $('.reminder-chip').hidden=!appSettings.reminders_enabled;
    const snoozeAction=$('[data-drawer-action="snooze"]');if(snoozeAction)snoozeAction.hidden=!appSettings.reminders_enabled;
    const pushSection=$('.drawer-push-section');if(pushSection)pushSection.hidden=!appSettings.reminders_enabled;
  }
  async function enterApp(user){
    hideStartupSplash();authUser=user;try{currentProfile=await ensureProfile(user);addingAccountMode=false;if(pendingRememberLogin){pendingRememberLogin=false;await rememberCurrentProfileOnDevice()}else await syncActiveDeviceSession();await loadAppSettings();const admin=isAdminProfile();$('#authGate').hidden=true;$('#appShell').hidden=false;$('#userWorkspace').hidden=admin;$('#adminConsole').hidden=!admin;$('#taskSidebarNav').hidden=admin;$('#adminSidebarNav').hidden=!admin;$('#sidebarSectionLabel').textContent=admin?'ADMINISTRATION':'WORKSPACE';$('#mobileSectionNav').hidden=admin;$('#searchToggle').hidden=admin;$('#floatingActions').hidden=admin;$('#topDate').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});$('#greeting').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});renderProfileControls();if(admin){selectedProfileId=null;tasks=[];await renderAdminConsole();return}if(navigator.onLine)await migrateLocalTasks(currentProfile);await loadProfiles();selectedProfileId=currentProfile.id;initFloatingActions();applyAppSettingsToUI();calendarExpanded=false;if(defaultCalendarView&&!taskShortcutPending&&!voiceShortcutPending){calendarViewOpen=true;calendarOverdueMode=false;calendarSelectedDate=todayKey}await loadTasks();showSwipeDemo();openPendingTaskShortcut();await handleNotificationLaunch();await refreshPushState();if(appSettings.reminders_enabled&&!pushSubscriptionActive&&!pendingSwWorker)showToast('Enable Background Reminders from Settings for reliable notifications');checkReminders();if(navigator.onLine)syncPendingChanges();}
    catch(error){pendingRememberLogin=false;console.error(error);$('#appShell').hidden=true;$('#authGate').hidden=false;setStatus(error.message||'Could not load your profile. Check the Supabase setup.',true)}
  }
function renderDeviceAccountMenu(){
  const menu=$('#drawerAccountMenu');if(!menu)return;
  const others=loadDeviceSessions().filter(item=>item.id!==currentProfile?.id);
  const rows=others.map(item=>`<div class="drawer-account-row"><button type="button" class="drawer-account-switch" data-switch-device-account="${html(item.id)}"><span class="drawer-account-avatar" aria-hidden="true">${html(profileIconFor(item))}</span><span class="drawer-account-copy"><strong>${html(profileName(item))}${item.role==='admin'?'<span class="drawer-account-role">Admin</span>':''}</strong><small>@${html(item.username)}</small></span></button><button type="button" class="drawer-account-remove" data-remove-device-account="${html(item.id)}" aria-label="Remove ${html(profileName(item))} from this device">×</button></div>`).join('');
  const addBtn=`<button type="button" class="drawer-account-add" id="addDeviceAccountBtn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg><span>Add another account</span></button>`;
  menu.innerHTML=rows+addBtn;
}
function toggleAccountMenu(forceOpen=null){
  const menu=$('#drawerAccountMenu'),toggle=$('#drawerProfileToggle');
  if(!menu||!toggle)return;
  const next=forceOpen===null?menu.hidden:!!forceOpen;
  if(next)renderDeviceAccountMenu();
  menu.hidden=!next;
  toggle.setAttribute('aria-expanded',String(next));
}
async function switchDeviceAccount(targetId){
  const target=loadDeviceSessions().find(item=>item.id===targetId);
  if(!target||!db)return;
  await syncActiveDeviceSession();
  const {data,error}=await db.auth.setSession({access_token:target.access_token,refresh_token:target.refresh_token});
  if(error||!data?.session){
    removeDeviceSession(target.id);
    renderDeviceAccountMenu();
    toggleAccountMenu(false);
    await closeAppDrawer();
    addingAccountMode=false;
    tasks=[];selectedProfileId=null;currentProfile=null;authUser=null;
    $('#adminConsole').hidden=true;$('#userWorkspace').hidden=false;
    showAuth('login');
    $('#loginUsername').value=target.username||'';
    $('#loginPassword').value='';
    const remember=$('#loginRemember');if(remember)remember.checked=true;
    setStatus(`Session expired for @${target.username}. Enter your PIN to sign in again.`,true);
    $('#loginPassword').focus();
    return;
  }
  upsertDeviceSession(target,data.session);
  tasks=[];searchQuery='';categoryFilter='';showAllActiveTasks=false;collapsedDateGroups.clear();calendarViewOpen=false;calendarOverdueMode=false;calendarSelectedDate=todayKey;
  toggleAccountMenu(false);
  await closeAppDrawer();
  await enterApp(data.session.user);
  showToast(`Switched to ${profileName(currentProfile)}`);
}
async function startAddAnotherAccount(){
  await rememberCurrentProfileOnDevice();
  toggleAccountMenu(false);
  await closeAppDrawer();
  addingAccountMode=true;
  authUser=null;currentProfile=null;selectedProfileId=null;profiles=[];tasks=[];passwordResetRequests=[];adminResetTarget=null;
  $('#adminConsole').hidden=true;$('#userWorkspace').hidden=false;
  $('#loginUsername').value='';$('#loginPassword').value='';
  showAuth('login');
  $('#loginUsername').focus();
}
function renderProfileControls(){const isAdmin=isAdminProfile();$('#drawerProfileIcon').textContent=profileIconFor(currentProfile);$('#drawerProfileName').textContent=profileName(currentProfile);renderDeviceAccountMenu();const adminActions=$('.drawer-admin-actions');if(adminActions)adminActions.hidden=true;const floatSection=$('#floatingMotionToggle')?.closest('.appearance-section');if(floatSection)floatSection.hidden=isAdmin;const snoozeAction=$('[data-drawer-action="snooze"]');if(snoozeAction)snoozeAction.hidden=isAdmin||!appSettings.reminders_enabled;const pushSection=$('.drawer-push-section');if(pushSection)pushSection.hidden=isAdmin||!appSettings.reminders_enabled;$('#floatingProfileIcon').textContent=profileIconFor(currentProfile);$('#floatingProfileIcon').style.transform='';$('#displayName').value=currentProfile.display_name||currentProfile.username;}
  function categoryKey(value){return String(value||'General').trim().toLocaleLowerCase()||'general'}
  function collapseRepeatSeries(rows){
    const groups=new Map(),ordinary=[];
    for(const task of rows){
      if(!task.repeat_frequency||task.repeat_frequency==='none'){ordinary.push(task);continue}
      const key=task.repeat_series_id||[task.user_id,task.repeat_frequency,task.repeat_anchor_date||task.task_date,String(task.title||'').trim().toLocaleLowerCase(),task.task_group,categoryKey(task.category),task.category_emoji,task.task_time].join('|');
      const list=groups.get(key)||[];list.push(task);groups.set(key,list);
    }
    for(const list of groups.values()){
      const ordered=[...list].sort((a,b)=>Number(b.repeat_sequence||0)-Number(a.repeat_sequence||0)||String(b.task_date||'').localeCompare(String(a.task_date||''))||String(a.created_at||'').localeCompare(String(b.created_at||'')));
      ordinary.push(ordered.find(task=>!task.done)||ordered[0]);
    }
    return ordinary.sort((a,b)=>String(a.task_date||'').localeCompare(String(b.task_date||''))||String(a.task_time||'').localeCompare(String(b.task_time||'')))
  }
  async function loadTasks(){let data=null;if(navigator.onLine){const result=await db.from('tasks').select('*').eq('user_id',selectedProfileId).order('task_date').order('task_time');if(!result.error){data=result.data||[];await offlinePut(snapshotKey(selectedProfileId),'tasks',data)}else console.warn('Showing saved tasks while offline.',result.error)}if(data===null)data=await cachedTasks(selectedProfileId);tasks=collapseRepeatSeries(data||[]);render();setOfflineIndicator()}
  const dailyQuotes=[
    {text:'Well done is better than well said.',author:'Benjamin Franklin'},
    {text:'You must do the thing you think you cannot do.',author:'Eleanor Roosevelt'},
    {text:'Great things are done by a series of small things brought together.',author:'Vincent van Gogh'},
    {text:'It is not that we have a short time to live, but that we waste a lot of it.',author:'Seneca'},
    {text:'How we spend our days is, of course, how we spend our lives.',author:'Annie Dillard'},
    {text:'A journey of a thousand miles begins with a single step.',author:'Lao Tzu'},
    {text:'Nothing will work unless you do.',author:'Maya Angelou'},
    {text:'Finish each day and be done with it. You have done what you could.',author:'Ralph Waldo Emerson'},
    {text:'It is never too late to be what you might have been.',author:'George Eliot'},
    {text:'Knowing is not enough; we must apply. Willing is not enough; we must do.',author:'Johann Wolfgang von Goethe'}
  ];
  let dailyQuoteIndex=0;
  function paintDailyQuote(){
    const quote=dailyQuotes[dailyQuoteIndex];
    const sidebar=$('#sidebarQuote'),bottom=$('#bottomQuote');
    if(sidebar){sidebar.classList.remove('quote-changing');sidebar.textContent=`“${quote.text}”`}if(bottom){bottom.classList.remove('quote-changing');bottom.textContent=`“${quote.text}” — ${quote.author}`}const source=$('#sidebarQuoteSource');if(source)source.textContent=`— ${quote.author}`;
  }
  function rotateDailyQuote(){
    dailyQuoteIndex=(dailyQuoteIndex+1)%dailyQuotes.length;
    const nodes=[$('#sidebarQuote'),$('#bottomQuote')].filter(Boolean);
    nodes.forEach(node=>node.classList.add('quote-changing'));
    window.setTimeout(paintDailyQuote,220);
  }
  function startDailyQuotes(){dailyQuoteIndex=Math.floor(Math.random()*dailyQuotes.length);paintDailyQuote();window.setInterval(rotateDailyQuote,15000)}
  function greetingForNow(){
    const hour=new Date().getHours();
    if(hour>=5&&hour<12)return {label:'Morning',emoji:'🌤️'};
    if(hour>=12&&hour<17)return {label:'Afternoon',emoji:'☀️'};
    if(hour>=17&&hour<21)return {label:'Evening',emoji:'⛅'};
    return {label:'Night',emoji:'🌙'};
  }
  function switchView(nextView){if(view===nextView&&!calendarViewOpen)return;calendarViewOpen=false;calendarOverdueMode=false;showAllActiveTasks=false;const list=$('#taskList');clearTimeout(tabTransitionTimer);list.classList.remove('tab-entering','tab-leaving');void list.offsetWidth;list.classList.add('tab-leaving');tabTransitionTimer=setTimeout(()=>{view=nextView;render();list.classList.remove('tab-leaving');list.classList.add('tab-entering');setTimeout(()=>list.classList.remove('tab-entering'),240)},110)}
  function taskRowMarkup(t){const group=t.done?'completed':(t.task_group==='important'?'important':'general');const dateLabel=t.task_date===todayKey?'Today':formatDate(t.task_date,{weekday:'short',month:'short',day:'numeric'});return `<article class="task-row task-${group} ${t.done?'is-done':''}" data-id="${html(t.id)}"><div class="task-row-content"><div class="task-main"><button type="button" class="task-name task-name-button" data-action="edit" aria-label="Edit task: ${html(t.title)}"><span>${html(t.title)}</span></button><div class="task-time">${timeLabel(t.task_time)} · ${html(dateLabel)}${t.reminder?' · Reminder on':''}${t.repeat_frequency&&t.repeat_frequency!=='none'?' · '+repeatLabel(t.repeat_frequency):''}</div><div class="task-category-label">${html(t.category||'General')}</div></div><button type="button" class="task-category-emoji" data-action="edit" aria-label="Edit task category: ${html(t.category||'General')}" title="Edit task">${html(t.category_emoji||'📌')}</button><button type="button" class="task-check desktop-task-check" aria-label="${t.done?'Mark incomplete':'Complete task'}" data-action="toggle" aria-pressed="${t.done?'true':'false'}">${t.done?'✓':''}</button></div><span class="swipe-action-preview" aria-hidden="true">✓</span></article>`}
  function render(){
    if(!currentProfile)return;
    const active=tasks.filter(t=>!t.done),completed=tasks.filter(t=>t.done);
    const important=active.filter(t=>t.task_group==='important').sort(sortTasks);
    const general=active.filter(t=>t.task_group!=='important').sort(sortTasks);
    $('#importantCount').textContent=important.length;$('#generalCount').textContent=general.length;$('#completedCount').textContent=completed.length;$('#clearCompleted').hidden=view!=='completed'||completed.length===0;
    document.querySelectorAll('[data-view-count]').forEach(el=>el.textContent=el.dataset.viewCount==='important'?important.length:el.dataset.viewCount==='general'?general.length:completed.length);
    const configs={
      important:['Important tasks','The things that deserve your focus.','Nothing marked important','Add an important task when something needs your attention.'],
      general:['General tasks','Every other step, in one calm place.','Nothing here yet','Add a task and keep your day moving.'],
      completed:['Completed','A little progress adds up.','No completed tasks yet','Check off a task when you are ready to celebrate.']
    };
    const [heading,hint,emptyTitle,emptyText]=configs[view]||configs.important;
    $('#sectionTitle').textContent=heading;$('#sectionHint').textContent=hint;
    const greeting=greetingForNow();
    $('#pageTitle').innerHTML=`Good ${html(greeting.label)}, <span class="greeting-accent">${html(profileName(currentProfile))}</span> ${html(greeting.emoji)}`;
    $('#pageSubtitle').textContent=view==='completed'?'Every finished task is a small win.':'Choose one step and make it yours.';
    const categorySelect=$('#categoryFilter');
    const categoryOptions=[...new Map(tasks.map(task=>[categoryKey(task.category),String(task.category||'General').trim()||'General'])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
    const selectedCategory=categoryFilter;
    categorySelect.innerHTML='<option value="">All categories</option>'+categoryOptions.map(([key,label])=>`<option value="${html(key)}">${html(label)}</option>`).join('');
    categorySelect.value=selectedCategory;
    const isSearching=!!searchQuery.trim();
    const baseList=isSearching?tasks:(view==='completed'?completed:(showAllActiveTasks?active:view==='important'?important:general));
    const list=baseList.filter(task=>(!categoryFilter||categoryKey(task.category)===categoryFilter)&&(!searchQuery.trim()||`${task.title||''} ${task.category||''}`.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())));
    if(showAllActiveTasks&&!isSearching&&view!=='completed'){$('#sectionTitle').textContent='All active tasks';$('#sectionHint').textContent='Every unfinished task, grouped by date.'}
    if(isSearching){$('#sectionTitle').textContent='Search results';$('#sectionHint').textContent='Tasks and categories across all sections.'}
    $('#calendarToggle').hidden=view==='completed'||isSearching||calendarViewOpen;$('#calendarToggle').classList.toggle('active',showAllActiveTasks);$('#calendarToggle').setAttribute('aria-pressed',String(showAllActiveTasks));$('#calendarToggle').setAttribute('aria-label',showAllActiveTasks?'Show this tab only':'Show all active tasks');
    const calBtn=$('#calendarViewToggle');if(calBtn){calBtn.hidden=isSearching;calBtn.classList.toggle('active',calendarViewOpen);calBtn.setAttribute('aria-pressed',String(calendarViewOpen));calBtn.setAttribute('aria-label',calendarViewOpen?'Close calendar view':'Open calendar view')}
    const mobileNav=$('#mobileSectionNav');if(mobileNav&&!isAdminProfile())mobileNav.hidden=calendarViewOpen;
    const filterBtn=$('#filterToggle');if(filterBtn)filterBtn.classList.toggle('has-filter',!!categoryFilter);
    if(calendarViewOpen&&!isSearching){
      $('#sectionTitle').textContent='Calendar';$('#sectionHint').textContent='See, edit, and schedule your tasks.';
      $('#clearCompleted').hidden=true;$('#taskList').hidden=true;$('#emptyState').hidden=true;$('#calendarView').hidden=false;
      renderCalendarView();
    }else{
      $('#calendarView').hidden=true;$('#taskList').hidden=false;
      if(!isSearching&&view!=='completed'){
        const groups=[['past','Past',list.filter(task=>task.task_date<todayKey)],['today','Today',list.filter(task=>task.task_date===todayKey)],['future','Future',list.filter(task=>task.task_date>todayKey)]];
        $('#taskList').innerHTML=groups.filter(([, ,rows])=>rows.length>0).map(([key,label,rows])=>{const collapsed=collapsedDateGroups.has(key);return `<section class="task-date-group task-date-${key}" aria-label="${label} tasks"><h3><button class="task-date-toggle" type="button" data-date-group-toggle="${key}" aria-expanded="${!collapsed}" aria-controls="task-date-list-${key}"><span>${label}</span><span>${rows.length}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg></button></h3><div class="task-date-group-list${collapsed?' is-collapsed':''}" id="task-date-list-${key}" aria-hidden="${collapsed}"${collapsed?' inert':''}><div class="task-date-group-content">${rows.map(taskRowMarkup).join('')}</div></div></section>`}).join('');
      }else $('#taskList').innerHTML=list.map(task=>taskRowMarkup(task)).join('');
      $('#emptyState').hidden=list.length>0;$('#emptyTitle').textContent=isSearching||categoryFilter?'No matching tasks':emptyTitle;$('#emptyText').textContent=isSearching||categoryFilter?'Try another search or category.':emptyText;
    }
    const todaysAll=tasks.filter(t=>t.task_date===todayKey),doneToday=todaysAll.filter(t=>t.done).length;
    $('#progressLabel').textContent=`${doneToday} of ${todaysAll.length} done`;
    $('#progressFill').style.width=todaysAll.length?`${Math.round(doneToday/todaysAll.length*100)}%`:'0%';
  document.querySelectorAll('[data-view]').forEach(b=>{const active=b.dataset.view===view;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
    $('#floatingProfileIcon').textContent=profileIconFor(currentProfile);
  }
  function renderCalendarView(){
    const container=$('#calendarView');if(!container)return;
    const year=calendarMonthDate.getFullYear(),month=calendarMonthDate.getMonth();
    const firstOfMonth=new Date(year,month,1,12),startDay=(firstOfMonth.getDay()+6)%7;
    const gridStart=new Date(year,month,1-startDay,12);
    const days=[];
    for(let i=0;i<42;i++){const d=new Date(gridStart.getFullYear(),gridStart.getMonth(),gridStart.getDate()+i,12);days.push({date:d,key:dateKey(d),inMonth:d.getMonth()===month})}
    const lastGridKey=days[days.length-1].key;
    const visibleTasks=tasks.filter(t=>showCompletedInCalendar||!t.done);
    const byDate=new Map();
    const pushItem=(key,item)=>{if(!byDate.has(key))byDate.set(key,[]);byDate.get(key).push(item)};
    visibleTasks.forEach(t=>pushItem(t.task_date,{task:t,projected:false}));
    if(showRepeatingInCalendar){
      visibleTasks.filter(t=>!t.done&&isRepeating(t)).forEach(t=>{
        let seq=Number(t.repeat_sequence||0)+1;
        for(let step=0;step<400;step++){
          const nextKey=repeatDateForSequence(t,seq);
          if(!nextKey||nextKey>lastGridKey)break;
          if(nextKey>=todayKey&&nextKey!==t.task_date)pushItem(nextKey,{task:t,projected:true});
          seq++;
        }
      });
    }
    const overdueTasks=tasks.filter(t=>!t.done&&t.task_date<todayKey).sort(sortTasks);
    const monthLabel=firstOfMonth.toLocaleDateString(undefined,{month:'long',year:'numeric'});
    const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
    const slideClass=calendarSlideDirection>0?'is-sliding-next':(calendarSlideDirection<0?'is-sliding-prev':'');
    calendarSlideDirection=0;
    const sortByScheduledTime=(a,b)=>(a.task.task_time||'').localeCompare(b.task.task_time||'')||Number(a.projected)-Number(b.projected)||sortTasks(a.task,b.task);
    const gridHtml=days.map(({date,key,inMonth})=>{
      const isPastDay=key<todayKey;
      const rawItems=isPastDay?[]:(byDate.get(key)||[]);
      const items=[...rawItems].sort(sortByScheduledTime);
      const previewHtml=calendarExpanded
        ? `<span class="calendar-events">${items.slice(0,3).map(({task})=>{
            const cls=task.done?'pill-completed':(task.task_group==='important'?'pill-important':'pill-general');
            return `<span class="calendar-pill ${cls}" title="${html(task.title)}"><span class="calendar-pill-emoji" aria-hidden="true">${html(task.category_emoji||'📌')}</span><span class="calendar-pill-text">${html(task.title)}</span></span>`;
          }).join('')}${items.length>3?`<span class="calendar-pill-more">+${items.length-3} more</span>`:''}</span>`
        : `<span class="calendar-dots">${items.slice(0,4).map(({task})=>{
            const cls=task.done?'dot-completed':(task.task_group==='important'?'dot-important':'dot-general');
            return `<span class="calendar-dot ${cls}" aria-hidden="true"></span>`;
          }).join('')}${items.length>4?`<span class="calendar-dot-more">+${items.length-4}</span>`:''}</span>`;
      const classes=['calendar-day-cell',!inMonth?'is-outside':'',key===todayKey?'is-today':'',!calendarOverdueMode&&key===calendarSelectedDate?'is-selected':''].filter(Boolean).join(' ');
      return `<button type="button" class="${classes}" data-cal-date="${key}" aria-label="${formatDate(key,{weekday:'long',month:'long',day:'numeric'})}, ${items.length} tasks"><span class="calendar-day-num">${date.getDate()}</span>${previewHtml}</button>`;
    }).join('');
    const agendaItems=calendarOverdueMode?overdueTasks.map(t=>({task:t,projected:false})):(byDate.get(calendarSelectedDate)||[]).sort(sortByScheduledTime);
    const agendaTitle=calendarOverdueMode?'Overdue tasks':(calendarSelectedDate===todayKey?'Today':formatDate(calendarSelectedDate,{weekday:'long',month:'short',day:'numeric'}));
    const showPastInToday=!calendarOverdueMode&&calendarSelectedDate===todayKey&&overdueTasks.length>0;
    const agendaSub=calendarOverdueMode?`${overdueTasks.length} past-due task${overdueTasks.length===1?'':'s'}`:(showPastInToday?`${agendaItems.length} today · ${overdueTasks.length} past`:`${agendaItems.length} task${agendaItems.length===1?'':'s'}`);
    const renderAgendaRow=({task,projected})=>{
      let markup=taskRowMarkup(projected?{...task,task_date:calendarSelectedDate}:task);
      if(!projected&&!task.done&&window.innerWidth>900)markup=markup.replace('<article class="task-row','<article draggable="true" class="task-row');
      return markup;
    };
    let agendaListHtml='';
    if(showPastInToday){
      agendaListHtml+=`<div class="calendar-agenda-group"><div class="calendar-agenda-group-title">Past <span>${overdueTasks.length}</span></div>${overdueTasks.map(t=>renderAgendaRow({task:t,projected:false})).join('')}</div>`;
      if(agendaItems.length)agendaListHtml+=`<div class="calendar-agenda-group"><div class="calendar-agenda-group-title">Today <span>${agendaItems.length}</span></div>${agendaItems.map(renderAgendaRow).join('')}</div>`;
    }else{
      agendaListHtml=agendaItems.length?agendaItems.map(renderAgendaRow).join(''):`<div class="calendar-agenda-empty">${calendarOverdueMode?'No overdue tasks.':'No tasks scheduled for this day.'}</div>`;
    }
    const expandIcon=calendarExpanded
      ?'<svg viewBox="0 0 24 24"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>'
      :'<svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
    container.classList.toggle('is-expanded',calendarExpanded);
    container.innerHTML=`<div class="calendar-board${calendarExpanded?' is-expanded':''}"><div class="calendar-header">${overdueTasks.length?`<button type="button" class="calendar-overdue-chip" data-cal-overdue="1">Overdue (${overdueTasks.length})</button>`:'<span class="calendar-header-spacer" aria-hidden="true"></span>'}<div class="calendar-month-nav"><button type="button" class="calendar-nav-btn" data-cal-nav="-1" aria-label="Previous month"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"></path></svg></button><h3 class="calendar-month-title ${slideClass}">${html(monthLabel)}</h3><button type="button" class="calendar-nav-btn" data-cal-nav="1" aria-label="Next month"><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"></path></svg></button></div><div class="calendar-header-actions"><button type="button" class="calendar-nav-btn calendar-expand-btn${calendarExpanded?' active':''}" data-cal-expand="1" aria-pressed="${calendarExpanded}" aria-label="${calendarExpanded?'Collapse calendar':'Expand calendar'}" title="${calendarExpanded?'Collapse calendar':'Expand calendar'}">${expandIcon}</button></div></div><div class="calendar-weekdays">${weekdays.map(w=>`<span>${w}</span>`).join('')}</div><div class="calendar-grid-viewport"><div class="calendar-grid ${slideClass}">${gridHtml}</div></div></div><div class="calendar-agenda"><div class="calendar-agenda-header"><div><h3>${html(agendaTitle)}</h3><span>${html(agendaSub)}</span></div><button type="button" class="calendar-add-btn" data-cal-add="1">+ Add task</button></div><div class="calendar-agenda-list">${agendaListHtml}</div></div>`;
  }
  function sortTasks(a,b){return a.task_date.localeCompare(b.task_date)||a.task_time.localeCompare(b.task_time)}
  async function saveTask(event){event.preventDefault();if(!selectedProfileId)return;fillTaskFieldsFromSpoken($('#taskTitle').value,false);const previousTask=editingId?tasks.find(task=>task.id===editingId):null;const repeatFrequency=$('#taskRepeat').value;const preserveRepeatAnchor=!!previousTask&&previousTask.repeat_frequency===repeatFrequency;const customReminderAt=$('#taskReminderAt')?.value;const scheduledAtIso=($('#taskReminder').checked&&customReminderAt)?new Date(customReminderAt).toISOString():new Date($('#taskDate').value+'T'+$('#taskTime').value+':00').toISOString();const row={...(previousTask||{}),user_id:selectedProfileId,title:$('#taskTitle').value.trim(),task_date:$('#taskDate').value,task_time:$('#taskTime').value,scheduled_at:scheduledAtIso,reminder_sent_at:null,reminder_snoozed_until:null,task_group:$('#taskImportant').checked?'important':'general',done:$('#taskCompleted').checked,repeat_frequency:repeatFrequency,repeat_anchor_date:repeatFrequency==='none'?null:(preserveRepeatAnchor?(previousTask.repeat_anchor_date||previousTask.task_date):$('#taskDate').value),repeat_sequence:preserveRepeatAnchor?Number(previousTask.repeat_sequence||0):0,category:$('#taskCategory').value.trim()||'General',category_emoji:$('#categoryEmoji').textContent,reminder:$('#taskReminder').checked};if(!row.title)return;const reminderPermission=row.reminder&&navigator.onLine?permissionForReminders():Promise.resolve(null);if(editingId)await persistTaskUpdate(previousTask,row);else await persistTaskInsert(row);closeModal($('#taskModal'));const wasEditing=!!editingId;editingId=null;if(previousTask?.done&&!row.done){view=row.task_group==='important'?'important':'general';render()}if(!wasEditing&&window.innerWidth<=900)setTimeout(showSwipeDemo,420);const permission=await reminderPermission;if(!navigator.onLine)showToast('Saved on this device · syncs when online');else if(!row.reminder)showToast(wasEditing?'Task updated':'Task added to your day');else if(permission==='granted')showToast(wasEditing?'Task updated':'Task added — reminder enabled');else if(permission==='denied')showToast('Task saved. Allow notifications in your browser site settings.');else showToast('Task saved, but this browser cannot show notifications right now.');}
  function celebrateCompletion(){
    return new Promise(resolve=>{
      const alternatives=['One more bright moment!','That’s a lovely win!','You made it happen!','A little progress, a lot of pride!'];
      const headline=Math.random()<.65?'Look at you!':alternatives[Math.floor(Math.random()*alternatives.length)];
      const overlay=$('#celebrationOverlay');overlay.innerHTML=`<div class="celebration-message"><span>🎉</span><strong>${headline}</strong></div>`;
      const colors=['#ff5a67','#ffc857','#52c985','#57a8ff','#b680ff','#ff8f4f'];
      for(let n=0;n<64;n++){const piece=document.createElement('i');piece.className='confetti-piece';piece.style.left=Math.random()*100+'%';piece.style.backgroundColor=colors[n%colors.length];piece.style.setProperty('--fall',(.9+Math.random()*1.2)+'s');piece.style.setProperty('--drift',(-100+Math.random()*200)+'px');piece.style.animationDelay=(Math.random()*.38)+'s';overlay.appendChild(piece)}
      overlay.hidden=false;window.setTimeout(()=>{overlay.hidden=true;overlay.innerHTML='';resolve()},1900);
    });
  }
  function repeatSeriesKey(task){return task.repeat_series_id?'series:'+task.repeat_series_id:[task.user_id,task.repeat_frequency,task.repeat_anchor_date||task.task_date,String(task.title||'').trim().toLocaleLowerCase(),task.task_group,categoryKey(task.category),task.category_emoji,task.task_time].join('|')}
  function isRepeating(task){return !!(task&&task.repeat_frequency&&task.repeat_frequency!=='none')}
  async function finishTaskDelete(task,scope){scope=scope||'occurrence';if(!task)return false;if(!isRepeating(task)){const ownerId=task.user_id||selectedProfileId,snapshot={...task};await persistTaskDelete(ownerId,{type:'id',id:task.id});editingId=null;await closeModal($('#taskModal'));await closeModal($('#deleteRepeatModal'));showToast(navigator.onLine?'Task deleted':'Deleted here · syncs when online','Undo',()=>restoreDeletedTask(ownerId,snapshot));return true}if(scope==='single'){await persistTaskDelete(selectedProfileId,{type:'id',id:task.id});editingId=null;await closeModal($('#taskModal'));await closeModal($('#deleteRepeatModal'));showToast(navigator.onLine?'Task deleted':'Deleted here · syncs when online');return true}const rows=await cachedTasks(selectedProfileId),seriesRows=rows.filter(row=>isRepeating(row)&&repeatSeriesKey(row)===repeatSeriesKey(task));if(scope==='series'){const ids=seriesRows.map(row=>row.id);if(ids.length)await persistTaskDelete(selectedProfileId,{type:'ids',ids:ids});editingId=null;await closeModal($('#taskModal'));await closeModal($('#deleteRepeatModal'));showToast(navigator.onLine?'Entire task series deleted':'Series deleted here · syncs when online');return true}if(seriesRows.length>1){await persistTaskDelete(selectedProfileId,{type:'id',id:task.id});editingId=null;await closeModal($('#taskModal'));await closeModal($('#deleteRepeatModal'));showToast('This occurrence deleted');return true}let sequence=Number(task.repeat_sequence||0)+1,nextDate=repeatDateForSequence(task,sequence);while(nextDate&&nextDate<todayKey){sequence++;nextDate=repeatDateForSequence(task,sequence)}if(!nextDate)return finishTaskDelete(task,'single');const okay=await persistTaskUpdate(task,{task_date:nextDate,scheduled_at:new Date(nextDate+'T'+(task.task_time||'09:00')+':00').toISOString(),repeat_anchor_date:task.repeat_anchor_date||task.task_date,repeat_sequence:sequence,reminder_sent_at:null,reminder_snoozed_until:null});editingId=null;await closeModal($('#taskModal'));await closeModal($('#deleteRepeatModal'));showToast(okay?'This occurrence skipped · next repeat kept':'Could not skip this occurrence');return !!okay}
  async function deleteEditingTask(){if(!editingId)return;const task=tasks.find(item=>item.id===editingId);if(isRepeating(task)){openModal($('#deleteRepeatModal'));return}await finishTaskDelete(task,'single')}
  async function clearCompletedTasks(){const count=tasks.filter(task=>task.done).length;if(!count)return;const listName=profileName(profiles.find(profile=>profile.id===selectedProfileId))||'this list';if(!window.confirm(`Clear all ${count} completed tasks from ${listName}'s list? This cannot be undone.`))return;await persistTaskDelete(selectedProfileId,{type:'completed'});view='completed';render();showToast(navigator.onLine?'Completed tasks cleared.':'Cleared here · syncs when online')}
function showSwipeDemo(){if(window.innerWidth>900||!currentProfile)return;const key=`daylight.swipe-hint.${currentProfile.id}`;try{if(localStorage.getItem(key))return}catch{}if(!tasks.length)return;const first=tasks.find(t=>!t.done)||tasks[0];view=first.done?'completed':first.task_group==='important'?'important':'general';render();const row=$('#taskList .task-row');if(!row)return;row.classList.add('swipe-demo');const right=document.createElement('span'),left=document.createElement('span');right.className='swipe-demo-label demo-complete-right';right.textContent='Swipe right · Complete';left.className='swipe-demo-label demo-complete-left';left.textContent='Swipe left · Complete';row.append(right,left);setTimeout(()=>{row.classList.remove('swipe-demo');right.remove();left.remove();try{localStorage.setItem(key,'shown')}catch{}},3100)}
function repeatDateForSequence(task,sequence){
    const anchorText=task.repeat_anchor_date||task.task_date;const [year,month,day]=anchorText.split('-').map(Number);let result;
    if(task.repeat_frequency==='daily')result=new Date(year,month-1,day+sequence,12);
    else if(task.repeat_frequency==='weekdays'){result=new Date(year,month-1,day,12);let remaining=sequence;while(remaining>0){result.setDate(result.getDate()+1);if(result.getDay()!==0&&result.getDay()!==6)remaining--}}
    else if(task.repeat_frequency==='weekly')result=new Date(year,month-1,day+sequence*7,12);
    else if(task.repeat_frequency==='fortnightly')result=new Date(year,month-1,day+sequence*14,12);
    else if(task.repeat_frequency==='monthly'){const targetMonth=month-1+sequence,targetYear=year+Math.floor(targetMonth/12),monthIndex=targetMonth%12,lastDay=new Date(targetYear,monthIndex+1,0).getDate();result=new Date(targetYear,monthIndex,Math.min(day,lastDay),12)}
    else if(task.repeat_frequency==='yearly'){const targetYear=year+sequence,lastDay=new Date(targetYear,month,0).getDate();result=new Date(targetYear,month-1,Math.min(day,lastDay),12)}
    else return null;return dateKey(result)
  }
  async function advanceTask(task){
    if(!task.repeat_frequency||task.repeat_frequency==='none'){
       return await persistTaskUpdate(task,{done:true,reminder_snoozed_until:null});
    }
    let sequence=Number(task.repeat_sequence||0)+1,nextDate=repeatDateForSequence(task,sequence);const clock=(task.task_time||'09:00').slice(0,5);
    while(nextDate&&sequence<10000&&new Date(`${nextDate}T${clock}:00`)<=new Date()){sequence++;nextDate=repeatDateForSequence(task,sequence)}
    if(!nextDate)return false;
     return await persistTaskUpdate(task,{done:false,task_date:nextDate,task_time:clock,scheduled_at:new Date(`${nextDate}T${clock}:00`).toISOString(),reminder_sent_at:null,reminder_snoozed_until:null,repeat_anchor_date:task.repeat_anchor_date||task.task_date,repeat_sequence:sequence});
  }
  function repeatLabel(frequency){return({daily:'Repeats daily',weekdays:'Repeats every weekday',weekly:'Repeats weekly',fortnightly:'Repeats fortnightly',monthly:'Repeats monthly',yearly:'Repeats yearly'})[frequency]||''}
    async function completeTaskBySwipe(task,row,direction){row.classList.add('swipe-completing',direction>0?'swipe-right':'swipe-left');row.style.setProperty('--swipe-x','0px');await new Promise(resolve=>setTimeout(resolve,220));const repeatOk=await advanceTask(task);if(!repeatOk){row.classList.remove('swipe-completing','swipe-right','swipe-left');showToast('Could not schedule the next repeat.');return}await celebrateCompletion();showToast('Task completed — well done!')}
  function handleTaskSwipeStart(event){if(window.innerWidth>900)return;const row=event.target.closest('.task-row');if(!row||row.classList.contains('is-done')||row.classList.contains('swipe-completing'))return;swipeGesture={row,startX:event.clientX,startY:event.clientY,id:row.dataset.id||row.dataset.projectedId}}
  function handleTaskSwipeMove(event){if(!swipeGesture)return;const dx=event.clientX-swipeGesture.startX,dy=event.clientY-swipeGesture.startY;if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy))return;event.preventDefault();const magnitude=Math.abs(dx),resisted=magnitude<24?magnitude*.34:8+(magnitude-24)*.72,limited=Math.min(100,resisted),signed=Math.sign(dx)*limited;swipeGesture.row.classList.toggle('swipe-right',dx>0);swipeGesture.row.classList.toggle('swipe-left',dx<0);swipeGesture.row.style.setProperty('--swipe-x',`${signed}px`)}
  async function handleTaskSwipeEnd(event){if(!swipeGesture)return;const gesture=swipeGesture;swipeGesture=null;const dx=event.clientX-gesture.startX,dy=event.clientY-gesture.startY;const valid=Math.abs(dx)>=86&&Math.abs(dx)>Math.abs(dy)*1.25;if(!valid){gesture.row.classList.remove('swipe-right','swipe-left');gesture.row.style.setProperty('--swipe-x','0px');return}const task=tasks.find(item=>item.id===gesture.id);if(!task||task.done)return;gesture.row.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation()},{capture:true,once:true});await completeTaskBySwipe(task,gesture.row,dx)}
  async function taskAction(event){const button=event.target.closest('[data-action]');if(!button)return;const row=button.closest('.task-row'),task=tasks.find(t=>t.id===row.dataset.id);if(!task)return;if(button.dataset.action==='edit'){openTask(task);return}if(button.dataset.action==='delete'){if(isRepeating(task)){editingId=task.id;openModal($('#deleteRepeatModal'))}else await finishTaskDelete(task,'single');return}const completing=button.dataset.action==='toggle'&&!task.done;if(button.dataset.action==='toggle'&&task.done)await persistTaskUpdate(task,{done:false});let repeatOk=true;if(completing){repeatOk=await advanceTask(task);if(repeatOk)await celebrateCompletion()}else if(button.dataset.action==='toggle'&&task.done)view=task.task_group==='important'?'important':'general';if(!completing&&button.dataset.action==='toggle'&&task.done)render();if(completing)showToast(repeatOk?(navigator.onLine?'Task completed — well done!':'Completed here · syncs when online'):'Could not schedule the next repeat.');else showToast(navigator.onLine?'Task moved back to your list':'Moved back here · syncs when online')}

  const dayOffsets={today:0,tomorrow:1};function dateOffset(days){const d=new Date();d.setDate(d.getDate()+days);return dateKey(d)}
  function parseSpoken(text){
 const now=new Date();let clean=text.trim().replace(/[.!?]+$/,'').replace(/^\s*(please\s+)?(remind me to|remind me|add a task to|add|create a task to|create|i need to|i have to|don't forget to)\s+/i,'');
 let offset=0,time='09:00',foundDate=false,foundTime=false,foundPriority=false,foundCategory=false,foundRepeat=false,repeatFrequency='none',weekdayTarget=false,group='general',relativeTarget=null;
 const repeatMatch=clean.match(/\b(every\s+weekday|each\s+weekday|weekdays|daily|everyday|every\s+single\s+day|every\s+day|each\s+day|day\s+by\s+day|weekly|every\s+week|each\s+week|once\s+a\s+week|every\s+weekend|fortnightly|every\s+fortnight|every\s+two\s+weeks|every\s+other\s+week|monthly|every\s+month|each\s+month|once\s+a\s+month|yearly|annually|every\s+year|once\s+a\s+year)\b/i);if(repeatMatch){const phrase=repeatMatch[1].toLowerCase();repeatFrequency=/weekday/.test(phrase)?'weekdays':/fortnight|two\s+weeks|other\s+week/.test(phrase)?'fortnightly':/daily|everyday|every\s+day|each\s+day|day\s+by\s+day/.test(phrase)?'daily':/weekly|every\s+week|each\s+week|once\s+a\s+week|weekend/.test(phrase)?'weekly':/monthly|every\s+month|each\s+month|once\s+a\s+month/.test(phrase)?'monthly':'yearly';foundRepeat=true;if(repeatFrequency==='weekdays')foundDate=true;clean=clean.replace(repeatMatch[0],' ')}
 const repeatedDay=clean.match(/\b(?:every|each)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b/i);if(repeatedDay){const names=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];repeatFrequency='weekly';foundRepeat=true;foundDate=true;weekdayTarget=true;offset=(names.indexOf(repeatedDay[1].toLowerCase())-now.getDay()+7)%7;clean=clean.replace(repeatedDay[0],' ')}
 const numberWords={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fifteen:15,twenty:20,thirty:30,forty:40,fortyfive:45};const relative=clean.match(/\bin\s+(half(?:\s+an?)?\s+hour|(?:\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fifteen|twenty|thirty|forty|fortyfive)\s*(?:minutes?|mins?|hours?|hrs?))\b/i);if(relative){const phrase=relative[1].toLowerCase();let duration;if(phrase.startsWith('half'))duration=30*60_000;else{const amountMatch=phrase.match(/^\d+|^[a-z]+/),amount=Number(amountMatch?.[0])||numberWords[amountMatch?.[0]]||1;duration=amount*(/min|minute/.test(phrase)?60_000:3_600_000)}relativeTarget=new Date(now.getTime()+duration);foundDate=true;foundTime=true;clean=clean.replace(relative[0],' ')}
 const priority=clean.match(/\b(important|high priority|urgent|priority)\b/i);if(priority){group='important';foundPriority=true;clean=clean.replace(priority[0],' ')}clean=clean.replace(/\b(general|normal priority)\b/i,' ');
 const explicitCategory=clean.match(/\bcategory\s+(work|health|study|errands|family|money|travel|personal|home|social)\b/i),suffixCategory=clean.match(/\b(work|health|study|errands|family|money|travel|personal|home|social)\s+(?:category|task|reminder)\b/i);let category=explicitCategory?.[1]||suffixCategory?.[1]||'';foundCategory=!!category;
 if(explicitCategory)clean=clean.replace(explicitCategory[0],' ');else if(suffixCategory)clean=clean.replace(suffixCategory[0],' ');else{const inferred=clean.match(/\b(work|health|study|errands|family|money|travel|personal|home|social)\b/i);if(inferred){category=inferred[1];foundCategory=true;clean=clean.replace(inferred[0],' ')}}
 const day=clean.match(/\b(today|tonight|tomorrow)\b/i);if(day){const word=day[1].toLowerCase();offset=word==='tomorrow'?(now.getHours()<6?0:1):0;foundDate=true;clean=clean.replace(day[0],' ')}
 const weekday=clean.match(/\b(next\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);if(weekday){const names=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];offset=(names.indexOf(weekday[2].toLowerCase())-now.getDay()+7)%7;weekdayTarget=true;if(!offset&&weekday[1])offset=7;foundDate=true;clean=clean.replace(weekday[0],' ')}
 const monthNames='jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
 const monthFirst=clean.match(new RegExp(`\\b(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`,'i'));
 const dayFirst=clean.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthNames})\\b`,'i'));
 const numericDate=clean.match(/\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?\b/);
 const dateDistance=(year,month,day,rollForward=true)=>{const target=new Date(year,month-1,day),today=new Date(now.getFullYear(),now.getMonth(),now.getDate());if(target.getFullYear()!==year||target.getMonth()!==month-1||target.getDate()!==day)return null;if(rollForward&&target<today)target.setFullYear(target.getFullYear()+1);return Math.round((target-today)/86400000)};
 let explicitDate=null;
 if(numericDate){let year=numericDate[3]?Number(numericDate[3]):now.getFullYear();if(year<100)year+=2000;explicitDate=dateDistance(year,+numericDate[2],+numericDate[1],!numericDate[3]);if(explicitDate!==null)clean=clean.replace(numericDate[0],' ')}
 else if(dayFirst){const monthText=dayFirst[2].slice(0,3).toLowerCase(),monthNumber=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(monthText)+1;explicitDate=dateDistance(now.getFullYear(),monthNumber,+dayFirst[1]);if(explicitDate!==null)clean=clean.replace(dayFirst[0],' ')}
 else if(monthFirst){const monthText=monthFirst[1].slice(0,3).toLowerCase(),monthNumber=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(monthText)+1;explicitDate=dateDistance(now.getFullYear(),monthNumber,+monthFirst[2]);if(explicitDate!==null)clean=clean.replace(monthFirst[0],' ')}
 if(explicitDate!==null){offset=explicitDate;foundDate=true}
 const clock=clean.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)/i),military=clean.match(/\bat\s+(?:0?([1-9]|1[0-2])\s*o'?clock|([01]?\d|2[0-3]):([0-5]\d))\b/i);
 if(clock){let h=+clock[1],m=+(clock[2]||0);if(clock[3].toLowerCase().startsWith('p')&&h<12)h+=12;if(clock[3].toLowerCase().startsWith('a')&&h===12)h=0;time=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;foundTime=true;clean=clean.replace(clock[0],' ')}else if(military){let h=military[2]!==undefined?+military[2]:+military[1],m=military[2]!==undefined?+military[3]:0;time=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;foundTime=true;clean=clean.replace(military[0],' ')}
 const partOfDay=clean.match(/\b(morning|afternoon|evening|night)\b/i);if(partOfDay){if(!foundTime){const hours={morning:'07:00',afternoon:'13:00',evening:'17:00',night:'21:00'};time=hours[partOfDay[1].toLowerCase()];foundTime=true}clean=clean.replace(partOfDay[0],' ')}
 if(/\btonight\b/i.test(text)&&!foundTime){time='21:00';foundTime=true}
 let scheduledDate=dateOffset(offset);if(relativeTarget){scheduledDate=dateKey(relativeTarget);time=`${String(relativeTarget.getHours()).padStart(2,'0')}:${String(relativeTarget.getMinutes()).padStart(2,'0')}`}else if(repeatFrequency==='weekdays'&&foundRepeat){const scheduled=new Date(`${scheduledDate}T${time}:00`);while(scheduled.getDay()===0||scheduled.getDay()===6||scheduled<=now)scheduled.setDate(scheduled.getDate()+1);scheduledDate=dateKey(scheduled)}else if(foundTime||weekdayTarget){const scheduled=new Date(`${scheduledDate}T${time}:00`);if(scheduled<=now){scheduledDate=dateOffset(offset+(weekdayTarget?(repeatFrequency==='fortnightly'?14:7):1))}}
 clean=clean.replace(/\b(at|on|in the|please)\b/gi,' ').replace(/\s+/g,' ').trim().replace(/^[,;:]+|[,;:]+$/g,'');
 return{title:clean.trim()||text.trim(),date:scheduledDate,time,foundDate,foundTime,foundPriority,foundCategory,foundRepeat,repeatFrequency,group,category:category?category[0].toUpperCase()+category.slice(1).toLowerCase():'General'};
}
  function fillTaskFieldsFromSpoken(text,force=false){
    const source=(text||'').trim();if(!source)return null;const parsed=parseSpoken(source);
    const hasScheduling=parsed.foundDate||parsed.foundTime,hasOther=parsed.foundPriority||parsed.foundCategory||parsed.foundRepeat;
    if(!force&&!hasScheduling&&!hasOther)return null;
    $('#taskTitle').value=parsed.title;
    if(force||hasScheduling){$('#taskDate').value=parsed.date;$('#taskTime').value=parsed.time;syncScheduleLabels()}
    if(force||parsed.foundPriority)$('#taskImportant').checked=parsed.group==='important';
    if(force||parsed.foundCategory){$('#taskCategory').value=parsed.category;categoryEmojiWasChosen=false;refreshCategoryEmoji(true)}
    if(force||parsed.foundRepeat)$('#taskRepeat').value=parsed.repeatFrequency;
    if(force)$('#taskReminder').checked=true;
    return parsed;
  }
  function startVoiceIntoTask(){
    const Speech=window.SpeechRecognition||window.webkitSpeechRecognition,button=$('#voiceButton'),title=$('#taskTitle');
    const useKeyboardVoice=()=>{button.dataset.keyboardFallback='true';button.classList.remove('listening');button.setAttribute('aria-label','Use your keyboard microphone');title.focus();showToast('Tap the microphone on your keyboard to speak your task.')};
    if(!Speech){useKeyboardVoice();return}
    if(recognition){try{recognition.stop()}catch{}}
    recognition=new Speech();recognition.lang=navigator.language||'en-US';recognition.interimResults=false;recognition.maxAlternatives=1;button.dataset.keyboardFallback='false';button.classList.add('listening');button.setAttribute('aria-label','Listening for task details');showToast('Listening… say your task, date, time, category, and priority');
    recognition.onresult=e=>{const p=fillTaskFieldsFromSpoken(e.results[0][0].transcript,true);title.focus();showToast(`Filled task details: ${p.group==='important'?'Important':'General'} · ${p.category}`)};
    recognition.onerror=e=>{if(['not-allowed','service-not-allowed','network','aborted'].includes(e.error)){useKeyboardVoice();return}useKeyboardVoice()};
    recognition.onend=()=>{button.classList.remove('listening');if(button.dataset.keyboardFallback!=='true')button.setAttribute('aria-label','Create task with voice')};
    try{recognition.start()}catch{useKeyboardVoice()}
  }
  async function renderAdminConsole(){
    if(!isAdminProfile())return;
    $('#settingAllowSignups').checked=appSettings.allow_signups!==false;
    $('#settingVoiceEntry').checked=appSettings.voice_entry_enabled!==false;
    $('#settingReminders').checked=appSettings.reminders_enabled!==false;
    $('#settingAnnouncement').value=appSettings.announcement_text||'';
    if(!navigator.onLine){showToast('Connect to the internet to manage users and settings.');return}
    const [profilesRes,resetsRes,statsRes]=await Promise.all([
      db.from('profiles').select('id,username,display_name,icon,role,created_at').order('username'),
      db.from('password_reset_requests').select('profile_id,requested_at'),
      db.rpc('get_admin_app_stats'),
      loadAppSettings()
    ]);
    if(!profilesRes.error){profiles=profilesRes.data||[];await cacheProfiles(profiles)}
    passwordResetRequests=resetsRes.error?[]:(resetsRes.data||[]);
    const resetByProfile=new Map(passwordResetRequests.map(item=>[item.profile_id,item.requested_at]));
    const stats=Array.isArray(statsRes.data)?statsRes.data[0]:statsRes.data;
    const userProfiles=profiles.filter(p=>p.role!=='admin').sort((a,b)=>{
      const aReq=resetByProfile.has(a.id)?1:0,bReq=resetByProfile.has(b.id)?1:0;
      if(aReq!==bReq)return bReq-aReq;
      return profileName(a).localeCompare(profileName(b));
    });
    $('#statTotalUsers').textContent=stats?String(stats.total_users):String(userProfiles.length);
    $('#statPendingResets').textContent=stats?String(stats.pending_resets):String(passwordResetRequests.length);
    $('#statPushDevices').textContent=stats?String(stats.active_push_devices):'—';
    $('#statCronStatus').textContent=stats?(stats.cron_active?'Active':'Paused'):'—';
    $('#settingAllowSignups').checked=appSettings.allow_signups!==false;
    $('#settingVoiceEntry').checked=appSettings.voice_entry_enabled!==false;
    $('#settingReminders').checked=appSettings.reminders_enabled!==false;
    $('#settingAnnouncement').value=appSettings.announcement_text||'';
    const list=$('#adminUserList');
    if(!userProfiles.length){
      list.innerHTML='<p class="admin-empty-users">No user profiles yet. Use Add user to create one.</p>';
      return;
    }
    list.innerHTML=userProfiles.map(p=>{
      const requestedAt=resetByProfile.get(p.id);
      const resetNote=requestedAt?`<span class="admin-reset-badge" title="Requested ${html(new Date(requestedAt).toLocaleString())}">PIN reset requested</span>`:'';
      return `<div class="admin-user-row" data-user-id="${html(p.id)}"><div class="admin-user-meta"><div class="user-avatar">${html(profileIconFor(p))}</div><div class="admin-user-copy"><div class="admin-user-title"><strong>${html(profileName(p))}</strong>${resetNote}</div><small>@${html(p.username)}</small></div></div><div class="admin-user-actions"><button type="button" class="cancel-btn admin-pin-btn" data-admin-reset-pin="${html(p.id)}">Reset PIN</button><button type="button" class="admin-delete-btn" data-admin-delete-user="${html(p.id)}">Delete</button></div></div>`;
    }).join('');
  }
  async function updateAppSetting(patch,successMessage='Settings saved'){
    if(!isAdminProfile())return false;
    const next={...appSettings,...patch,updated_at:new Date().toISOString()};
    const {data,error}=await db.from('app_settings').update({
      allow_signups:next.allow_signups,
      voice_entry_enabled:next.voice_entry_enabled,
      reminders_enabled:next.reminders_enabled,
      announcement_text:next.announcement_text,
      updated_at:next.updated_at
    }).eq('id',1).select('allow_signups,voice_entry_enabled,reminders_enabled,announcement_text').single();
    if(error){console.error(error);showToast('Could not save setting.');return false}
    appSettings={...appSettings,...data};
    try{localStorage.setItem('sunshine.app-settings',JSON.stringify(appSettings))}catch{}
    showToast(successMessage);
    return true;
  }
  async function handleAdminUserAction(event){
    const resetBtn=event.target.closest('[data-admin-reset-pin]');
    if(resetBtn){
      const target=profiles.find(p=>p.id===resetBtn.dataset.adminResetPin&&p.role!=='admin');
      if(!target)return;
      adminResetTarget=target;
      $('#adminResetPinTitle').textContent=`Reset PIN for ${profileName(target)}`;
      $('#adminResetPinSubtitle').textContent=`Set a new 6–12 digit PIN for @${target.username}.`;
      $('#adminResetPinInput').value='';
      openModal($('#adminResetPinModal'),$('#adminResetPinInput'));
      return;
    }
    const delBtn=event.target.closest('[data-admin-delete-user]');
    if(delBtn){
      const target=profiles.find(p=>p.id===delBtn.dataset.adminDeleteUser&&p.role!=='admin');
      if(!target||!window.confirm(`Delete @${target.username} and permanently remove their account and tasks?`))return;
      const {error}=await db.rpc('admin_delete_profile',{target_profile:target.id});
      if(error){showToast('Could not delete user.');console.error(error);return}
      showToast(`Removed @${target.username}`);
      await renderAdminConsole();
    }
  }
  function renderIconChoiceGrid(container,selectedIcon,onSelect){
    if(!container)return;
    container.replaceChildren();
    iconChoices.forEach(icon=>{
      const button=document.createElement('button');
      button.type='button';
      button.className=`profile-icon-choice${icon===selectedIcon?' selected':''}`;
      button.textContent=icon;
      button.title=iconLabels[icon];
      button.setAttribute('aria-label',`Choose ${iconLabels[icon]}`);
      button.setAttribute('aria-pressed',String(icon===selectedIcon));
      button.onclick=()=>{
        onSelect(icon);
        container.querySelectorAll('.profile-icon-choice').forEach(b=>{
          b.classList.toggle('selected',b===button);
          b.setAttribute('aria-pressed',String(b===button));
        });
      };
      container.append(button);
    });
  }

async function boot(){
    updateInstallButton();
    renderIconChoiceGrid($('#profileIconChoices'),signupIcon,icon=>{signupIcon=icon});
    renderIconChoiceGrid($('#adminCreateIconChoices'),adminCreateIcon,icon=>{adminCreateIcon=icon});
    setupServiceWorkerUpdates();setOfflineIndicator();applyAppearance();$('#topDate').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});$('#greeting').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}).toUpperCase();
    try{const response=await fetch('/api/config',{cache:'no-store'});if(!response.ok)throw new Error('Add the Supabase URL and publishable key to the Vercel project settings.');const config=await response.json();if(!config.url||!config.publishableKey)throw new Error('Supabase project settings are missing.');if(!window.supabase?.createClient)throw new Error('Could not load the Supabase client. Check your internet connection.');supabaseConfig={url:config.url,publishableKey:config.publishableKey};db=window.supabase.createClient(config.url,config.publishableKey);db.auth.onAuthStateChange((event,session)=>{if((event==='TOKEN_REFRESHED'||event==='SIGNED_IN')&&session)updateDeviceSessionTokens(session)});await loadAppSettings();const {data,error}=await db.auth.getSession();if(error)throw error;if(data.session)await enterApp(data.session.user);else{hideStartupSplash();showAuth('login');if(sessionStorage.getItem('sunshine.session-ended')){sessionStorage.removeItem('sunshine.session-ended');showToast('You have been logged out, kindly login in again')}}}
    catch(error){console.error(error);showConfigMessage(error.message)}
  }
  function hideStartupSplash(){const splash=$('#startupSplash');if(splash){splash.classList.add('splash-exit');setTimeout(()=>{splash.hidden=true},220)}}
  function showConfigMessage(message){hideStartupSplash();$('#authGate').hidden=false;$('#appShell').hidden=true;setConfigError(message)}

  $('#loginTab').onclick=()=>showAuth('login');$('#signupTab').onclick=()=>showAuth('signup');
  $('#forgotPasswordBtn').onclick=()=>{$('#forgotUsername').value=$('#loginUsername').value.trim();showAuth('forgot');$('#forgotUsername').focus()};
  $('#backToLoginBtn').onclick=()=>showAuth('login');
  $('#forgotForm').addEventListener('submit',async event=>{
    event.preventDefault();if(!db)return;
    const username=$('#forgotUsername').value.trim();
    if(usernameError(username)){setStatus(usernameError(username),true);return}
    if(username.toLowerCase()==='admin'){setStatus('Change the Admin password from Settings or Supabase Auth.',true);return}
    setStatus('Sending reset request…');
    const {error}=await db.rpc('request_password_reset',{p_username:username});
    if(error){setStatus(error.message||'Could not send reset request.',true);console.error(error);return}
    $('#forgotUsername').value='';
    setStatus('Reset request sent. Ask Admin to set a new PIN for your profile, then sign in here.');
  });
  $('#loginForm').addEventListener('submit',async event=>{event.preventDefault();if(!db)return;const username=$('#loginUsername').value.trim(),password=$('#loginPassword').value;if(usernameError(username)){setStatus(usernameError(username),true);return}pendingRememberLogin=!!$('#loginRemember')?.checked;setStatus('Signing in…');let {data,error}=await db.auth.signInWithPassword({email:usernameEmail(username),password});if(error&&/invalid login credentials/i.test(error.message)){const legacy=await db.auth.signInWithPassword({email:legacyUsernameEmail(username),password});data=legacy.data;error=legacy.error}if(error){pendingRememberLogin=false;setStatus(error.message.toLowerCase().includes('email_provider_disabled')?'Email/password sign-in is disabled in Supabase Auth settings.':'That username and password did not match.',true);return}await enterApp(data.user)});
  $('#cancelAddAccountBtn').onclick=async()=>{if(!db)return;addingAccountMode=false;const {data}=await db.auth.getSession();if(data?.session)await enterApp(data.session.user);else showAuth('login')};
  $('#signupForm').addEventListener('submit',async event=>{event.preventDefault();if(!db)return;await loadAppSettings();if(appSettings.allow_signups===false){syncSignupAvailability();setStatus('New profile registration is currently paused by Admin.',true);return}const username=$('#signupUsername').value.trim(),pin=$('#signupPin').value;if(usernameError(username)){setStatus(usernameError(username),true);return}if(username.toLowerCase()==='admin'){setStatus('Admin is reserved for the administrator profile.',true);return}if(!/^\d{6,12}$/.test(pin)){setStatus('Choose a numeric PIN with 6–12 digits.',true);return}pendingRememberLogin=addingAccountMode;setStatus('Creating your profile…');const {data,error}=await db.auth.signUp({email:usernameEmail(username),password:pin,options:{data:{username,icon:signupIcon}}});if(error){pendingRememberLogin=false;const message=error.message.toLowerCase();const status=message.includes('email_provider_disabled')||message.includes('email signups are disabled')?'Email/password sign-in is disabled in Supabase. Ask Admin to enable the Email provider in Auth settings.':message.includes('already')?'That username is already taken.':message.includes('password')?'That PIN does not meet the password rules. Choose 6–12 digits.':'Could not create the profile: '+error.message;setStatus(status,true);console.error(error);return}if(!data.session){pendingRememberLogin=false;setStatus('Profile created, but email confirmation is still on. Turn off email confirmation in Supabase Auth, then sign in.',true);return}const inserted=await db.from('profiles').insert({id:data.user.id,username,display_name:username,icon:signupIcon,role:'user'});if(inserted.error){pendingRememberLogin=false;setStatus('Account created, but profile setup failed. Ask Admin to check the database setup.',true);console.error(inserted.error);return}await enterApp(data.user)});
  $('#signOut').onclick=async()=>{const leavingId=authUser?.id;toggleAccountMenu(false);await closeAppDrawer();sessionStorage.setItem('sunshine.session-ended','1');await db.auth.signOut();removeDeviceSession(leavingId);addingAccountMode=false;authUser=null;currentProfile=null;selectedProfileId=null;profiles=[];tasks=[];passwordResetRequests=[];adminResetTarget=null;$('#adminConsole').hidden=true;$('#userWorkspace').hidden=false;await loadAppSettings();showAuth('login')};
  let drawerCloseTimer=0,drawerClosePromise=null;
  function openAppDrawer(){const drawer=$('#appDrawer'),scrim=$('#drawerScrim');toggleAccountMenu(false);refreshPushState();if(drawerCloseTimer)clearTimeout(drawerCloseTimer);drawerCloseTimer=0;drawerClosePromise=null;drawer.hidden=false;scrim.hidden=false;scrim.setAttribute('aria-hidden','false');drawer.classList.remove('is-closing');scrim.classList.remove('is-closing');document.body.classList.add('drawer-open');$('#menuToggle').setAttribute('aria-expanded','true');requestAnimationFrame(()=>{drawer.classList.add('is-open');scrim.classList.add('is-open')});drawer.querySelector('[data-drawer-action]')?.focus()}
  function closeAppDrawer(){const drawer=$('#appDrawer'),scrim=$('#drawerScrim');toggleAccountMenu(false);if(!drawer||drawer.hidden)return Promise.resolve();if(drawerClosePromise)return drawerClosePromise;drawer.classList.remove('is-open');drawer.classList.add('is-closing');scrim.classList.remove('is-open');scrim.classList.add('is-closing');scrim.setAttribute('aria-hidden','true');document.body.classList.remove('drawer-open');$('#menuToggle').setAttribute('aria-expanded','false');drawerClosePromise=new Promise(resolve=>{drawerCloseTimer=setTimeout(()=>{drawer.hidden=true;scrim.hidden=true;drawer.classList.remove('is-closing');scrim.classList.remove('is-closing');drawerCloseTimer=0;drawerClosePromise=null;$('#menuToggle').focus();resolve()},260)});return drawerClosePromise}
  $('#drawerProfileToggle').onclick=()=>toggleAccountMenu();
  $('#drawerAccountMenu').addEventListener('click',event=>{
    if(event.target.closest('#addDeviceAccountBtn')){startAddAnotherAccount();return}
    const switchBtn=event.target.closest('[data-switch-device-account]');
    if(switchBtn){switchDeviceAccount(switchBtn.dataset.switchDeviceAccount);return}
    const removeBtn=event.target.closest('[data-remove-device-account]');
    if(removeBtn){
      const id=removeBtn.dataset.removeDeviceAccount;
      const target=loadDeviceSessions().find(item=>item.id===id);
      removeDeviceSession(id);
      renderDeviceAccountMenu();
      if(target)showToast(`Removed @${target.username} from this device`);
    }
  });
  function closeAppMenu(){return closeAppDrawer()}
  async function openDrawerPopup(section){const popupIds={settings:'settingsPopup',appearance:'appearancePopup',snooze:'snoozePopup'},id=popupIds[section];if(!id)return;if(section==='settings'){refreshPushState();renderProfileIconSettings()}if(section==='snooze')renderSnoozedReminders();await closeAppDrawer();openModal($('#'+id),$('#'+id+' .close-modal'))}
  $('#menuToggle').onclick=()=>{const drawer=$('#appDrawer');if(drawer.hidden||drawer.classList.contains('is-closing'))openAppDrawer();else closeAppDrawer()};
  $('#drawerClose').onclick=closeAppDrawer;$('#drawerScrim').addEventListener('click',closeAppDrawer);
  document.querySelectorAll('[data-drawer-action]').forEach(button=>button.addEventListener('click',()=>openDrawerPopup(button.dataset.drawerAction)));
      window.addEventListener('beforeinstallprompt',event=>{if(!isGoogleChrome())return;event.preventDefault();deferredInstallPrompt=event;updateInstallButton()});window.addEventListener('appinstalled',()=>{deferredInstallPrompt=null;updateInstallButton();showToast('Sunshine was added to your home screen')});document.addEventListener('click',event=>{if(event.target.closest('#installApp')){event.preventDefault();installSunshine();return}if(event.target.closest('#calendarToggle')){showAllActiveTasks=!showAllActiveTasks;showToast(showAllActiveTasks?'Showing all active tasks':'Showing this list only');render();return}const snooze=event.target.closest('[data-snooze-minutes]');if(snooze){snoozeNotification(Number(snooze.dataset.snoozeMinutes));return}if(event.target.closest('#snoozeCustomButton')){const minutes=Number($('#snoozeCustomMinutes').value);if(!Number.isInteger(minutes)||minutes<1||minutes>10080){showToast('Enter a whole number from 1 to 10,080 minutes.');$('#snoozeCustomMinutes').focus();return}snoozeNotification(minutes)}});$('#snoozeCustomMinutes').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();$('#snoozeCustomButton').click()}});
  function openSearch(){const panel=$('#searchPanel');panel.hidden=false;panel.classList.remove('search-exit');panel.classList.add('search-enter');$('#searchToggle').setAttribute('aria-expanded','true');requestAnimationFrame(()=>$('#taskSearch').focus())}
  function closeSearch(){const panel=$('#searchPanel');if(!panel||panel.hidden||panel.classList.contains('search-exit'))return;$('#searchToggle').setAttribute('aria-expanded','false');closeCategoryFilter();if(categoryFilter){categoryFilter='';$('#categoryFilter').value='';render()}panel.classList.remove('search-enter');panel.classList.add('search-exit');setTimeout(()=>{if(panel.classList.contains('search-exit')){panel.hidden=true;panel.classList.remove('search-exit')}},180)}
  $('#searchToggle').onclick=()=>{const panel=$('#searchPanel');if(panel.hidden||panel.classList.contains('search-exit'))openSearch();else closeSearch()};
  $('#taskSearch').addEventListener('input',event=>{searchQuery=event.target.value;render()});
  $('#clearSearch').onclick=()=>{$('#taskSearch').value='';searchQuery='';render();$('#taskSearch').focus()};
  $('#categoryFilter').addEventListener('change',event=>{categoryFilter=event.target.value;render()});
  function closeCategoryFilter(){const panel=$('#categoryFilterPanel');if(panel)panel.hidden=true;$('#filterToggle').setAttribute('aria-expanded','false')}
  $('#filterToggle').onclick=()=>{const panel=$('#categoryFilterPanel'),open=panel.hidden;panel.hidden=!open;$('#filterToggle').setAttribute('aria-expanded',String(open))};
  document.addEventListener('click',e=>{if(!e.target.closest('#searchPanel')&&!e.target.closest('#searchToggle'))closeSearch();if(!e.target.closest('.category-filter-control'))closeCategoryFilter()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeAppMenu();closeSearch();closeCategoryFilter();return}const drawer=$('#appDrawer');if(!drawer.hidden&&e.key==='Tab'){const items=[...drawer.querySelectorAll('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])')].filter(item=>item.offsetWidth||item.offsetHeight||item.getClientRects().length);if(!items.length){e.preventDefault();drawer.focus();return}const first=items[0],last=items[items.length-1];if(e.shiftKey&&(document.activeElement===first||!drawer.contains(document.activeElement))){e.preventDefault();last.focus()}else if(!e.shiftKey&&(document.activeElement===last||!drawer.contains(document.activeElement))){e.preventDefault();first.focus()}}});$('#floatingMotionToggle').addEventListener('change',event=>updateAppearance('floating',event.target.checked));$('#showCompletedInCalendarToggle')?.addEventListener('change',event=>{updateAppearance('showCompletedInCalendar',event.target.checked);if(calendarViewOpen)render()});$('#showRepeatingInCalendarToggle')?.addEventListener('change',event=>{updateAppearance('showRepeatingInCalendar',event.target.checked);if(calendarViewOpen)render()});
  $('#adminUserList').addEventListener('click',handleAdminUserAction);
  $('#adminRefreshBtn').onclick=()=>renderAdminConsole();
  $('#adminAddUserBtn').onclick=()=>{$('#adminCreateUsername').value='';$('#adminCreatePin').value='';adminCreateIcon=iconChoices[0];renderIconChoiceGrid($('#adminCreateIconChoices'),adminCreateIcon,icon=>{adminCreateIcon=icon});openModal($('#adminCreateUserModal'),$('#adminCreateUsername'))};
  $('#adminResetPinForm').addEventListener('submit',async event=>{
    event.preventDefault();if(!isAdminProfile()||!adminResetTarget)return;
    const pin=$('#adminResetPinInput').value;
    if(!/^\d{6,12}$/.test(pin)){showToast('Choose a numeric PIN with 6–12 digits.');return}
    const button=$('#adminResetPinSubmit');button.disabled=true;
    const {error}=await db.rpc('admin_reset_user_pin',{target_profile:adminResetTarget.id,new_pin:pin});
    button.disabled=false;
    if(error){console.error(error);showToast(error.message||'Could not reset PIN.');return}
    const name=adminResetTarget.username;
    adminResetTarget=null;
    $('#adminResetPinInput').value='';
    await closeModal($('#adminResetPinModal'));
    showToast(`PIN updated for @${name}`);
    await renderAdminConsole();
  });
  $('#adminCreateUserForm').addEventListener('submit',async event=>{
    event.preventDefault();if(!isAdminProfile())return;
    const username=$('#adminCreateUsername').value.trim(),pin=$('#adminCreatePin').value;
    if(usernameError(username)){showToast(usernameError(username));return}
    if(username.toLowerCase()==='admin'){showToast('Admin is reserved.');return}
    if(!/^\d{6,12}$/.test(pin)){showToast('Choose a numeric PIN with 6–12 digits.');return}
    const button=$('#adminCreateUserSubmit');button.disabled=true;
    try{
      const tempClient=window.supabase.createClient(supabaseConfig.url,supabaseConfig.publishableKey,{auth:{persistSession:false,autoRefreshToken:false}});
      const {data,error}=await tempClient.auth.signUp({email:usernameEmail(username),password:pin,options:{data:{username,icon:adminCreateIcon}}});
      if(error)throw error;
      if(!data?.user?.id)throw new Error('Could not create auth account.');
      const inserted=await db.from('profiles').insert({id:data.user.id,username,display_name:username,icon:adminCreateIcon,role:'user'});
      if(inserted.error)throw inserted.error;
      await closeModal($('#adminCreateUserModal'));
      showToast(`Created user @${username}`);
      await renderAdminConsole();
    }catch(error){
      console.error(error);
      const msg=String(error?.message||'').toLowerCase();
      showToast(msg.includes('already')?'That username is already taken.':(error?.message||'Could not create user.'));
    }finally{button.disabled=false}
  });
  $('#settingAllowSignups').addEventListener('change',async event=>{
    const prev=!event.target.checked;
    const ok=await updateAppSetting({allow_signups:event.target.checked},event.target.checked?'New user signups enabled':'New user signups paused');
    if(!ok)event.target.checked=prev;
  });
  $('#settingVoiceEntry').addEventListener('change',async event=>{
    const prev=!event.target.checked;
    const ok=await updateAppSetting({voice_entry_enabled:event.target.checked},event.target.checked?'Voice entry enabled':'Voice entry disabled');
    if(!ok)event.target.checked=prev;
  });
  $('#settingReminders').addEventListener('change',async event=>{
    const prev=!event.target.checked;
    const ok=await updateAppSetting({reminders_enabled:event.target.checked},event.target.checked?'Task reminders enabled':'Task reminders disabled');
    if(!ok)event.target.checked=prev;
  });
  $('#saveAnnouncementBtn').onclick=()=>updateAppSetting({announcement_text:$('#settingAnnouncement').value.trim()},'Announcement updated');
  $('#clearAnnouncementBtn').onclick=async()=>{$('#settingAnnouncement').value='';await updateAppSetting({announcement_text:''},'Announcement cleared')};
  $('#dismissAnnouncement').onclick=()=>{const text=String(appSettings.announcement_text||'').trim();if(text)try{sessionStorage.setItem('sunshine.dismissed-announcement',text)}catch{};$('#announcementBanner').hidden=true};
  $('#enablePush').onclick=togglePushSubscription;$('#snoozedReminderList').addEventListener('click',manageSnoozedReminder);$('#profileIconSettings').addEventListener('click',saveProfileIcon);$('#saveDisplayName').addEventListener('click',saveDisplayName);$('#categoryEmoji').onclick=()=>{const picker=$('#categoryEmojiPicker');paintCategoryEmojiPicker();picker.hidden=!picker.hidden;$('#categoryEmoji').setAttribute('aria-expanded',String(!picker.hidden))};$('#categoryEmojiPicker').addEventListener('click',chooseCategoryEmoji);document.addEventListener('click',event=>{if(!event.target.closest('.category-entry')){$('#categoryEmojiPicker').hidden=true;$('#categoryEmoji').setAttribute('aria-expanded','false')}});$('#taskCategory').addEventListener('input',()=>{categoryEmojiWasChosen=false;refreshCategoryEmoji()});
  let floatX=20,floatY=150,floatVx=58,floatVy=43,floatLast=0,floatFrame=0,floatPauseUntil=0;
  function setFloatingMode(enabled){const node=$('#floatingActions');if(!node)return;node.classList.toggle('is-static',!enabled);if(!enabled){if(floatFrame)cancelAnimationFrame(floatFrame);floatFrame=0;node.style.transform='';$('#floatingProfileIcon').style.transform='';return}if(!floatFrame)initFloatingActions()}
  function initFloatingActions(){
    const node=$('#floatingActions');if(!node||node.hidden||$('#appShell').hidden||isAdminProfile()||floatFrame)return;let prefs={};try{prefs=JSON.parse(localStorage.getItem(localKey)||'{}')}catch{}if(prefs.floating===false){node.classList.add('is-static');node.style.transform='';return}node.classList.remove('is-static');
    floatX=Math.max(12,Math.random()*(window.innerWidth-node.offsetWidth-24));
    floatY=Math.max(72,Math.random()*(window.innerHeight-node.offsetHeight-floatBottomGap()-60)+40);
    floatFrame=requestAnimationFrame(animateFloatingActions);
  }
  function animateFloatingActions(stamp){
    const node=$('#floatingActions');if(!node)return;
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(reduce){node.style.transform='translate3d(18px,90px,0)';$('#floatingProfileIcon').style.transform='';floatFrame=0;return}if(document.visibilityState!=='visible'||$('#appShell').hidden){floatLast=stamp;floatFrame=0;return}
    const dt=Math.min((stamp-floatLast)/1000,.045)||0;floatLast=stamp;
    const maxX=Math.max(8,window.innerWidth-node.offsetWidth-8),maxY=Math.max(72,window.innerHeight-node.offsetHeight-floatBottomGap());
    if(Date.now()>floatPauseUntil){
      floatX+=floatVx*dt;floatY+=floatVy*dt;
      if(floatX<8||floatX>maxX){floatX=Math.max(8,Math.min(maxX,floatX));floatVx=-Math.sign(floatVx)*(42+Math.random()*52);floatVy+=(Math.random()-.5)*24}
      if(floatY<72||floatY>maxY){floatY=Math.max(72,Math.min(maxY,floatY));floatVy=-Math.sign(floatVy)*(35+Math.random()*48);floatVx+=(Math.random()-.5)*20}
    }
    node.style.transform=`translate3d(${floatX}px,${floatY}px,0)`;
    const icon=$('#floatingProfileIcon');if(icon&&directionalProfileIcons.has(icon.textContent)){const leftward=floatVx<0,reverse=reverseFacingProfileIcons.has(icon.textContent);icon.style.transform=`scaleX(${leftward!==reverse?-1:1})`}else if(icon)icon.style.transform='';
    floatFrame=requestAnimationFrame(animateFloatingActions);
  }
  function floatBottomGap(){const nav=$('#mobileSectionNav');return nav&&window.innerWidth<=900&&getComputedStyle(nav).display!=='none'?nav.offsetHeight+16:8}
  window.addEventListener('resize',()=>{const node=$('#floatingActions');if(node){floatX=Math.max(8,Math.min(floatX,window.innerWidth-node.offsetWidth-8));floatY=Math.max(72,Math.min(floatY,window.innerHeight-node.offsetHeight-floatBottomGap()))}});
  window.addEventListener('pageshow',()=>{if(!floatFrame)initFloatingActions()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){let prefs={};try{prefs=JSON.parse(localStorage.getItem(localKey)||'{}')}catch{}if(prefs.mode==='auto')applyAppearance();if(!floatFrame)initFloatingActions()}});const systemColorScheme=window.matchMedia?.('(prefers-color-scheme: dark)');systemColorScheme?.addEventListener?.('change',()=>{let prefs={};try{prefs=JSON.parse(localStorage.getItem(localKey)||'{}')}catch{}if(prefs.mode==='auto')applyAppearance()});
  $('#openPasswordSettings').onclick=()=>{const admin=currentProfile?.role==='admin';$('#passwordTitle').textContent=admin?'Change Admin password':'Change your PIN';$('#passwordHint').textContent=admin?'Use a private password with at least 10 characters.':'Choose a new PIN with 6–12 digits.';$('#newPassword').inputMode=admin?'text':'numeric';$('#newPassword').placeholder=admin?'At least 10 characters':'6–12 digits';closeModal($('#settingsPopup')).then(()=>openModal($('#passwordModal')))};
  $('#passwordForm').addEventListener('submit',async event=>{event.preventDefault();const value=$('#newPassword').value;const admin=currentProfile?.role==='admin';if(admin?value.length<10:!/^\d{6,12}$/.test(value)){showToast(admin?'Use at least 10 characters for the Admin password.':'Use a numeric PIN with 6–12 digits.');return}const {error}=await db.auth.updateUser({password:value});if(error){showToast('Could not update the password.');console.error(error);return}$('#newPassword').value='';closeModal($('#passwordModal'));showToast('Password updated')});
  document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>updateAppearance('mode',button.dataset.mode)));document.querySelectorAll('[data-scheme]').forEach(button=>button.addEventListener('click',()=>updateAppearance('scheme',button.dataset.scheme)));
  document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>switchView(button.dataset.view)));let taskParsePreviewTimer=0;$('#taskTitle').addEventListener('input',()=>{clearTimeout(taskParsePreviewTimer);const text=$('#taskTitle').value;taskParsePreviewTimer=setTimeout(()=>{if(!text.trim())return;const parsed=parseSpoken(text);if(parsed.foundDate||parsed.foundTime){$('#taskDate').value=parsed.date;$('#taskTime').value=parsed.time;syncScheduleLabels()}if(parsed.foundRepeat)$('#taskRepeat').value=parsed.repeatFrequency;if(parsed.foundPriority)$('#taskImportant').checked=parsed.group==='important';if(parsed.foundCategory){$('#taskCategory').value=parsed.category;categoryEmojiWasChosen=false;refreshCategoryEmoji(true)}},180)});$('#taskTitle').addEventListener('blur',()=>fillTaskFieldsFromSpoken($('#taskTitle').value,false));$('#taskForm').addEventListener('submit',saveTask);$('#taskList').addEventListener('click',event=>{const toggle=event.target.closest('[data-date-group-toggle]');if(!toggle)return;const key=toggle.dataset.dateGroupToggle,collapsed=!collapsedDateGroups.has(key),panel=document.getElementById(toggle.getAttribute('aria-controls'));if(collapsed)collapsedDateGroups.add(key);else collapsedDateGroups.delete(key);toggle.setAttribute('aria-expanded',String(!collapsed));if(panel){panel.classList.toggle('is-collapsed',collapsed);panel.setAttribute('aria-hidden',String(collapsed));panel.inert=collapsed}});$('#taskList').addEventListener('click',taskAction);
  window.addEventListener('pointerdown',handleTaskSwipeStart,{passive:true});window.addEventListener('pointermove',handleTaskSwipeMove,{passive:false});window.addEventListener('pointerup',handleTaskSwipeEnd);window.addEventListener('pointercancel',()=>{if(swipeGesture){swipeGesture.row.style.setProperty('--swipe-x','0px');swipeGesture.row.classList.remove('swipe-left','swipe-right');swipeGesture=null}});
  const floatingModalObserver=new MutationObserver(()=>$('#floatingActions').classList.toggle('modal-open',!!document.querySelector('.modal-backdrop:not([hidden])')));document.querySelectorAll('.modal-backdrop').forEach(modal=>floatingModalObserver.observe(modal,{attributes:true,attributeFilter:['hidden']}));
  setupSheetHandles();
  document.querySelectorAll('[data-close]').forEach(button=>{button.addEventListener('pointerup',event=>{if(event.pointerType!=='touch'&&event.pointerType!=='pen')return;event.preventDefault();event.stopPropagation();closeModal(button.closest('.modal-backdrop'))});button.onclick=event=>{event.preventDefault();event.stopPropagation();closeModal(button.closest('.modal-backdrop'))}});document.querySelectorAll('.modal-backdrop').forEach(backdrop=>backdrop.addEventListener('click',event=>{if(event.target===backdrop)closeModal(backdrop)}));document.addEventListener('keydown',event=>{if(event.key==='Escape'){const openBackdrops=[...document.querySelectorAll('.modal-backdrop:not([hidden])')];if(openBackdrops.length)closeModal(openBackdrops.at(-1));else if(!$('#appDrawer').hidden)closeAppDrawer();return}const backdrop=[...document.querySelectorAll('.modal-backdrop:not([hidden])')].at(-1);if(backdrop&&event.key==='Tab'){const items=[...backdrop.querySelectorAll('a[href],button:not(:disabled):not([hidden]),input:not(:disabled):not([hidden]),select:not(:disabled):not([hidden]),textarea:not(:disabled):not([hidden]),[tabindex]:not([tabindex="-1"])')].filter(item=>item.offsetWidth||item.offsetHeight||item.getClientRects().length);if(!items.length){event.preventDefault();backdrop.querySelector('[role="dialog"]')?.focus();return}const first=items[0],last=items[items.length-1];if(event.shiftKey&&(document.activeElement===first||!backdrop.contains(document.activeElement))){event.preventDefault();last.focus()}else if(!event.shiftKey&&(document.activeElement===last||!backdrop.contains(document.activeElement))){event.preventDefault();first.focus()}}});
  setupSchedulePickers();$('#taskReminder').addEventListener('change',()=>{updateReminderHint();syncReminderLabel()});$('#reminderTimeToggle')?.addEventListener('click',()=>{const chk=$('#taskReminder'),input=$('#taskReminderAt');if(chk&&!chk.checked){chk.checked=true;syncReminderLabel();updateReminderHint()}if(!input)return;input.hidden=false;try{if(typeof input.showPicker==='function')input.showPicker();else input.click()}catch{input.click()}});$('#taskReminderAt')?.addEventListener('change',()=>{syncReminderLabel();$('#taskReminderAt').hidden=true});$('#taskReminderAt')?.addEventListener('blur',()=>{$('#taskReminderAt').hidden=true});$('#voiceButton').onclick=startVoiceIntoTask;$('#floatingTaskButton').onclick=()=>openTask(calendarViewOpen?{date:calendarSelectedDate}:null);$('#calendarViewToggle')?.addEventListener('click',()=>{calendarViewOpen=!calendarViewOpen;calendarOverdueMode=false;if(calendarViewOpen&&!calendarSelectedDate)calendarSelectedDate=todayKey;render()});
  $('#defaultCalendarToggle')?.addEventListener('change',event=>updateAppearance('defaultCalendarView',event.target.checked));
  $('#calendarView')?.addEventListener('click',event=>{
    const nav=event.target.closest('[data-cal-nav]');if(nav){const delta=Number(nav.dataset.calNav);calendarSlideDirection=delta;calendarMonthDate=new Date(calendarMonthDate.getFullYear(),calendarMonthDate.getMonth()+delta,1,12);renderCalendarView();return}
    if(event.target.closest('[data-cal-expand]')){calendarExpanded=!calendarExpanded;renderCalendarView();return}
    if(event.target.closest('[data-cal-overdue]')){calendarOverdueMode=!calendarOverdueMode;renderCalendarView();return}
    if(event.target.closest('[data-cal-add]')){openTask({date:calendarSelectedDate});return}
    const dayBtn=event.target.closest('[data-cal-date]');if(dayBtn){calendarSelectedDate=dayBtn.dataset.calDate;calendarOverdueMode=false;const [y,m]=calendarSelectedDate.split('-').map(Number);if(y&&m&&(y!==calendarMonthDate.getFullYear()||m-1!==calendarMonthDate.getMonth())){const targetMonth=new Date(y,m-1,1,12),currentMonth=new Date(calendarMonthDate.getFullYear(),calendarMonthDate.getMonth(),1,12);calendarSlideDirection=targetMonth>currentMonth?1:-1;calendarMonthDate=targetMonth}renderCalendarView();return}
    taskAction(event);
  });
  $('#calendarView')?.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'&&event.pointerType!=='pen')return;
    const viewport=event.target.closest('.calendar-grid-viewport');if(!viewport)return;
    calendarSwipe={viewport,grid:viewport.querySelector('.calendar-grid'),startX:event.clientX,startY:event.clientY,swiping:false};
  });
  $('#calendarView')?.addEventListener('pointermove',event=>{
    if(!calendarSwipe)return;
    const dx=event.clientX-calendarSwipe.startX,dy=event.clientY-calendarSwipe.startY;
    if(!calendarSwipe.swiping){if(Math.abs(dy)<10||Math.abs(dy)<Math.abs(dx)*1.2)return;calendarSwipe.swiping=true}
    if(calendarSwipe.grid){const drag=Math.max(-24,Math.min(24,dy*0.25));calendarSwipe.grid.style.transform=`translateY(${drag}px)`}
  });
  const finishCalendarSwipe=(event,cancelled=false)=>{
    if(!calendarSwipe)return;
    const gesture=calendarSwipe;calendarSwipe=null;
    if(gesture.grid)gesture.grid.style.transform='';
    if(cancelled||!gesture.swiping)return;
    const dx=event.clientX-gesture.startX,dy=event.clientY-gesture.startY;
    if(Math.abs(dy)>=38&&Math.abs(dy)>Math.abs(dx)*1.2){
      const delta=dy<0?1:-1;
      gesture.viewport.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation()},{capture:true,once:true});
      calendarSlideDirection=delta;
      calendarMonthDate=new Date(calendarMonthDate.getFullYear(),calendarMonthDate.getMonth()+delta,1,12);
      renderCalendarView();
    }
  };
  $('#calendarView')?.addEventListener('pointerup',event=>finishCalendarSwipe(event,false));
  $('#calendarView')?.addEventListener('pointercancel',event=>finishCalendarSwipe(event,true));
  let draggedCalTaskId=null;
  $('#calendarView')?.addEventListener('dragstart',event=>{const row=event.target.closest('.task-row[draggable="true"]');if(!row)return;draggedCalTaskId=row.dataset.id;row.classList.add('is-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',draggedCalTaskId)});
  $('#calendarView')?.addEventListener('dragend',event=>{const row=event.target.closest('.task-row');if(row)row.classList.remove('is-dragging');draggedCalTaskId=null;document.querySelectorAll('.calendar-day-cell.is-drag-over').forEach(c=>c.classList.remove('is-drag-over'))});
  $('#calendarView')?.addEventListener('dragover',event=>{const cell=event.target.closest('.calendar-day-cell[data-cal-date]');if(!cell||!draggedCalTaskId)return;event.preventDefault();event.dataTransfer.dropEffect='move';cell.classList.add('is-drag-over')});
  $('#calendarView')?.addEventListener('dragleave',event=>{const cell=event.target.closest('.calendar-day-cell[data-cal-date]');if(cell)cell.classList.remove('is-drag-over')});
  $('#calendarView')?.addEventListener('drop',async event=>{const cell=event.target.closest('.calendar-day-cell[data-cal-date]');if(!cell)return;event.preventDefault();cell.classList.remove('is-drag-over');const id=draggedCalTaskId||event.dataTransfer.getData('text/plain');const targetDate=cell.dataset.calDate;const task=tasks.find(t=>t.id===id);if(!task||!targetDate||task.task_date===targetDate)return;const clock=(task.task_time||'09:00').slice(0,5);await persistTaskUpdate(task,{task_date:targetDate,scheduled_at:new Date(`${targetDate}T${clock}:00`).toISOString(),reminder_sent_at:null,reminder_snoozed_until:null});calendarSelectedDate=targetDate;calendarOverdueMode=false;showToast('Task rescheduled')});$('#floatingActions').addEventListener('pointerdown',()=>{floatPauseUntil=Date.now()+1100});$('#deleteTask').onclick=deleteEditingTask;$('#deleteRepeatOccurrence').onclick=()=>finishTaskDelete(tasks.find(item=>item.id===editingId),'occurrence');$('#deleteRepeatSeries').onclick=()=>finishTaskDelete(tasks.find(item=>item.id===editingId),'series');$('#clearCompleted').onclick=clearCompletedTasks;
  window.addEventListener('focus',()=>{checkForAppUpdate();if(!isAdminProfile()&&authUser&&currentProfile&&selectedProfileId===authUser.id)loadTasks();checkReminders()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){checkForAppUpdate();if(!isAdminProfile()&&authUser&&currentProfile&&selectedProfileId===authUser.id)loadTasks();checkReminders()}});getNotificationWorker();setInterval(checkReminders,15000);setInterval(()=>checkForAppUpdate(true),15*60_000);startDailyQuotes();boot();
})();
