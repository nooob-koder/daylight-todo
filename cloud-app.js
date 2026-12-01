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
  let db=null, authUser=null, currentProfile=null, profiles=[], selectedProfileId=null, tasks=[], view='important', editingId=null, voiceDraft=null, recognition=null, notificationWorker=null, toastTimer=null, autoThemeTimer=null, tabTransitionTimer=null, signupIcon=iconChoices[0], remindersInFlight=new Set(), pushSubscriptionActive=false, swipeGesture=null, searchQuery='', categoryFilter='';

  function setStatus(message, isError=false){const node=$('#authStatus');node.textContent=message;node.classList.toggle('error',isError)}
  function showAuth(mode='login'){ $('#authGate').hidden=false;$('#appShell').hidden=true;$('#floatingActions').hidden=true;$('#loginForm').hidden=mode!=='login';$('#signupForm').hidden=mode!=='signup';$('#loginTab').classList.toggle('active',mode==='login');$('#signupTab').classList.toggle('active',mode==='signup');$('#authHeading').textContent=mode==='login'?'Welcome back':'Create your profile';$('#authCopy').textContent=mode==='login'?'Sign in to open your personal task list.':'Choose a username, PIN, and profile icon.';setStatus(''); }
  function usernameEmail(username){return `${username.trim().toLowerCase()}@daylight-todo-nooob-koder.vercel.app`}
  function legacyUsernameEmail(username){return `${username.trim().toLowerCase()}@users.example.com`}
  function usernameError(username){return /^[A-Za-z0-9_]{3,24}$/.test(username)?'':'Use 3–24 letters, numbers, or underscores for your username.'}
  function setConfigError(message){$('#authHeading').textContent='One quick setup step';$('#authCopy').textContent=message;$('#loginForm').hidden=true;$('#signupForm').hidden=true;$('#loginTab').hidden=true;$('#signupTab').hidden=true;setStatus('The app needs its Supabase project settings before profiles can sign in.',true)}

  function applyAppearance(){let prefs={};try{prefs=JSON.parse(localStorage.getItem(localKey)||'{}')}catch{}const requestedMode=prefs.mode||'light',hour=new Date().getHours(),effectiveMode=requestedMode==='auto'?(hour>=6&&hour<18?'light':'dark'):requestedMode;document.documentElement.dataset.theme=effectiveMode;document.documentElement.dataset.scheme=prefs.scheme==='indigo'?'white':(prefs.scheme||'sage');const meta=$('meta[name="theme-color"]');if(meta)meta.content=effectiveMode==='dark'?'#000000':'#ffffff';document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.mode===requestedMode));document.querySelectorAll('[data-scheme]').forEach(b=>b.classList.toggle('selected',b.dataset.scheme===document.documentElement.dataset.scheme));const toggle=$('#floatingMotionToggle');if(toggle)toggle.checked=prefs.floating!==false;setFloatingMode(prefs.floating!==false);clearTimeout(autoThemeTimer);if(requestedMode==='auto'){const next=new Date();if(hour<6)next.setHours(6,0,0,100);else if(hour<18)next.setHours(18,0,0,100);else{next.setDate(next.getDate()+1);next.setHours(6,0,0,100)}autoThemeTimer=setTimeout(applyAppearance,Math.max(1000,next.getTime()-Date.now()))}}
  function updateAppearance(key,value){let prefs={};try{prefs=JSON.parse(localStorage.getItem(localKey)||'{}')}catch{}prefs[key]=value;localStorage.setItem(localKey,JSON.stringify(prefs));applyAppearance()}
  function showToast(message){const node=$('#toast');node.textContent=message;node.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.classList.remove('show'),2500)}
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
    renderProfileControls();render();renderProfileIconSettings();showToast('Profile icon updated.');
  }
  function syncScheduleLabels(){const date=$('#taskDate').value,time=$('#taskTime').value;$('#datePickerLabel').textContent=date?formatDate(date,{month:'short',day:'numeric'}):'Date';$('#timePickerLabel').textContent=time?timeLabel(time):'Time';$('#datePickerToggle').setAttribute('aria-label',date?`Change date, ${formatDate(date,{weekday:'long',month:'long',day:'numeric'})}`:'Choose date');$('#timePickerToggle').setAttribute('aria-label',time?`Change time, ${timeLabel(time)}`:'Choose time')}
  function openNativePicker(inputId){const input=$(`#${inputId}`);input.hidden=false;input.focus();try{if(input.showPicker)input.showPicker();else input.click()}catch{input.click()}}
  function setupSchedulePickers(){[['datePickerToggle','taskDate'],['timePickerToggle','taskTime']].forEach(([buttonId,inputId])=>{$(`#${buttonId}`).addEventListener('click',()=>openNativePicker(inputId));$(`#${inputId}`).addEventListener('change',()=>{$(`#${inputId}`).hidden=true;syncScheduleLabels()});$(`#${inputId}`).addEventListener('blur',()=>{if($(`#${inputId}`).value)$(`#${inputId}`).hidden=true})})}
  const modalCloseTimers=new WeakMap(),modalClosePromises=new WeakMap();
  function openModal(backdrop){const timer=modalCloseTimers.get(backdrop);if(timer)clearTimeout(timer);modalCloseTimers.delete(backdrop);modalClosePromises.delete(backdrop);backdrop.classList.remove('is-closing');backdrop.hidden=false;void backdrop.offsetWidth}
  function closeModal(backdrop){if(!backdrop||backdrop.hidden)return Promise.resolve();const pending=modalClosePromises.get(backdrop);if(pending)return pending;backdrop.classList.add('is-closing');$('#categoryEmojiPicker').hidden=true;$('#categoryEmoji').setAttribute('aria-expanded','false');const promise=new Promise(resolve=>{const id=setTimeout(()=>{backdrop.hidden=true;backdrop.classList.remove('is-closing');modalCloseTimers.delete(backdrop);modalClosePromises.delete(backdrop);resolve()},180);modalCloseTimers.set(backdrop,id)});modalClosePromises.set(backdrop,promise);return promise}
  function openTask(task=null){editingId=task?.id||null;$('#taskDate').hidden=true;$('#taskTime').hidden=true;$('#deleteTask').hidden=!task;$('#taskTitle').value=task?.title||'';$('#taskDate').value=task?.task_date||task?.date||todayKey;$('#taskTime').value=(task?.task_time||task?.time||'09:00').slice(0,5);syncScheduleLabels();$('#taskImportant').checked=task?task.task_group==='important':false;$('#taskRepeat').value=task?.repeat_frequency||'none';$('#completionControl').hidden=!task||!task.done;$('#taskCompleted').checked=!!task?.done;$('#taskCategory').value=task?.category||'';categoryEmojiWasChosen=!!task?.category_emoji;$('#taskReminder').checked=task?.reminder??true;refreshCategoryEmoji(true);if(task?.category_emoji)$('#categoryEmoji').textContent=task.category_emoji;$('#modalTitle').textContent=task?'Edit task':'Add a task';$('#saveTask').textContent=task?'Save changes':'Save task';updateReminderHint();$('#categoryEmojiPicker').hidden=true;$('#categoryEmoji').setAttribute('aria-expanded','false');openModal($('#taskModal'));setTimeout(()=>$('#taskTitle').focus(),50)}
  function updateReminderHint(permission=('Notification'in window?Notification.permission:'unsupported')){const note=$('#permissionNote');if(!note)return;if(permission==='denied')note.textContent='Notifications are blocked. Allow them in this site’s settings near the address bar.';else if(permission==='unsupported')note.textContent='This browser does not support desktop notifications.';else if(permission==='granted')note.textContent='Notifications are on. Keep Sunshine open to receive reminders.';else note.textContent='Allow notifications when your browser asks. Keep Sunshine open to receive reminders.';}
  async function permissionForReminders(){if(!('Notification'in window)){updateReminderHint('unsupported');return 'unsupported'}let permission=Notification.permission;if(permission==='default'){try{permission=await Notification.requestPermission()}catch{permission=Notification.permission}}updateReminderHint(permission);return permission;}
  function getNotificationWorker(){if(!('serviceWorker'in navigator)||!window.isSecureContext)return Promise.resolve(null);if(!notificationWorker)notificationWorker=navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).catch(()=>null);return notificationWorker}
  async function showReminder(task){if(!('Notification'in window)||Notification.permission!=='granted')return false;const options={body:task.title,tag:`${authUser.id}-${task.id}`,renotify:false};try{const reg=await getNotificationWorker();if(reg?.showNotification){try{await reg.showNotification('Sunshine reminder',options);return true}catch(error){console.warn('Service worker notification failed; trying the page.',error)}}new Notification('Sunshine reminder',options);return true}catch(error){console.warn('Unable to display task reminder.',error);return false}}
  const pushVapidPublicKey='BA-PcdfdAr0PKiNsKvc3ODAPfT_zWhC51hygCnUn1lZEzb-NwFmhaaPjQTgZE5zdnnqRAgRZrUeiyKIMt5RCyjE';
  function pushKeyBytes(value){const padded=value.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(value.length/4)*4,'=');return Uint8Array.from(atob(padded),char=>char.charCodeAt(0))}
  function isIOSDevice(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
  function isIOSInstalled(){return window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}
  function updatePushHelp(message){const help=$('#pushHelp');if(help)help.textContent=message}
  async function refreshPushState(){
    pushSubscriptionActive=false;const button=$('#enablePush');if(!button)return;
    if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window)||!window.isSecureContext){button.disabled=true;button.textContent='Background reminders unavailable';updatePushHelp('This browser does not support background reminders.');return}
    if(isIOSDevice()&&!isIOSInstalled()){button.disabled=true;button.textContent='Add Sunshine to Home Screen';updatePushHelp('On iPhone or iPad, add Sunshine to your Home Screen first, then open it there to enable reminders.');return}
    if(authUser&&selectedProfileId!==authUser.id){button.disabled=true;button.textContent='Sign in as this profile';updatePushHelp('Background reminders are managed by each profile on its own signed-in devices.');return}
    button.disabled=false;
    try{
      const reg=await getNotificationWorker(),sub=await reg?.pushManager?.getSubscription();
      if(sub&&authUser&&selectedProfileId===authUser.id){
        const {error}=await db.from('push_subscriptions').upsert({user_id:authUser.id,endpoint:sub.endpoint,subscription:sub.toJSON(),updated_at:new Date().toISOString()},{onConflict:'user_id,endpoint'});
        if(error)throw error;pushSubscriptionActive=true;button.textContent='Disable background reminders';updatePushHelp('Enabled on this device. Reminders can arrive when Sunshine is closed.');
      }else{button.textContent='Enable background reminders';updatePushHelp(Notification.permission==='denied'?'Notifications are blocked for this site. Allow them in your browser or device settings, then try again.':'Enable once on each device to receive reminders when Sunshine is closed.')}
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
  function checkReminders(){if(pushSubscriptionActive||!authUser||!currentProfile||selectedProfileId!==authUser.id||!('Notification'in window)||Notification.permission!=='granted')return;const now=Date.now();tasks.forEach(task=>{if(task.done||!task.reminder)return;const at=new Date(`${task.task_date}T${task.task_time}`).getTime();const key=`daylight.notified.${task.user_id}.${task.id}.${task.task_date}.${task.task_time}`;if(at<=now&&now-at<=5*60_000&&!localStorage.getItem(key)&&!remindersInFlight.has(key)){remindersInFlight.add(key);showReminder(task).then(shown=>{if(shown)localStorage.setItem(key,'1')}).catch(error=>console.warn('Unable to display task reminder.',error)).finally(()=>remindersInFlight.delete(key))}})}

  async function loadProfiles(){const {data,error}=await db.from('profiles').select('id,username,icon,role').order('username');if(error)throw error;profiles=data||[];}
  async function ensureProfile(user){const {data,error}=await db.from('profiles').select('id,username,icon,role').eq('id',user.id).maybeSingle();if(error)throw error;if(data)return data;const meta=user.user_metadata||{};if(user.email===usernameEmail('Admin'))throw new Error('Admin profile is not initialized yet. Finish the Admin setup in the Supabase instructions.');const username=meta.username||user.email.split('@')[0];const icon=iconChoices.includes(meta.icon)?meta.icon:iconChoices[0];const created=await db.from('profiles').insert({id:user.id,username,icon,role:'user'}).select('id,username,icon,role').single();if(created.error)throw created.error;return created.data;}
  async function migrateLocalTasks(profile){const marker=`daylight.cloud-migrated.${profile.id}`;if(localStorage.getItem(marker))return;let localUsers=[];try{localUsers=JSON.parse(localStorage.getItem('daylight.users')||'[]')}catch{}const match=localUsers.find(u=>String(u.name||'').toLowerCase()===profile.username.toLowerCase());const legacyKey=match?`daylight.tasks.${match.id}`:(profile.username.toLowerCase()==='parth'?'daylight.tasks':'');if(!legacyKey)return;let legacy=[];try{legacy=JSON.parse(localStorage.getItem(legacyKey)||'[]')}catch{}if(!legacy.length){localStorage.setItem(marker,'1');return}const existing=await db.from('tasks').select('id').eq('user_id',profile.id).limit(1);if(existing.error)throw existing.error;if(!existing.data.length){const rows=legacy.filter(t=>t.title&&t.date&&t.time).map(t=>({user_id:profile.id,title:t.title,task_date:t.date,task_time:t.time,reminder:!!t.reminder,done:!!t.done}));if(rows.length){const inserted=await db.from('tasks').insert(rows);if(inserted.error)throw inserted.error}}localStorage.setItem(marker,'1');}
  async function enterApp(user){
    authUser=user;try{currentProfile=await ensureProfile(user);await migrateLocalTasks(currentProfile);await loadProfiles();selectedProfileId=currentProfile.id;$('#authGate').hidden=true;$('#appShell').hidden=false;$('#floatingActions').hidden=false;initFloatingActions();$('#topDate').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});$('#greeting').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}).toUpperCase();renderProfileControls();await loadTasks();showSwipeDemo();await refreshPushState();checkReminders();}
    catch(error){console.error(error);$('#appShell').hidden=true;$('#authGate').hidden=false;setStatus(error.message||'Could not load your profile. Check the Supabase setup.',true)}
  }
  function renderProfileControls(){const isAdmin=currentProfile.role==='admin';$('#userPicker').hidden=!isAdmin;$('.app-menu .user-picker-label').hidden=!isAdmin;$('#manageUsers').hidden=!isAdmin;$('#floatingProfileIcon').textContent=profileIconFor(currentProfile);$('#floatingProfileIcon').style.transform='';$('#userPicker').innerHTML=profiles.map(p=>`<option value="${html(p.id)}" ${p.id===selectedProfileId?'selected':''}>${html(profileIconFor(p))} ${html(p.username)}${p.role==='admin'?' · Admin':''}</option>`).join('')}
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
  async function loadTasks(){const {data,error}=await db.from('tasks').select('*').eq('user_id',selectedProfileId).order('task_date').order('task_time');if(error){showToast('Could not load tasks. Check your connection.');console.error(error);return}tasks=collapseRepeatSeries(data||[]);render()}
  const dailyQuotes=[
    {text:'Well done is better than well said.',author:'Benjamin Franklin'},
    {text:'You must do the thing you think you cannot do.',author:'Eleanor Roosevelt'},
    {text:'Great things are done by a series of small things brought together.',author:'Vincent van Gogh'},
    {text:'It is not that we have a short time to live, but that we waste a lot of it.',author:'Seneca'}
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
  function startDailyQuotes(){dailyQuoteIndex=Math.floor(Math.random()*dailyQuotes.length);paintDailyQuote();window.setInterval(rotateDailyQuote,8000)}
  function greetingForNow(){
    const hour=new Date().getHours();
    if(hour>=5&&hour<12)return {label:'Morning',emoji:'🌤️'};
    if(hour>=12&&hour<17)return {label:'Afternoon',emoji:'☀️'};
    if(hour>=17&&hour<21)return {label:'Evening',emoji:'⛅'};
    return {label:'Night',emoji:'🌙'};
  }
  function switchView(nextView){if(view===nextView)return;const list=$('#taskList');clearTimeout(tabTransitionTimer);list.classList.remove('tab-entering','tab-leaving');void list.offsetWidth;list.classList.add('tab-leaving');tabTransitionTimer=setTimeout(()=>{view=nextView;render();list.classList.remove('tab-leaving');list.classList.add('tab-entering');setTimeout(()=>list.classList.remove('tab-entering'),240)},110)}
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
    $('#pageTitle').innerHTML=`Good ${html(greeting.label)}, <span class="greeting-accent">${html(currentProfile.username)}</span> ${html(greeting.emoji)}`;
    $('#pageSubtitle').textContent=view==='completed'?'Every finished task is a small win.':'Choose one step and make it yours.';
    const categorySelect=$('#categoryFilter');
    const categoryOptions=[...new Map(tasks.map(task=>[categoryKey(task.category),String(task.category||'General').trim()||'General'])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
    const selectedCategory=categoryFilter;
    categorySelect.innerHTML='<option value="">All categories</option>'+categoryOptions.map(([key,label])=>`<option value="${html(key)}">${html(label)}</option>`).join('');
    categorySelect.value=selectedCategory;
    const baseList=searchQuery.trim()?tasks:(view==='important'?important:view==='general'?general:completed);
    const list=baseList.filter(task=>(!categoryFilter||categoryKey(task.category)===categoryFilter)&&(!searchQuery.trim()||`${task.title||''} ${task.category||''}`.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase())));
    const isSearching=!!searchQuery.trim();
    if(isSearching){$('#sectionTitle').textContent='Search results';$('#sectionHint').textContent='Tasks and categories across all sections.'}
    $('#taskList').innerHTML=list.map((t,index)=>{
      const group=t.done?'completed':(t.task_group==='important'?'important':'general');
      const dateLabel=t.task_date===todayKey?'Today':formatDate(t.task_date,{weekday:'short',month:'short',day:'numeric'});
      return `<article class="task-row task-${group} ${t.done?'is-done':''}" data-id="${html(t.id)}">
        <div class="task-row-content"><div class="task-main"><button type="button" class="task-name task-name-button" data-action="edit" aria-label="Edit ${html(t.title)}">${html(t.title)}</button><div class="task-time">${timeLabel(t.task_time)} · ${html(dateLabel)}${t.reminder?' · Reminder on':''}${t.repeat_frequency&&t.repeat_frequency!=='none'?' · '+repeatLabel(t.repeat_frequency):''}</div><div class="task-category-label">${html(t.category||'General')}</div></div>
        <button type="button" class="task-category-emoji" data-action="edit" aria-label="Edit task category: ${html(t.category||'General')}" title="Edit task">${html(t.category_emoji||'📌')}</button><button type="button" class="task-check desktop-task-check" aria-label="${t.done?'Mark incomplete':'Complete task'}" data-action="toggle" aria-pressed="${t.done?'true':'false'}">${t.done?'✓':''}</button></div><span class="swipe-action-preview" aria-hidden="true">✓</span>

      </article>`;
    }).join('');
    $('#emptyState').hidden=list.length>0;$('#emptyTitle').textContent=isSearching||categoryFilter?'No matching tasks':emptyTitle;$('#emptyText').textContent=isSearching||categoryFilter?'Try another search or category.':emptyText;
    const todaysAll=tasks.filter(t=>t.task_date===todayKey),doneToday=todaysAll.filter(t=>t.done).length;
    $('#progressLabel').textContent=`${doneToday} of ${todaysAll.length} done`;
    $('#progressFill').style.width=todaysAll.length?`${Math.round(doneToday/todaysAll.length*100)}%`:'0%';
    $('#taskList').addEventListener('pointerdown',handleTaskSwipeStart,{passive:true});$('#taskList').addEventListener('pointermove',handleTaskSwipeMove,{passive:false});$('#taskList').addEventListener('pointerup',handleTaskSwipeEnd);$('#taskList').addEventListener('pointercancel',()=>{if(swipeGesture){swipeGesture.row.style.setProperty('--swipe-x','0px');swipeGesture.row.classList.remove('swipe-left','swipe-right');swipeGesture=null}});
  document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
    $('#floatingProfileIcon').textContent=profileIconFor(currentProfile);
  }
  function sortTasks(a,b){return a.task_date.localeCompare(b.task_date)||a.task_time.localeCompare(b.task_time)}
  async function saveTask(event){event.preventDefault();if(!selectedProfileId)return;fillTaskFieldsFromSpoken($('#taskTitle').value,false);const previousTask=editingId?tasks.find(task=>task.id===editingId):null;const repeatFrequency=$('#taskRepeat').value;const preserveRepeatAnchor=!!previousTask&&previousTask.repeat_frequency===repeatFrequency;const row={user_id:selectedProfileId,title:$('#taskTitle').value.trim(),task_date:$('#taskDate').value,task_time:$('#taskTime').value,scheduled_at:new Date($('#taskDate').value+'T'+$('#taskTime').value+':00').toISOString(),reminder_sent_at:null,task_group:$('#taskImportant').checked?'important':'general',done:$('#taskCompleted').checked,repeat_frequency:repeatFrequency,repeat_anchor_date:repeatFrequency==='none'?null:(preserveRepeatAnchor?(previousTask.repeat_anchor_date||previousTask.task_date):$('#taskDate').value),repeat_sequence:preserveRepeatAnchor?Number(previousTask.repeat_sequence||0):0,category:$('#taskCategory').value.trim()||'General',category_emoji:$('#categoryEmoji').textContent,reminder:$('#taskReminder').checked};if(!row.title)return;const reminderPermission=row.reminder?permissionForReminders():Promise.resolve(null);let result;if(editingId)result=await db.from('tasks').update(row).eq('id',editingId).eq('user_id',selectedProfileId);else result=await db.from('tasks').insert(row);if(result.error){showToast('Could not save this task.');console.error(result.error);return}closeModal($('#taskModal'));const wasEditing=!!editingId;editingId=null;if(previousTask?.done&&!row.done)view=row.task_group==='important'?'important':'general';await loadTasks();const permission=await reminderPermission;if(!row.reminder)showToast(wasEditing?'Task updated':'Task added to your day');else if(permission==='granted')showToast(wasEditing?'Task updated':'Task added — reminder enabled');else if(permission==='denied')showToast('Task saved. Allow notifications in your browser site settings.');else showToast('Task saved, but this browser cannot show notifications right now.');}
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
  async function deleteEditingTask(){if(!editingId)return;const task=tasks.find(item=>item.id===editingId);let query=db.from('tasks').delete().eq('user_id',selectedProfileId);query=task?.repeat_series_id?query.eq('repeat_series_id',task.repeat_series_id):query.eq('id',editingId);const {error}=await query;if(error){console.error(error);showToast('Could not delete this task.');return}editingId=null;closeModal($('#taskModal'));await loadTasks();showToast('Task deleted')}
  async function clearCompletedTasks(){const count=tasks.filter(task=>task.done).length;if(!count)return;const listName=profiles.find(profile=>profile.id===selectedProfileId)?.username||'this list';if(!window.confirm(`Clear all ${count} completed tasks from ${listName}'s list? This cannot be undone.`))return;const {error}=await db.from('tasks').delete().eq('user_id',selectedProfileId).eq('done',true);if(error){console.error(error);showToast('Could not clear completed tasks.');return}view='completed';await loadTasks();showToast('Completed tasks cleared.')}
function showSwipeDemo(){if(window.innerWidth>900||!currentProfile)return;const key=`daylight.swipe-hint.${currentProfile.id}`;try{if(localStorage.getItem(key))return}catch{}if(!tasks.length)return;const first=tasks.find(t=>!t.done)||tasks[0];view=first.done?'completed':first.task_group==='important'?'important':'general';render();const row=$('#taskList .task-row');if(!row)return;row.classList.add('swipe-demo');const right=document.createElement('span'),left=document.createElement('span');right.className='swipe-demo-label demo-complete-right';right.textContent='Swipe right · Complete';left.className='swipe-demo-label demo-complete-left';left.textContent='Swipe left · Complete';row.append(right,left);setTimeout(()=>{row.classList.remove('swipe-demo');right.remove();left.remove();try{localStorage.setItem(key,'shown')}catch{}},3100)}
function repeatDateForSequence(task,sequence){
    const anchorText=task.repeat_anchor_date||task.task_date;const [year,month,day]=anchorText.split('-').map(Number);let result;
    if(task.repeat_frequency==='daily')result=new Date(year,month-1,day+sequence,12);
    else if(task.repeat_frequency==='weekly')result=new Date(year,month-1,day+sequence*7,12);
    else if(task.repeat_frequency==='fortnightly')result=new Date(year,month-1,day+sequence*14,12);
    else if(task.repeat_frequency==='monthly'){const targetMonth=month-1+sequence,targetYear=year+Math.floor(targetMonth/12),monthIndex=targetMonth%12,lastDay=new Date(targetYear,monthIndex+1,0).getDate();result=new Date(targetYear,monthIndex,Math.min(day,lastDay),12)}
    else if(task.repeat_frequency==='yearly'){const targetYear=year+sequence,lastDay=new Date(targetYear,month,0).getDate();result=new Date(targetYear,month-1,Math.min(day,lastDay),12)}
    else return null;return dateKey(result)
  }
  async function advanceTask(task){
    if(!task.repeat_frequency||task.repeat_frequency==='none'){
      const {error}=await db.from('tasks').update({done:true}).eq('id',task.id).eq('user_id',selectedProfileId);
      if(error){console.error(error);return false}return true
    }
    let sequence=Number(task.repeat_sequence||0)+1,nextDate=repeatDateForSequence(task,sequence);const clock=(task.task_time||'09:00').slice(0,5);
    while(nextDate&&sequence<10000&&new Date(`${nextDate}T${clock}:00`)<=new Date()){sequence++;nextDate=repeatDateForSequence(task,sequence)}
    if(!nextDate)return false;
    const {error}=await db.from('tasks').update({done:false,task_date:nextDate,task_time:clock,scheduled_at:new Date(`${nextDate}T${clock}:00`).toISOString(),reminder_sent_at:null,repeat_anchor_date:task.repeat_anchor_date||task.task_date,repeat_sequence:sequence}).eq('id',task.id).eq('user_id',selectedProfileId);
    if(error){console.error(error);return false}return true
  }
  function repeatLabel(frequency){return({daily:'Repeats daily',weekly:'Repeats weekly',fortnightly:'Repeats fortnightly',monthly:'Repeats monthly',yearly:'Repeats yearly'})[frequency]||''}
    async function completeTaskBySwipe(task,row,direction){row.classList.add('swipe-completing',direction>0?'swipe-right':'swipe-left');row.style.setProperty('--swipe-x','0px');await new Promise(resolve=>setTimeout(resolve,220));const repeatOk=await advanceTask(task);if(!repeatOk){row.classList.remove('swipe-completing','swipe-right','swipe-left');showToast('Could not schedule the next repeat.');return}await celebrateCompletion();await loadTasks();showToast('Task completed — well done!')}
  function handleTaskSwipeStart(event){if(window.innerWidth>900)return;const row=event.target.closest('.task-row');if(!row||row.classList.contains('is-done')||row.classList.contains('swipe-completing'))return;try{event.currentTarget.setPointerCapture(event.pointerId)}catch{}swipeGesture={row,startX:event.clientX,startY:event.clientY,id:row.dataset.id}}
  function handleTaskSwipeMove(event){if(!swipeGesture)return;const dx=event.clientX-swipeGesture.startX,dy=event.clientY-swipeGesture.startY;if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy))return;event.preventDefault();const magnitude=Math.abs(dx),resisted=magnitude<24?magnitude*.34:8+(magnitude-24)*.72,limited=Math.min(100,resisted),signed=Math.sign(dx)*limited;swipeGesture.row.classList.toggle('swipe-right',dx>0);swipeGesture.row.classList.toggle('swipe-left',dx<0);swipeGesture.row.style.setProperty('--swipe-x',`${signed}px`)}
  async function handleTaskSwipeEnd(event){if(!swipeGesture)return;const gesture=swipeGesture;swipeGesture=null;const dx=event.clientX-gesture.startX,dy=event.clientY-gesture.startY;const valid=Math.abs(dx)>=86&&Math.abs(dx)>Math.abs(dy)*1.25;if(!valid){gesture.row.classList.remove('swipe-right','swipe-left');gesture.row.style.setProperty('--swipe-x','0px');return}const task=tasks.find(item=>item.id===gesture.id);if(!task||task.done)return;gesture.row.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation()},{capture:true,once:true});await completeTaskBySwipe(task,gesture.row,dx)}
    async function taskAction(event){const button=event.target.closest('[data-action]');if(!button)return;const row=button.closest('.task-row'),task=tasks.find(t=>t.id===row.dataset.id);if(!task)return;if(button.dataset.action==='edit'){openTask(task);return}const completing=button.dataset.action==='toggle'&&!task.done;let result;if(button.dataset.action==='toggle'&&task.done)result=await db.from('tasks').update({done:false}).eq('id',task.id).eq('user_id',selectedProfileId);else if(button.dataset.action==='delete'){let query=db.from('tasks').delete().eq('user_id',selectedProfileId);query=task.repeat_series_id?query.eq('repeat_series_id',task.repeat_series_id):query.eq('id',task.id);result=await query}if(result?.error){showToast('Could not update this task.');return}let repeatOk=true;if(completing){repeatOk=await advanceTask(task);if(repeatOk)await celebrateCompletion()}else if(button.dataset.action==='toggle'&&task.done)view=task.task_group==='important'?'important':'general';await loadTasks();if(button.dataset.action==='delete')showToast('Task deleted');else if(completing)showToast(repeatOk?'Task completed — well done!':'Could not schedule the next repeat.');else showToast('Task moved back to your list')}

  const dayOffsets={today:0,tomorrow:1};function dateOffset(days){const d=new Date();d.setDate(d.getDate()+days);return dateKey(d)}
  function parseSpoken(text){
 const now=new Date();let clean=text.trim().replace(/[.!?]+$/,'').replace(/^\s*(please\s+)?(remind me to|remind me|add a task to|add|create a task to|create|i need to|i have to|don't forget to)\s+/i,'');
 let offset=0,time='09:00',foundDate=false,foundTime=false,foundPriority=false,foundCategory=false,foundRepeat=false,repeatFrequency='none',weekdayTarget=false,group='general';
 const repeatMatch=clean.match(/\b(daily|every\s+day|each\s+day|weekly|every\s+week|fortnightly|every\s+fortnight|every\s+two\s+weeks|every\s+other\s+week|monthly|every\s+month|yearly|annually|every\s+year)\b/i);if(repeatMatch){const phrase=repeatMatch[1].toLowerCase();repeatFrequency=/fortnight|two\s+weeks|other\s+week/.test(phrase)?'fortnightly':/daily|every\s+day|each\s+day/.test(phrase)?'daily':/weekly|every\s+week/.test(phrase)?'weekly':/monthly|every\s+month/.test(phrase)?'monthly':'yearly';foundRepeat=true;clean=clean.replace(repeatMatch[0],' ')}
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
 let scheduledDate=dateOffset(offset);if(foundTime||weekdayTarget){const scheduled=new Date(`${scheduledDate}T${time}:00`);if(scheduled<=now){scheduledDate=dateOffset(offset+(weekdayTarget?(repeatFrequency==='fortnightly'?14:7):1))}}
 clean=clean.replace(/\b(at|on|in the|please)\b/gi,' ').replace(/\s+/g,' ').trim().replace(/^[,;:]+|[,;:]+$/g,'');
 return{title:clean.trim()||text.trim(),date:scheduledDate,time,foundDate,foundTime,foundPriority,foundCategory,foundRepeat,repeatFrequency,group,category:category?category[0].toUpperCase()+category.slice(1).toLowerCase():'General'};
}
  function fillTaskFieldsFromSpoken(text,force=false){
    const source=(text||'').trim();if(!source)return null;const parsed=parseSpoken(source);
    const hasScheduling=parsed.foundDate||parsed.foundTime,hasOther=parsed.foundPriority||parsed.foundCategory||parsed.foundRepeat;
    if(!force&&!hasScheduling&&!hasOther)return null;
    $('#taskTitle').value=parsed.title;
    if(force||hasScheduling){$('#taskDate').value=parsed.date;$('#taskTime').value=parsed.time}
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
  async function renderUsers(){const {data,error}=await db.from('profiles').select('id,username,icon,role').order('username');if(error){showToast('Could not load profiles.');return}profiles=data||[];renderProfileControls();$('#userList').innerHTML=profiles.map(p=>`<div class="user-row"><div class="user-avatar">${html(profileIconFor(p))}</div><div class="user-row-name">${html(p.username)}${p.role==='admin'?'<span>Admin</span>':''}${p.id===authUser.id?'<span>Current</span>':''}</div>${p.id!==authUser.id&&p.role!=='admin'?`<button type="button" class="user-remove" data-remove-user="${html(p.id)}" aria-label="Delete ${html(p.username)}">×</button>`:''}</div>`).join('');openModal($('#usersModal'))}
  async function deleteProfile(event){const button=event.target.closest('[data-remove-user]');if(!button)return;const target=profiles.find(p=>p.id===button.dataset.removeUser);if(!target||target.role==='admin'||!window.confirm(`Delete ${target.username} and permanently remove their tasks?`))return;const {error}=await db.rpc('admin_delete_profile',{target_profile:target.id});if(error){showToast('Could not delete profile.');console.error(error);return}profiles=profiles.filter(p=>p.id!==target.id);if(selectedProfileId===target.id){selectedProfileId=currentProfile.id;await loadTasks()}renderProfileControls();$('#userList').innerHTML=profiles.map(p=>`<div class="user-row"><div class="user-avatar">${html(profileIconFor(p))}</div><div class="user-row-name">${html(p.username)}${p.role==='admin'?'<span>Admin</span>':''}${p.id===authUser.id?'<span>Current</span>':''}</div>${p.id!==authUser.id&&p.role!=='admin'?`<button type="button" class="user-remove" data-remove-user="${html(p.id)}" aria-label="Delete ${html(p.username)}">×</button>`:''}</div>`).join('');showToast('Profile removed')}

  async function boot(){
    iconChoices.forEach(icon=>{const button=document.createElement('button');button.type='button';button.className=`profile-icon-choice${icon===signupIcon?' selected':''}`;button.textContent=icon;button.title=iconLabels[icon];button.setAttribute('aria-label',`Choose ${iconLabels[icon]}`);button.setAttribute('aria-pressed',String(icon===signupIcon));button.onclick=()=>{signupIcon=icon;document.querySelectorAll('#profileIconChoices .profile-icon-choice').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button))})};$('#profileIconChoices').append(button)});
    applyAppearance();$('#topDate').textContent=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});$('#greeting').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}).toUpperCase();
    try{const response=await fetch('/api/config',{cache:'no-store'});if(!response.ok)throw new Error('Add the Supabase URL and publishable key to the Vercel project settings.');const config=await response.json();if(!config.url||!config.publishableKey)throw new Error('Supabase project settings are missing.');if(!window.supabase?.createClient)throw new Error('Could not load the Supabase client. Check your internet connection.');db=window.supabase.createClient(config.url,config.publishableKey);const {data,error}=await db.auth.getSession();if(error)throw error;if(data.session)await enterApp(data.session.user);else showAuth('login');}
    catch(error){console.error(error);showConfigMessage(error.message)}
  }
  function showConfigMessage(message){$('#authGate').hidden=false;$('#appShell').hidden=true;setConfigError(message)}

  $('#loginTab').onclick=()=>showAuth('login');$('#signupTab').onclick=()=>showAuth('signup');
  $('#loginForm').addEventListener('submit',async event=>{event.preventDefault();if(!db)return;const username=$('#loginUsername').value.trim(),password=$('#loginPassword').value;if(usernameError(username)){setStatus(usernameError(username),true);return}setStatus('Signing in…');let {data,error}=await db.auth.signInWithPassword({email:usernameEmail(username),password});if(error&&/invalid login credentials/i.test(error.message)){const legacy=await db.auth.signInWithPassword({email:legacyUsernameEmail(username),password});data=legacy.data;error=legacy.error}if(error){setStatus(error.message.toLowerCase().includes('email_provider_disabled')?'Email/password sign-in is disabled in Supabase Auth settings.':'That username and password did not match.',true);return}await enterApp(data.user)});
  $('#signupForm').addEventListener('submit',async event=>{event.preventDefault();if(!db)return;const username=$('#signupUsername').value.trim(),pin=$('#signupPin').value;if(usernameError(username)){setStatus(usernameError(username),true);return}if(username.toLowerCase()==='admin'){setStatus('Admin is reserved for the administrator profile.',true);return}if(!/^\d{6,12}$/.test(pin)){setStatus('Choose a numeric PIN with 6–12 digits.',true);return}setStatus('Creating your profile…');const {data,error}=await db.auth.signUp({email:usernameEmail(username),password:pin,options:{data:{username,icon:signupIcon}}});if(error){const message=error.message.toLowerCase();const status=message.includes('email_provider_disabled')||message.includes('email signups are disabled')?'Email/password sign-in is disabled in Supabase. Ask Admin to enable the Email provider in Auth settings.':message.includes('already')?'That username is already taken.':message.includes('password')?'That PIN does not meet the password rules. Choose 6–12 digits.':'Could not create the profile: '+error.message;setStatus(status,true);console.error(error);return}if(!data.session){setStatus('Profile created, but email confirmation is still on. Turn off email confirmation in Supabase Auth, then sign in.',true);return}const inserted=await db.from('profiles').insert({id:data.user.id,username,icon:signupIcon,role:'user'});if(inserted.error){setStatus('Account created, but profile setup failed. Ask Admin to check the database setup.',true);console.error(inserted.error);return}await enterApp(data.user)});
  $('#addProfile').onclick=async()=>{closeModal($('#usersModal'));await db.auth.signOut();showAuth('signup')};$('#signOut').onclick=async()=>{closeAppMenu();await db.auth.signOut();authUser=null;currentProfile=null;profiles=[];tasks=[];showAuth('login')};
  function closeAppMenu(){const menu=$('#appMenu'),toggle=$('#menuToggle');if(menu)menu.hidden=true;if(toggle)toggle.setAttribute('aria-expanded','false')}
  $('#menuToggle').onclick=()=>{const menu=$('#appMenu'),open=menu.hidden;menu.hidden=!open;$('#menuToggle').setAttribute('aria-expanded',String(open))};
  function openSearch(){const panel=$('#searchPanel');panel.hidden=false;panel.classList.remove('search-exit');panel.classList.add('search-enter');$('#searchToggle').setAttribute('aria-expanded','true');requestAnimationFrame(()=>$('#taskSearch').focus())}
  function closeSearch(){const panel=$('#searchPanel');if(!panel||panel.hidden||panel.classList.contains('search-exit'))return;$('#searchToggle').setAttribute('aria-expanded','false');panel.classList.remove('search-enter');panel.classList.add('search-exit');setTimeout(()=>{if(panel.classList.contains('search-exit')){panel.hidden=true;panel.classList.remove('search-exit')}},180)}
  $('#searchToggle').onclick=()=>{const panel=$('#searchPanel');if(panel.hidden||panel.classList.contains('search-exit'))openSearch();else closeSearch()};
  $('#taskSearch').addEventListener('input',event=>{searchQuery=event.target.value;render()});
  $('#clearSearch').onclick=()=>{$('#taskSearch').value='';searchQuery='';render();$('#taskSearch').focus()};
  $('#categoryFilter').addEventListener('change',event=>{categoryFilter=event.target.value;render()});
  function closeCategoryFilter(){const panel=$('#categoryFilterPanel');if(panel)panel.hidden=true;$('#filterToggle').setAttribute('aria-expanded','false')}
  $('#filterToggle').onclick=()=>{const panel=$('#categoryFilterPanel'),open=panel.hidden;panel.hidden=!open;$('#filterToggle').setAttribute('aria-expanded',String(open))};
  document.addEventListener('click',e=>{if(!e.target.closest('#appMenu')&&!e.target.closest('#menuToggle'))closeAppMenu();if(!e.target.closest('#searchPanel')&&!e.target.closest('#searchToggle'))closeSearch();if(!e.target.closest('.category-filter-control'))closeCategoryFilter()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeAppMenu();closeSearch();closeCategoryFilter()}});$('#floatingMotionToggle').addEventListener('change',event=>updateAppearance('floating',event.target.checked));
  $('#userPicker').addEventListener('change',async()=>{selectedProfileId=$('#userPicker').value;pushSubscriptionActive=false;await loadTasks();await refreshPushState();checkReminders()});$('#manageUsers').onclick=()=>{closeAppMenu();renderUsers()};$('#userList').addEventListener('click',deleteProfile);$('#openAppearance').onclick=()=>{closeAppMenu();openModal($('#appearanceModal'));refreshPushState();renderProfileIconSettings()};$('#enablePush').onclick=togglePushSubscription;$('#profileIconSettings').addEventListener('click',saveProfileIcon);$('#categoryEmoji').onclick=()=>{const picker=$('#categoryEmojiPicker');paintCategoryEmojiPicker();picker.hidden=!picker.hidden;$('#categoryEmoji').setAttribute('aria-expanded',String(!picker.hidden))};$('#categoryEmojiPicker').addEventListener('click',chooseCategoryEmoji);document.addEventListener('click',event=>{if(!event.target.closest('.category-entry')){$('#categoryEmojiPicker').hidden=true;$('#categoryEmoji').setAttribute('aria-expanded','false')}});$('#taskCategory').addEventListener('input',()=>{categoryEmojiWasChosen=false;refreshCategoryEmoji()});
  let floatX=20,floatY=150,floatVx=58,floatVy=43,floatLast=0,floatFrame=0,floatPauseUntil=0;
  function setFloatingMode(enabled){const node=$('#floatingActions');if(!node)return;node.classList.toggle('is-static',!enabled);if(!enabled){if(floatFrame)cancelAnimationFrame(floatFrame);floatFrame=0;node.style.transform='';$('#floatingProfileIcon').style.transform='';return}if(!floatFrame)initFloatingActions()}
  function initFloatingActions(){
    const node=$('#floatingActions');if(!node||node.hidden||$('#appShell').hidden||floatFrame)return;let prefs={};try{prefs=JSON.parse(localStorage.getItem(localKey)||'{}')}catch{}if(prefs.floating===false){node.classList.add('is-static');node.style.transform='';return}node.classList.remove('is-static');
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
  window.addEventListener('pageshow',()=>{if(!floatFrame)initFloatingActions()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){let prefs={};try{prefs=JSON.parse(localStorage.getItem(localKey)||'{}')}catch{}if(prefs.mode==='auto')applyAppearance();if(!floatFrame)initFloatingActions()}});
  $('#openPasswordSettings').onclick=()=>{const admin=currentProfile?.role==='admin';$('#passwordTitle').textContent=admin?'Change Admin password':'Change your PIN';$('#passwordHint').textContent=admin?'Use a private password with at least 10 characters.':'Choose a new PIN with 6–12 digits.';$('#newPassword').inputMode=admin?'text':'numeric';$('#newPassword').placeholder=admin?'At least 10 characters':'6–12 digits';closeModal($('#appearanceModal')).then(()=>openModal($('#passwordModal')))};
  $('#passwordForm').addEventListener('submit',async event=>{event.preventDefault();const value=$('#newPassword').value;const admin=currentProfile?.role==='admin';if(admin?value.length<10:!/^\d{6,12}$/.test(value)){showToast(admin?'Use at least 10 characters for the Admin password.':'Use a numeric PIN with 6–12 digits.');return}const {error}=await db.auth.updateUser({password:value});if(error){showToast('Could not update the password.');console.error(error);return}$('#newPassword').value='';closeModal($('#passwordModal'));showToast('Password updated')});
  document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>updateAppearance('mode',button.dataset.mode)));document.querySelectorAll('[data-scheme]').forEach(button=>button.addEventListener('click',()=>updateAppearance('scheme',button.dataset.scheme)));
  document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>switchView(button.dataset.view)));$('#taskTitle').addEventListener('blur',()=>fillTaskFieldsFromSpoken($('#taskTitle').value,false));$('#taskForm').addEventListener('submit',saveTask);$('#taskList').addEventListener('click',taskAction);
  const floatingModalObserver=new MutationObserver(()=>$('#floatingActions').classList.toggle('modal-open',!!document.querySelector('.modal-backdrop:not([hidden])')));document.querySelectorAll('.modal-backdrop').forEach(modal=>floatingModalObserver.observe(modal,{attributes:true,attributeFilter:['hidden']}));
  document.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>closeModal(button.closest('.modal-backdrop')));document.querySelectorAll('.modal-backdrop').forEach(backdrop=>backdrop.addEventListener('click',event=>{if(event.target===backdrop)closeModal(backdrop)}));document.addEventListener('keydown',event=>{if(event.key==='Escape')document.querySelectorAll('.modal-backdrop').forEach(closeModal)});
  setupSchedulePickers();$('#voiceButton').onclick=startVoiceIntoTask;$('#floatingTaskButton').onclick=()=>openTask();$('#floatingActions').addEventListener('pointerdown',()=>{floatPauseUntil=Date.now()+1100});$('#deleteTask').onclick=deleteEditingTask;$('#clearCompleted').onclick=clearCompletedTasks;
  window.addEventListener('focus',()=>{if(authUser&&currentProfile&&selectedProfileId===authUser.id)loadTasks();checkReminders()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(authUser&&currentProfile&&selectedProfileId===authUser.id)loadTasks();checkReminders()}});getNotificationWorker();setInterval(checkReminders,15000);startDailyQuotes();boot();
})();

