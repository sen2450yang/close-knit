(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const {match,verify,norm,parseHash,publicHash}=window.KnitMatch;
  const loom=window.CloseKnitLoom;
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const box=$("details");
  const words={
    skip:"制作贺卡",how:"配对原理",code:"源代码",winter:"冬日邮局  /  二〇二六",
    titleA:"把小行星",titleB:"织进毛衣里。",intro:"选一位朋友，让小小的 AI 助手从真实飞掠记录里找到适合对方的小行星，把它织成一张节日贺卡。",
    solo:"一张贺卡",party:"五人套装",when:"2026 年 12 月",name:"卡片上的名字",optional:"选填",link:"复制链接",by:"制作",
    privacy:"名字只在本机排版，分享链接不含姓名。"
  };
  const en=[...document.querySelectorAll("[data-words]")].map(el=>[el,el.textContent]);
  const shortEN=["The runner who races the train","The sister I miss","The round-the-world traveler","The matchbox model maker","The one with the giant tree","The spontaneous road tripper","The miniature collector","The family coming home","The sprinter chasing a new time","The fan of oversized gifts"];
  const shortZH=["追着列车跑的人","想念的姐妹","想环游世界的人","用火柴盒做模型的人","买了棵超大圣诞树的人","随时能出发的自驾爱好者","迷你藏品收藏家","终于团聚的家人","想刷新纪录的短跑选手","喜欢超大号礼物的人"];
  const briefsZH=["总爱和列车赛跑，看谁先到下一站。","想念我的姐妹，好想给她一个拥抱。","愿意花一整年去环游世界。","我的朋友会在火柴盒里搭出完整的小房间。","喜欢巨型装饰品，连树都快装不进家里了。","目的地还没选好，就已经打包上路了。","喜欢收藏模型和小小的宝贝。","这个冬天，一家人终于能在家团聚。","想每天都快一点的短跑选手。","喜欢什么都大一号的朋友，得送一件巨大的礼物。"];
  const zhNotes={close:"愿我们之间，再少一点距离。",hurry:"连包装纸都追不上你。",tiny:"给你的收藏，添一件小宝贝。",roam:"靠窗的位置给你留好了。",bold:"今年的礼物，可能大了点。"};
  const enMetric={hurry:"relative speed, fastest first",close:"closest approach to Earth, nearest first",roam:"distance from Earth, farthest first",tiny:"lower diameter estimate, smallest first",bold:"upper diameter estimate, largest first"};
  const zhMetric={hurry:"相对速度从快到慢",close:"与地球的飞掠距离从近到远",roam:"与地球的飞掠距离从远到近",tiny:"直径估计下限从小到大",bold:"直径估计上限从大到小"};
  const englishDay=["Fri","Sat","Sun","Mon","Tue","Wed","Thu"];
  const chineseDay=["五","六","日","一","二","三","四"];
  const state=parseHash(location.hash);
  const names=Array(10).fill("");
  let cat, current, frontAnim, closeTimer,toastTimer;
  const t=(a,b)=>state.zh?b:a;
  const title=r=>r.name.replace(/^\((.*)\)$/,"$1");
  const toast=text=>{
    $("notice").textContent=text;
    $("notice").classList.add("show");
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("notice").classList.remove("show"),3300);
  };
  function noteFor(m,idx){
    return {row:m.row,trait:m.trait,name:norm(names[idx]),note:state.zh?zhNotes[m.trait]:m.meta.note,zh:state.zh};
  }
  function fillWeek(){
    $("week").replaceChildren();
    cat.days.forEach((date,i)=>{
      const b=document.createElement("button");
      b.type="button";b.dataset.day=String(i);
      b.setAttribute("aria-label",t(englishDay[i]+", December "+(25+i),"12月"+(25+i)+"日，周"+chineseDay[i]));
      const wd=document.createElement("span");wd.textContent=t(englishDay[i],"周"+chineseDay[i]);
      b.append(wd,document.createTextNode(date.slice(-2)));
      $("week").append(b);
    });
  }
  function fillPicker(){
    const labels=state.zh?shortZH:shortEN;
    const choices=labels.slice(0,state.set?5:10).map((v,i)=>new Option((state.set?(i+1)+" / 5   ·   ":"")+v,String(i)));
    $("brief").replaceChildren(...choices);
    $("who").textContent=state.set?t("Edit a card in the set","选择套装中的贺卡"):t("Who is it for?","你想送给谁？");
    $("setinfo").hidden=!state.set;
    $("saveLabel").textContent=state.set?t("Save five cards","保存套装"):t("Save card","保存贺卡");
    $("back").setAttribute("aria-label",state.set?t("Previous friend","上一位朋友"):t("Previous asteroid","上一颗小行星"));
    $("forward").setAttribute("aria-label",state.set?t("Next friend","下一位朋友"):t("Next asteroid","下一颗小行星"));
  }
  function language(){
    document.documentElement.lang=state.zh?"zh-Hans":"en";
    document.title=t("Close Knit · Asteroid holiday cards","Close Knit · 小行星毛衣贺卡");
    for(const [element,fallback] of en)element.textContent=state.zh?words[element.dataset.words]:fallback;
    $("lang").textContent=t("中文","EN");
    $("lang").lang=t("zh-Hans","en");
    $("recipient").placeholder=t("For you","送给你");
    $("shut").setAttribute("aria-label",t("Close","关闭"));
    $("modes").setAttribute("aria-label",t("Number of cards","卡片数量"));
    $("studio").setAttribute("aria-label",t("Card preview","贺卡预览"));
    fillWeek();fillPicker();
  }
  function drawCard(){
    const props=noteFor(current,state.index);
    loom.draw($("art"),props);
    const row=current.row;
    const text=t("Card for "+(props.name||"you")+". "+title(row)+", "+row.day+". Relative speed "+row.speed.toFixed(1)+" km/s. Earth approach distance "+row.lunar.toFixed(1)+" lunar distances. Estimated diameter "+Math.round(row.low)+" to "+Math.round(row.high)+" m. ",
      "送给"+(props.name||"你")+"。"+title(row)+"，"+row.day+"飞掠地球，相对速度每秒"+row.speed.toFixed(1)+"千米，距离约为地月距离的"+row.lunar.toFixed(1)+"倍，估计直径"+Math.round(row.low)+"到"+Math.round(row.high)+"米。");
    $("art").setAttribute("aria-label",text+props.note);
    $("description").textContent=text+props.note;
  }
  function render(animate=true,push=false){
    current=match(cat,state);
    if(!state.set)state.alt=current.rank-1;
    $("brief").value=String(state.index);
    $("recipient").value=names[state.index];
    $("solo").setAttribute("aria-pressed",String(!state.set));
    $("party").setAttribute("aria-pressed",String(state.set));
    for(const b of $("week").children)b.setAttribute("aria-pressed",String(Number(b.dataset.day)===state.day));
    const count=cat.visitors.filter(r=>r.day===current.day).length;
    $("howMany").textContent=t(count+" flybys that day","当天有 "+count+" 次飞掠");
    if(state.set){
      const num=current.plan.cards.filter(c=>c.actual!==current.day).length;
      $("setinfo").textContent=num?t(num+" cards use a nearby date so everyone gets a different asteroid.","其中 "+num+" 张使用相邻日期，每个人都能得到不同的星。"):t("Five people, five distinct asteroids on the same day.","同一天的五颗小行星，分别送给五个人。");
    }
    $("caption").textContent=t("Why "+title(current.row)+"?","为什么选 "+title(current.row)+"？");
    if(animate&&!reduce.matches){
      frontAnim?.cancel();
      frontAnim=$("art").animate([{opacity:.64,transform:"rotate(-1.3deg) scale(.978)"},{opacity:1,transform:"none"}],
        {duration:290,easing:"cubic-bezier(.18,.8,.25,1)"});
    }
    drawCard();
    if(push)history.replaceState(null,"",publicHash(state));
  }
  function shift(direction){
    if(state.set)state.index=(state.index+direction+5)%5;
    else state.alt=(current.rank-1+direction+current.total)%current.total;
    render(true,true);
  }
  function setMode(toSet){
    if(toSet===state.set)return;
    state.set=toSet;
    if(toSet&&state.index>=5)state.index=0;
    state.alt=0;fillPicker();render(true,true);
  }
  function paragraph(text,label){
    const p=document.createElement("p");
    if(label){
      const strong=document.createElement("strong");
      strong.textContent=label+" ";p.append(strong);
    }
    p.append(document.createTextNode(text));$("explanation").append(p);
  }
  function details(pair){
    const a=$("explanation");a.replaceChildren();
    $("topic").textContent=pair?t("Inside this knit","这件毛衣里的故事"):t("How it works","配对原理");
    $("detailTitle").textContent=pair?title(current.row):t("Five friends. One sky.","五位朋友，同一片天空。");
    if(pair){
      const q=document.createElement("blockquote");
      q.textContent=t(current.gift.brief,briefsZH[state.index]);a.append(q);
      const m=current,r=m.row;
      const mat=t(enMetric[m.trait],zhMetric[m.trait]);
      paragraph(t("MiniLM matched this brief to "+mat+".","模型根据送礼描述选择按"+mat+"排列。"),t("The brief.","送礼偏好"));
      const place=t("This visitor ranks "+m.rank+" of "+m.total+". ","这颗小行星在 "+m.total+" 个候选中排第 "+m.rank+"。");
      if(state.set){
        paragraph(place+t("The agent gives each friend a different object. It minimizes day changes first, then keeps everyone's ranks as near the top as it can.","先保证每人一颗不同的星，再尽量减少挪动的天数，最后让大家的排名尽量靠前。"),t("The set.","套装分配"));
      }else{
        paragraph(place+(m.rank===1?t("It was the agent’s first choice for that day.","它是当天的首选。"):t("You’re browsing an alternative. The first pick was "+title(cat.visitors.find(v=>v.id===m.gift.choices[m.day].id&&v.day===m.gift.choices[m.day].actual))+".","你正在浏览备选，原本的首选是 "+title(cat.visitors.find(v=>v.id===m.gift.choices[m.day].id&&v.day===m.gift.choices[m.day].actual))+"。")),t("The match.","匹配结果"));
      }
      if(r.day!==m.day)paragraph(t("Requested "+m.day+". Actual approach "+r.day+". There were fewer than five encounters on the requested day.","所选日期为 "+m.day+"，当天飞掠数不足五次。这颗星的实际飞掠日为 "+r.day+"。"));
      const fx=loom.motifParameters(r);
      paragraph(t("Speed sets the "+fx.tails+" trail "+(fx.tails===1?"stripe":"stripes")+". Earth distance sets the "+fx.stars+" chest stars. The asteroid’s size follows its upper diameter estimate on a log scale.","速度决定 "+fx.tails+" 道尾迹，与地球的距离决定胸前 "+fx.stars+" 颗星。中央图案取直径估计上限，按对数缩放。"),t("The yarn.","毛衣纹样"));
      paragraph(t("The recorded approach was about "+Math.round(r.km).toLocaleString("en-US")+" km from Earth. LD means the average distance from Earth to the Moon. Diameter estimates may overlap.","记录中的飞掠距离约为 "+Math.round(r.km).toLocaleString("zh-CN")+" 千米。LD 是地球到月球的平均距离，不同小行星的直径估计区间可能重叠。"));
      $("goLabel").textContent=t("Open the JPL record","查看 JPL 原始记录");
      $("go").href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr="+encodeURIComponent(r.id);
    }else{
      const film=document.createElement("video");
      film.controls=true;film.playsInline=true;film.preload="none";film.muted=true;
      film.poster="cover.jpg";film.src="demo.mp4";
      film.setAttribute("aria-label",t("Silent 18-second demonstration of five matches for December 30","12 月 30 日的五人套装演示，18 秒，无声"));
      a.append(film);
      paragraph(t("The December 30 feed has two flybys. To find five gifts, the agent adds two visitors from December 29 and one from December 31.","12 月 30 日只有两次飞掠。助手从 29 日补了两颗，再从 31 日补了一颗，给五位朋友各选一颗。"),t("Watch the 18-second example.","18 秒示例"));
      paragraph(t("Pick a gift brief and a day. The arrow buttons let you browse the other asteroids from that day.","选一种送礼偏好和日期，用贺卡下方的箭头浏览当天的其他小行星。"),t("One card.","单张贺卡"));
      paragraph(t("The group planner assigns five different asteroids. It searches neighboring dates only when the chosen day has too few. Use the arrows to name each card, then save a single printable sheet.","五个人分别匹配五颗不同的小行星。当天不够才查看相邻日期。可用箭头逐张填写名字，最后保存成一张可供打印的图。"),t("A set of five.","五人套装"));
      paragraph(t("On December 26, 2026, the agent ran MiniLM on a Fly Sprite. It used a Sprites connector to read 32 Earth approaches from NASA NeoWs for December 25–31. This page replays the 70 matches and seven sets from that run.","2026 年 12 月 26 日，助手在 Fly Sprite 上运行 MiniLM，通过连接器从 NASA NeoWs 取得 12 月 25 至 31 日的 32 条飞掠记录。本页使用这次运行生成的 70 个单人匹配和 7 套组合。"),t("The data.","数据来源"));
      paragraph(t("Names are added to the image in your browser. Sharing a link leaves them out. The cards are keepsakes and grant no rights over an asteroid.","名字只写在本地生成的图片里，不会放进分享链接。卡片是纪念品，不授予小行星所有权。"));
      $("goLabel").textContent=t("View the run record","查看运行记录");
      $("go").href="https://github.com/sen2450yang/close-knit/blob/main/run.json";
    }
    clearTimeout(closeTimer);box.classList.remove("closing");box.showModal();box.scrollTop=0;
  }
  function close(){
    clearTimeout(closeTimer);
    box.querySelector("video")?.pause();
    if(reduce.matches){box.close();return}
    box.classList.add("closing");
    closeTimer=setTimeout(()=>{box.close();box.classList.remove("closing")},170);
  }
  function sheet(){
    // 2 × 3 on A4 with five cut-out cards and a sixth data key.
    const out=loom.canvas(2480,3508),g=out.getContext("2d");
    g.fillStyle="#fffdf7";g.fillRect(0,0,out.width,out.height);
    const temp=loom.canvas(1200,1500);
    for(let i=0;i<6;i++){
      const x=300+958*(i%2),y=66+1130*Math.floor(i/2);
      if(i<5){
        const choice=match(cat,{...state,index:i});
        loom.draw(temp,noteFor(choice,i));
        g.drawImage(temp,x,y,880,1100);
      }else{
        g.fillStyle="#143c32";g.textAlign="center";g.font='630 96px Fraunces, Georgia, serif';
        g.fillText("Close Knit",x+440,y+265);
        g.font='italic 500 58px Fraunces, Georgia, serif';
        g.fillText(t("Five friends. One sky.","五位朋友，同一片天空。"),x+440,y+380,790);
        g.font='500 35px "DM Sans", sans-serif';
        const rows=t(["A real Earth flyby on every card.","Trail stripes follow speed.","Stars follow Earth distance.","LD means one Earth–Moon distance.","Asteroid size uses the high estimate.","","NASA NeoWs   /   December 2026"],
          ["每张卡片都用一次真实的飞掠记录。","尾迹对应速度，星点对应距离。","LD 是地球到月球的平均距离。","中央图案大小取直径估计上限。","","NASA NeoWs   /   2026 年 12 月"]);
        rows.forEach((s,j)=>g.fillText(s,x+440,y+532+65*j,790));
        g.textAlign="start";
      }
      g.strokeStyle="#abac9d";g.lineWidth=1.6;g.setLineDash([8,10]);g.strokeRect(x-5,y-5,890,1110);
    }
    return out;
  }
  async function download(){
    const btn=$("download"), set=state.set;
    btn.disabled=true;
    try{
      const picture=set?sheet():$("art");
      const key=set?"set-"+current.day:current.row.id;
      const data=await new Promise((resolve,reject)=>picture.toBlob(b=>b?resolve(b):reject(new Error("Image creation failed")),"image/png"));
      const url=URL.createObjectURL(data),a=document.createElement("a");
      a.href=url;a.download="close-knit-"+key+".png";
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      toast(set?t("Printable sheet ready · 5 cards","五人打印版已生成"):t("Card ready · 1200 × 1500 PNG","贺卡已生成 · 1200 × 1500 PNG"));
    }catch{toast(t("Couldn’t export. Try saving one card.","导出失败，请尝试单张保存。"))}
    finally{btn.disabled=false}
  }
  async function share(){
    const link=location.origin+location.pathname+publicHash(state);
    try{
      await navigator.clipboard.writeText(link);
      $("shareIcon").setAttribute("href","assets/stitches.svg#check");
      setTimeout(()=>$("shareIcon").setAttribute("href","assets/stitches.svg#link"),2300);
      toast(t("Link copied without names","已复制链接，不含姓名"));
    }catch{
      $("topic").textContent=t("Copy link","复制链接");
      $("detailTitle").textContent=t("Share this pattern","分享纹样");
      $("go").href=link;$("goLabel").textContent=t("Open link","打开链接");
      const field=document.createElement("input");
      field.readOnly=true;field.value=link;field.setAttribute("aria-label",t("Share link","分享链接"));
      $("explanation").replaceChildren(field);
      box.classList.remove("closing");box.showModal();field.select();
    }
  }
  function bind(){
    $("week").onclick=e=>{
      const b=e.target.closest("button[data-day]");if(!b)return;
      state.day=Number(b.dataset.day);state.alt=0;render(true,true);
    };
    $("lang").onclick=()=>{state.zh=!state.zh;language();render(true,true)};
    $("solo").onclick=()=>setMode(false);
    $("party").onclick=()=>setMode(true);
    $("brief").onchange=()=>{state.index=Number($("brief").value);state.alt=0;render(true,true)};
    $("recipient").oninput=()=>{names[state.index]=$("recipient").value;drawCard()};
    $("back").onclick=()=>shift(-1);$("forward").onclick=()=>shift(1);
    $("why").onclick=()=>details(true);$("story").onclick=()=>details(false);
    $("share").onclick=share;$("download").onclick=download;
    $("shut").onclick=close;
    box.addEventListener("cancel",e=>{e.preventDefault();close()});
    box.onclick=e=>{if(e.target===box)close()};
    window.addEventListener("hashchange",()=>{
      Object.assign(state,parseHash(location.hash));language();render();
    });
  }
  async function init(){
    const data=fetch("catalog.json",{credentials:"omit"}).then(async r=>{
      if(!r.ok)throw new Error("Catalog unavailable");
      return verify(await r.json());
    });
    const faces=['italic 500 58px Fraunces','640 66px Fraunces','600 16px "DM Sans"'];
    const fonts=Promise.allSettled(faces.map(f=>document.fonts.load(f)));
    [cat]=await Promise.all([data,fonts]);
    language();bind();render(false);$("loading").hidden=true;
    for(const k of ["back","forward","controls","lang","story","why"])$(k).disabled=false;
  }
  init().catch(()=>{$("loading").textContent=t("The catalog could not be loaded. Reload to try again.","未能加载飞掠记录，请刷新页面。")});
})();
