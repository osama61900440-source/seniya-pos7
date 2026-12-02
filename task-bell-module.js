/* ===== SENIYA TASKS & ORDERS -> HEADER BELL (🔔) =====
   - Staff bell : tasks/orders the owner assigned/sent (only once scheduledDate has arrived)
   - Owner bell : tasks/orders staff completed/updated/sent
   - Tap        : mark read -> close panel -> open "📋 የስራ ዕቅድ እና ትዕዛዞች" on the right tab/date
   Notifications are DERIVED from the synced tasks/incomingOrders (so they work across devices);
   only the per-user read flags live in localStorage. */
(function(){
  var ORDER_GATE_BY_EXPECTED=true;           // orders become active on their expectedDate (set false = notify at once)
  var READ_KEY="seniya_tn_read_v1", lastUnread=null;
  function pad(n){return String(n).padStart(2,"0")}
  function ymd(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
  function today(){try{return ti()}catch(e){return ymd(new Date())}}
  function tomorrow(){var d=new Date();d.setDate(d.getDate()+1);return ymd(d)}
  function dayMs(s){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s||""));return m?new Date(+m[1],+m[2]-1,+m[3]).getTime():0}
  function norm(x){return String(x==null?"":x).replace(/\s+/g," ").trim().toLowerCase()}
  function last9(x){return String(x||"").replace(/\D/g,"").slice(-9)}
  function storeId(){try{return String((typeof dc==="function"&&dc())||(window.G&&window.G.currentStoreId)||"store_default")}catch(e){return"store_default"}}
  function actor(){
    var u={};try{u=Fd()||{}}catch(e){}
    var isEmp=false;try{isEmp=!!(window.__seniyaIsEmployee&&window.__seniyaIsEmployee())}catch(e){}
    var role=(!isEmp&&String(u.role||"").toLowerCase()==="admin")?"admin":"employee";
    var phone=last9(u.phone||(typeof Si==="function"?Si():""));
    var name=u.name||u.fullName||u.full_name||u.displayName||"",rec=null;
    var emps=(window.G&&window.G.data&&window.G.data.employees)||[];
    if(phone)for(var i=0;i<emps.length;i++){if(emps[i]&&last9(emps[i].phone)===phone){rec=emps[i];break}}
    if(rec&&!name)name=rec.name||rec.fullName||"";
    var names=[name,u.fullName,u.name,rec&&rec.name,rec&&rec.fullName].map(norm).filter(Boolean);
    return{role:role,name:name||(role==="admin"?"ባለቤት":"ሰራተኛ"),key:phone||norm(name)||role,names:names};
  }
  function forMe(assignee,a){var x=norm(assignee);return!x||x==="ሁሉም"||a.names.indexOf(x)>=0}
  function rk(a){return READ_KEY+"::"+storeId()+"::"+a.key}
  function readMap(a){try{return JSON.parse(localStorage.getItem(rk(a))||"{}")||{}}catch(e){return{}}}
  function markRead(key){try{var a=actor(),m=readMap(a);m[key]=1;var ks=Object.keys(m);if(ks.length>400)ks.slice(0,ks.length-400).forEach(function(k){delete m[k]});localStorage.setItem(rk(a),JSON.stringify(m))}catch(e){}}
  function when(d,td,tm){return d?(d===td?"ዛሬ":d===tm?"ነገ":d):""}

  function items(){
    var a=actor(),td=today(),tm=tomorrow(),out=[],D=(window.G&&window.G.data)||{};
    (Array.isArray(D.tasks)?D.tasks:[]).forEach(function(t){
      if(!t||t.id==null)return;
      var sched=t.scheduledDate||t.dueDate||"",title=t.title||"የስራ ዕቅድ",ev=t.lastEvent;
      if(a.role==="employee"){
        // owner -> staff : active only when scheduledDate has arrived (todayKey >= scheduledDate)
        if(t.lastActorRole==="admin"&&t.notifRev&&!t.completed&&forMe(t.assignee,a)&&(!sched||sched<=td)){
          out.push({key:"t|"+t.id+"|a|"+t.notifRev,tab:"tasks",filter:t.dueDate===td?"today":t.dueDate===tm?"tomorrow":"all",
            title:"📋 አዲስ የስራ ዕቅድ ተሰጥቶዎታል",sub:title+(sched?" · 📅 "+when(sched,td,tm):"")+(t.lastActorName?" · 👤 "+t.lastActorName:""),
            ts:Math.max(+t.notifRev||0,dayMs(sched))});
        }
      }else if(t.lastActorRole==="employee"){
        var ic=ev==="completed"?"✅":ev==="reopened"?"↩️":ev==="created"?"➕":"✏️";
        var vb=ev==="completed"?"ስራ አጠናቀቀ":ev==="reopened"?"ስራ መልሶ ከፈተ":ev==="created"?"አዲስ የስራ ዕቅድ ላከ":"የስራ ዕቅድ አዘመነ";
        out.push({key:"t|"+t.id+"|u|"+(t.updatedAt||0),tab:"tasks",filter:t.dueDate===td?"today":t.dueDate===tm?"tomorrow":"all",
          title:ic+" "+(t.lastActorName||"ሰራተኛ")+" "+vb,sub:title+(t.dueDate?" · 📅 "+when(t.dueDate,td,tm):""),ts:+t.updatedAt||0});
      }
    });
    (Array.isArray(D.incomingOrders)?D.incomingOrders:[]).forEach(function(o){
      if(!o||o.id==null)return;
      var sched=ORDER_GATE_BY_EXPECTED?(o.scheduledDate||o.expectedDate||""):"",nm=o.name||"ዕቃ",arrived=o.status==="ገብቷል"||o.status==="arrived";
      if(a.role==="employee"){
        if(o.lastActorRole==="admin"&&o.notifRev&&!arrived&&(!sched||sched<=td)){
          out.push({key:"o|"+o.id+"|a|"+o.notifRev,tab:"incoming",filter:"all",title:"📦 አዲስ ትዕዛዝ/የሚመጣ ዕቃ",
            sub:nm+" · "+(o.quantity||1)+" "+(o.unit||"ፍሬ")+(sched?" · 📅 "+when(sched,td,tm):""),ts:Math.max(+o.notifRev||0,dayMs(sched))});
        }
      }else if(o.lastActorRole==="employee"){
        out.push({key:"o|"+o.id+"|u|"+(o.updatedAt||0),tab:"incoming",filter:"all",
          title:"📦 "+(o.lastActorName||"ሰራተኛ")+" "+(o.lastEvent==="arrived"?"ዕቃ ወደ ክምችት አስገባ":o.lastEvent==="created"?"አዲስ ትዕዛዝ ላከ":"የትዕዛዝ መረጃ አዘመነ"),
          sub:nm+" · "+(o.quantity||1)+" "+(o.unit||"ፍሬ"),ts:+o.updatedAt||0});
      }
    });
    var rm=readMap(a);
    out.forEach(function(x){x.read=!!rm[x.key]});
    out.sort(function(x,y){return y.ts-x.ts});
    return out.slice(0,60);
  }
  function refresh(){
    try{
      var list=items(),n=list.filter(function(x){return!x.read}).length;
      var bs=document.querySelectorAll(".stk-bell-badge");
      for(var i=0;i<bs.length;i++){bs[i].textContent=n>9?"9+":String(n);bs[i].style.display=n?"flex":"none"}
      if(lastUnread!==null&&n>lastUnread&&typeof ne==="function")ne("🔔 አዲስ የስራ/ትዕዛዝ ማሳወቂያ");
      lastUnread=n;
    }catch(e){}
  }
  function openTarget(it){
    try{if(typeof window.openTasksAndOrdersPage==="function")window.openTasksAndOrdersPage({tab:it.tab,filter:it.filter})}catch(e){}
  }
  window.seniyaTaskBellOpen=function(){
    var list=items();
    Gr("🔔 ማሳወቂያዎች",function(c,close){
      if(!list.length){c.appendChild(B("div",{class:"helpmsg"},"ምንም ማሳወቂያ የለም።"));return}
      if(list.some(function(x){return!x.read})){
        var all=B("button",{type:"button",class:"btn btn-block",style:{marginBottom:"10px"}},"✓ ሁሉንም እንደተነበበ ምልክት አድርግ");
        all.addEventListener("click",function(){list.forEach(function(x){markRead(x.key)});close();refresh()});
        c.appendChild(all);
      }
      list.forEach(function(it){
        var row=B("button",{type:"button",class:"card",style:{width:"100%",textAlign:"left",padding:"12px",marginBottom:"8px",borderRadius:"12px",cursor:"pointer",
          border:"1.5px solid "+(it.read?"#e2e8f0":"#3b82f6"),background:it.read?"#ffffff":"#eff6ff"}},
          [B("div",{style:{fontSize:"14px",fontWeight:it.read?"700":"900",color:"#0f172a"}},it.title),
           B("div",{style:{fontSize:"12.5px",color:"#64748b",marginTop:"3px"}},it.sub)]);
        row.addEventListener("click",function(){markRead(it.key);close();refresh();setTimeout(function(){openTarget(it)},0)});
        c.appendChild(row);
      });
    });
  };
  window.seniyaTaskBell=function(){
    var badge=B("span",{class:"stk-bell-badge",style:{position:"absolute",top:"0",right:"0",minWidth:"17px",height:"17px",padding:"0 4px",boxSizing:"border-box",
      borderRadius:"9px",background:"#ef4444",color:"#fff",fontSize:"10px",fontWeight:"900",display:"none",alignItems:"center",justifyContent:"center"}},"0");
    var b=B("button",{type:"button",class:"stk-bell","aria-label":"ማሳወቂያዎች",title:"ማሳወቂያዎች",style:{position:"relative",background:"transparent",border:"none",
      color:"#ffffff",fontSize:"21px",cursor:"pointer",padding:"6px 8px",flexShrink:"0"}},["🔔",badge]);
    b.addEventListener("click",function(e){e.stopPropagation();window.seniyaTaskBellOpen()});
    setTimeout(refresh,0);
    return b;
  };
  window.__seniyaTaskBellRefresh=refresh;window.seniyaTaskNotifications=items;

  /* stamp who did what on every save (single choke points) */
  function install(){
    if(window.__stkWrapped)return true;
    var t0=window.saveTaskToFirestore,o0=window.saveIncomingOrderToFirestore;
    if(typeof t0!=="function"||typeof o0!=="function")return false;
    function find(list,id){list=Array.isArray(list)?list:[];for(var i=0;i<list.length;i++){if(list[i]&&String(list[i].id)===id)return list[i]}return null}
    window.saveTaskToFirestore=function(r,s){
      try{if(r&&typeof r==="object"){
        var a=actor(),prev=r.id!=null?find(window.G&&window.G.data&&window.G.data.tasks,String(r.id)):null;
        r=Object.assign({},r);
        if(r.dueDate)r.scheduledDate=r.dueDate;
        var was=!!(prev&&prev.completed),now=!!r.completed;
        r.lastActorRole=a.role;r.lastActorName=a.name;r.lastActorKey=a.key;
        if(!prev&&!r.createdByRole){r.createdByRole=a.role;r.createdByName=a.name}
        r.lastEvent=now!==was?(now?"completed":"reopened"):(prev?"updated":"created");
        if(a.role==="admin"&&now===was)r.notifRev=Date.now();
      }}catch(e){}
      var p=t0.call(this,r,s);refresh();try{Promise.resolve(p).then(refresh,refresh)}catch(e){}return p;
    };
    window.saveIncomingOrderToFirestore=function(r,s){
      try{if(r&&typeof r==="object"){
        var a=actor(),prev=r.id!=null?find(window.G&&window.G.data&&window.G.data.incomingOrders,String(r.id)):null;
        r=Object.assign({},r);
        if(r.expectedDate)r.scheduledDate=r.expectedDate;
        var arr=function(x){return x&&(x.status==="ገብቷል"||x.status==="arrived")};
        r.lastActorRole=a.role;r.lastActorName=a.name;r.lastActorKey=a.key;
        r.lastEvent=arr(r)&&!arr(prev)?"arrived":(prev?"updated":"created");
        if(a.role==="admin"&&!arr(r))r.notifRev=Date.now();
      }}catch(e){}
      var p=o0.call(this,r,s);refresh();try{Promise.resolve(p).then(refresh,refresh)}catch(e){}return p;
    };
    window.__stkWrapped=true;return true;
  }
  if(!install()){var tries=0,iv=setInterval(function(){if(install()||++tries>40)clearInterval(iv)},500)}
  setInterval(refresh,20000);                       // also flips tomorrow's items on at midnight
  try{document.addEventListener("visibilitychange",function(){if(!document.hidden)refresh()});window.addEventListener("focus",refresh)}catch(e){}
})();
