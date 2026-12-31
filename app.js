'use strict';
const API_BASE = 'https://xit-key-server-production-44285e6d.up.railway.app';
const APP_VERSION = '1.0';
const $ = id => document.getElementById(id);
const input = $('key-input'), button = $('verify-btn');
const gates = [
  {title:'اشترك في قناة تلجرام',label:'فتح قناة تلجرام ↗',url:'https://t.me/farouk_xit',brand:'telegram',icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.8 3.2 18.6 20c-.24 1.18-.88 1.47-1.78.92l-4.92-3.63-2.37 2.28c-.26.26-.48.48-.98.48l.35-5.02 9.14-8.26c.4-.35-.09-.55-.62-.2L6.12 13.7 1.3 12.2c-1.05-.33-1.07-1.05.22-1.56L20.4 3.25c.88-.32 1.65.2 1.4-.05Z"/></svg>'},
  {title:'اشترك في قناة يوتيوب',label:'فتح قناة يوتيوب ↗',url:'https://www.youtube.com/@FAROUKXIT',brand:'youtube',icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/></svg>'},
  {title:'انضم إلى قناة واتساب',label:'فتح قناة واتساب ↗',url:'https://whatsapp.com/channel/0029Vb9SVjBLCoX2IICQc919',brand:'whatsapp',icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.04 2A9.9 9.9 0 0 0 3.5 17l-1.3 4.75L7.1 20.5A10 10 0 1 0 12.04 2Zm0 18.2a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-2.8.74.75-2.72-.2-.3A8.2 8.2 0 1 1 12.04 20.2Zm4.5-6.15c-.25-.13-1.48-.73-1.71-.81-.23-.08-.4-.13-.56.13-.17.25-.64.81-.78.98-.14.17-.29.19-.54.06-.25-.13-1.05-.39-2-1.24-.74-.66-1.24-1.48-1.38-1.73-.14-.25-.02-.39.11-.52.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.09s.9 2.43 1.02 2.6c.13.17 1.77 2.7 4.28 3.79.6.26 1.07.42 1.44.54.6.19 1.14.16 1.57.1.48-.07 1.48-.61 1.69-1.2.21-.59.21-1.1.15-1.2-.06-.11-.23-.17-.48-.3Z"/></svg>'}
];
let gateIndex=0, countdown=null, remaining=8, timerStarted=false;
function getDeviceId(){
  let id=localStorage.getItem('farouk_xit_device_id');
  if(!id){id=crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);});localStorage.setItem('farouk_xit_device_id',id);}
  return id;
}
function showGate(){
  clearInterval(countdown);remaining=8;timerStarted=false;
  $('countdown-circle').hidden=true;$('countdown-number').textContent='8';$('countdown-circle').style.setProperty('--timer-progress','0deg');
  const g=gates[gateIndex];
  $('welcome-screen').hidden=true;$('gate-screen').hidden=false;$('key-hero').hidden=true;$('form-card').hidden=true;$('result-card').hidden=true;
  $('step-label').textContent=`التحقق ${gateIndex+1} من 3`;$('step-count').textContent=`${Math.round((gateIndex+1)/3*100)}%`;
  $('progress-fill').style.width=`${(gateIndex+1)/3*100}%`;
  $('gate-title').textContent=g.title;$('gate-symbol').className='gate-symbol '+g.brand;$('gate-symbol').innerHTML=g.icon;$('join-link').textContent=g.label;$('join-link').href=g.url;
  $('status').textContent='';
}
$('start-btn').addEventListener('click',()=>{gateIndex=0;showGate();});
$('join-link').addEventListener('click',()=>{
  if(timerStarted)return;timerStarted=true;remaining=8;
  const circle=$('countdown-circle'), number=$('countdown-number');
  circle.hidden=false;number.textContent=remaining;circle.style.setProperty('--timer-progress','0deg');
  countdown=setInterval(()=>{
    remaining--;number.textContent=remaining;
    circle.style.setProperty('--timer-progress',`${((8-remaining)/8)*360}deg`);
    if(remaining<=0){
      clearInterval(countdown);
      if(gateIndex<2){gateIndex++;showGate();}
      else{issuePersonalKey();}
    }
  },1000);
});

async function issuePersonalKey(){
  $('gate-screen').hidden=true;$('key-hero').hidden=false;$('form-card').hidden=true;$('result-card').hidden=true;
  $('status').textContent='جارٍ إنشاء مفتاحك الشخصي...';
  try{
    const response=await fetch(API_BASE+'/issue',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:APP_VERSION,deviceId:getDeviceId()}),cache:'no-store'});
    const data=await response.json();
    if(!response.ok||!data.key) throw new Error(data.message||'خدمة إصدار المفاتيح غير مفعّلة على السيرفر بعد.');
    $('form-card').hidden=false;input.value=data.key;$('status').textContent='تم إنشاء مفتاحك الشخصي. احتفظ به ولا تشاركه.';
  }catch(e){$('status').textContent=e.message||'تعذر إنشاء المفتاح. حاول لاحقاً.';}
}
function showResult(ok,title,message){$('form-card').hidden=true;$('result-card').hidden=false;$('result-icon').textContent=ok?'✓':'!';$('result-icon').style.background=ok?'#123d2a':'#45151b';$('result-icon').style.color=ok?'#4ce39b':'#ff6575';$('result-title').textContent=title;$('result-message').textContent=message;}
button.addEventListener('click',verify);
input.addEventListener('input',()=>{input.value=input.value.toUpperCase().replace(/[^A-Z0-9-]/g,'');$('status').textContent='';});
input.addEventListener('keydown',e=>{if(e.key==='Enter')verify();});
async function verify(){
  const key=input.value.trim();if(!/^XIT-[A-Z0-9]{8}$/.test(key)){$('status').textContent='أدخل مفتاحاً صحيحاً بصيغة XIT-XXXXXXXX.';return;}
  button.disabled=true;button.querySelector('span').textContent='جارٍ التحقق...';$('status').textContent='';
  try{const response=await fetch(API_BASE+'/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,version:APP_VERSION,deviceId:getDeviceId()}),cache:'no-store'});const raw=await response.text();let data;try{data=raw?JSON.parse(raw):{};}catch(_){throw new Error(`استجابة التحقق غير صالحة (HTTP ${response.status}).`);}if(!raw)throw new Error(`السيرفر لم يُرجع بيانات (HTTP ${response.status}).`);if(!response.ok)throw new Error('تعذر الاتصال بسيرفر التحقق.');
    if(data.valid)showResult(true,'تم قبول المفتاح','مفتاحك صالح ودائم ومربوط بهذا الجهاز. يمكنك الآن فتح التطبيق.');
    else{const messages={KEY_NOT_FOUND:'هذا المفتاح غير موجود.',KEY_BLOCKED:'تم إيقاف هذا المفتاح من الإدارة.',DEVICE_MISMATCH:'هذا المفتاح مرتبط بجهاز آخر.',INVALID_REQUEST:'بيانات التحقق غير صحيحة.'};showResult(false,'لم يتم قبول المفتاح',messages[data.error]||'فشل التحقق. تأكد من المفتاح وحاول مجدداً.');}
  }catch(e){$('status').textContent=e.message||'تعذر الاتصال بالسيرفر. تحقق من الإنترنت.';}
  finally{button.disabled=false;button.querySelector('span').textContent='تحقق من المفتاح';}
}
$('again-btn').addEventListener('click',()=>{$('result-card').hidden=true;$('form-card').hidden=false;$('key-hero').hidden=false;$('status').textContent='';});
