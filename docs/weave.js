/* Close Knit · the garment is drawn from yarn-sized marks, one stitch at a time. */
(() => {
  "use strict";
  const colors = {
    close: ["#123f36", "#cf363a", "#fff1c9", "#24594f", "#ffbe47", "#ff9593", "#7a2633"],
    hurry: ["#172e50", "#e04732", "#fff1ce", "#204673", "#ffbf3a", "#78ccdc", "#8f352a"],
    roam:  ["#22445a", "#087864", "#fdf2cb", "#123448", "#ffc949", "#f48c69", "#024c43"],
    tiny:  ["#7d253e", "#288475", "#fff3d8", "#193b40", "#ffcb54", "#ff9395", "#1b5051"],
    bold:  ["#461d3d", "#bc2446", "#fff1c2", "#512549", "#ffd13f", "#f5a8c6", "#7e1638"]
  };
  const canvas = (w,h) => Object.assign(document.createElement("canvas"),{width:w,height:h});
  const rnd = initial => {
    let x = (initial | 0) || 7;
    return () => {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      return (x >>> 0) / 4294967296;
    };
  };
  const clamp = (x,min,max) => Math.min(max,Math.max(min,x));
  const PERIOD=10;
  const square=(x,y,w,h,c,g)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  function line(g,x0,y0,x1,y1,ink,width=1) {
    g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1,y1); g.strokeStyle=ink; g.lineWidth=width; g.stroke();
  }
  function thread(ink) {
    const tile=canvas(60,60),g=tile.getContext("2d");
    const random=rnd(332);
    square(0,0,60,60,ink,g);
    square(0,0,60,60,"rgba(38,9,6,.36)",g);
    g.lineCap="round";
    for(let j=-1;j<=6;j++) for(let i=-1;i<=6;i++) {
      const x=i*PERIOD+5+random()*.65,y=j*PERIOD+.18;
      for(const dir of [-1,1]) {
        const cast=(dx,dy,color,weight)=>{
          g.beginPath();g.moveTo(x+dir*3.9+dx,y+.25+dy);
          g.bezierCurveTo(x+dir*4.3+dx,y+4.6+dy,x+dir*2.1+dx,y+6.7+dy,x+dir*.55+dx,y+9.5+dy);
          g.strokeStyle=color;g.lineWidth=weight;g.stroke();
        };
        cast(.2,1.7,"rgba(24,9,5,.3)",5.1);
        cast(0,0,ink,4.8);
        cast(-.6,-.45,"rgba(255,255,232,"+(.1+.16*random())+")",1.3);
        cast(1.15,.1,"rgba(51,23,13,.12)",1.05);
        for(let n=0;n<3;n++){
          const fy=y+1.6+2.3*n;
          line(g,x+dir*(4.5-n),fy,x+dir*(2.3-n),fy+2.15,"rgba(255,251,206,.22)",.6);
        }
      }
    }
    return tile;
  }
  const yarn = new Map();
  function tiles(pal) {
    return pal.map(c=>{
      if(!yarn.has(c))yarn.set(c,thread(c));
      return yarn.get(c);
    });
  }
  function fabric(g,path,box,swatches,pattern) {
    const [x0,y0,x1,y1]=box;
    g.save();g.clip(path);
    for(let i=x0;i<x1;i++)for(let j=y0;j<y1;j++){
      const tile=swatches[pattern(i,j)];
      g.drawImage(tile,((i%6+6)%6)*10,((j%6+6)%6)*10,10,10,i*10-.35,j*10-.35,10.7,10.7);
    }
    g.restore();
  }
  const mod=(x,n)=>((x%n)+n)%n;
  function asterisk(i,j,r){
    const x=Math.abs(i),y=Math.abs(j);
    return Math.max(x,y)<=r && (x===y||x===0||y===0||
      (Math.min(x,y)===1&&Math.max(x,y)===r-1));
  }
  function fjord(i,j) {
    if(j<0||j>19)return 1;
    if([0,19].includes(j))return 2;
    if([1,18].includes(j))return (i%2)?4:1;
    if([2,17].includes(j))return 6;
    if([3,16].includes(j))return 3;
    const x=mod(i+6,12)-6,dy=Math.abs(j-9.5);
    if(j===4||j===15)return i%3===0?2:3;
    if(asterisk(x,j-10,4))return 2;
    if(Math.abs(x)===6&&dy<2)return 4;
    if(Math.abs(x)===5&&dy<1)return 4;
    return 3;
  }
  function diamond(i,j) {
    const u=Math.abs(mod(i+5,10)-5);
    if(j===0||j===8)return 2;
    if(j===1||j===7)return i%2===0?1:4;
    if(u+Math.abs(j-4)===3)return 2;
    if(u<2&&j===4)return 5;
    return 1;
  }
  function shade(g,path,x0,x1,stops){
    g.save();g.clip(path);
    const brush=g.createLinearGradient(x0,0,x1,0);
    for(const [at,col] of stops)brush.addColorStop(at,col);
    g.fillStyle=brush;g.fill(path);g.restore();
  }
  const folds=[[0,"#32151177"],[.05,"#3d130c22"],[.12,"#fff7bb0a"],[.23,"#3b0b1017"],[.37,"#fffad616"],[.61,"#fdf6d805"],[.78,"#4d18051a"],[.85,"#fff3cb08"],[.94,"#3313042b"],[1,"#220c0766"]];
  function rib(g,x,y,w,h,ink,trim){
    g.save(); g.beginPath();g.roundRect(x,y,w,h,[4,4,12,12]);g.clip();
    square(x,y,w,h,ink,g);
    for(let i=x+2;i<x+w;i+=9) {
      line(g,i,y,i,y+h,"#240f1644",3.5);
      line(g,i+2.6,y,i+2.6,y+h,"#fff2c830",1.4);
      for(let j=y+3;j<y+h;j+=6)line(g,i+3,j,i+6,j+2,"#20050538",1.08);
    }
    square(x,y+5,w,3,trim,g);
    square(x,y+h-9,w,5,"#380f0b25",g);
    g.restore();
  }
  function sleeve(g,side,sw,pal) {
    g.save();
    g.translate(500,0);g.scale(side,1);g.translate(206,120);g.rotate(-.43);
    const p=new Path2D("M-80 12 Q-47 -44 25 -19 Q92 6 100 77 L95 250 Q98 294 91 320 L76 501 Q73 537 65 541 L-72 540 L-96 147 Q-103 61 -80 12Z");
    g.fillStyle=pal[6];g.fill(p);
    fabric(g,p,[-11,-4,11,56],sw,(i,j)=>{
      if(j>=24&&j<44)return fjord(i,j-24);
      if(j>=12&&j<=20)return diamond(i,j-12);
      if(j>=46&&j<=54)return diamond(i,j-46);
      return mod(i+(j%8===0?2:0),5)===0&&j%4===0?2:1;
    });
    shade(g,p,-100,100,folds);
    rib(g,-70,520,144,57,pal[6],pal[2]);
    g.restore();
  }
  function motifParameters(row){
    return {
      radius:clamp(Math.round(7+1.28*Math.log10(row.high)),7,12),
      tails:clamp(Math.ceil(row.speed/9),1,5),
      stars:clamp(3+Math.floor(row.lunar/28),3,10)
    };
  }
  function garment(row,key){
    const pal=colors[key],sw=tiles(pal),random=rnd(Number(row.id));
    const {radius,tails,stars}=motifParameters(row);
    const drawing=canvas(1080,835),g=drawing.getContext("2d");
    g.translate(40,6);
    sleeve(g,-1,sw,pal);sleeve(g,1,sw,pal);
    const back=new Path2D("M355 89Q365 6 500 20Q630 9 645 89L615 177H382Z");
    g.fillStyle=pal[6];g.fill(back);
    const cut=new Path2D("M398 52 Q428 40 500 41 Q575 40 602 52 Q578 132 500 134 Q422 132 398 52Z");
    g.fillStyle="#311d21";g.fill(cut);
    const body=new Path2D("M380 47Q421 149 500 143Q578 151 620 47L747 97Q795 111 791 166Q789 250 764 331L759 440Q758 489 766 522L763 705Q769 747 743 763Q515 783 255 761Q235 749 239 697L237 546Q246 520 239 462L237 348Q203 238 209 157Q205 115 257 96Z");
    const sky=[];
    for(let tries=0;sky.length<stars&&tries<800;tries++){
      const x=Math.floor(26+random()*49),y=Math.floor(28+random()*27);
      if(Math.hypot(x-47,y-41)<radius+4 || (x>51&&y<41))continue;
      if(sky.every(([a,b])=>Math.hypot(a-x,b-y)>6))sky.push([x,y]);
    }
    const nuance=random()*Math.PI*2, cx=47,cy=42;
    const craters=[[-.31,-.29,.26],[.38,-.08,.17],[.07,.51,.19],[-.46,.27,.1]];
    function print(i,j){
      if(j>=5&&j<=13)return diamond(i-50,j-5);
      if(j>=15&&j<=23){
        const x=mod(i-50+6,12)-6,y=j-19;
        if(Math.abs(y)===4)return 2;
        if(Math.abs(y)===3)return 6;
        return asterisk(x,y,2)?2:Math.abs(x)===6&&Math.abs(y)<=1?4:3;
      }
      if(j>=56)return fjord(i-50,j-56);
      const x=i-cx,y=j-cy;
      const theta=Math.atan2(y,x);
      const contour=radius*(1+.065*Math.sin(5*theta+nuance)+.05*Math.cos(3*theta+nuance));
      const dist=Math.hypot(x,y);
      if(dist<contour+1.4){
        if(dist>contour)return 3;
        for(const [a,b,c] of craters){
          const d=Math.hypot(x/radius-a,y/radius-b);
          if(d<c)return y/radius-b<c*.4?6:5;
          if(d<c+.065&&y/radius>b)return 2;
        }
        if(dist>contour-2&&x+y<-4)return 2;
        if(x+y>radius*.65)return 5;
        return 4;
      }
      // A stitch row for each speed band, length seeded by the object.
      if(x>0&&y<1){
        const along=x*.8-y*.6,cross=x*.6+y*.8;
        for(let k=0;k<tails;k++){
          const delta=k-(tails-1)*.5;
          if(Math.abs(cross-delta*3)<.88&&along>radius+1&&along<26-Math.abs(delta)*4)
            return [2,4,5,2,4][k];
        }
      }
      for(let t=0;t<sky.length;t++){
        const [a,b]=sky[t],dx=Math.abs(i-a),dy=Math.abs(j-b);
        if((dx===0&&dy<=2)||(dy===0&&dx<=2)||(dx+dy===2&&t%3===0))return t%3?2:4;
      }
      return 1;
    }
    g.fillStyle=pal[6];g.fill(body);
    fabric(g,body,[20,3,81,79],sw,print);
    shade(g,body,218,782,folds);
    g.save();g.clip(body);
    for(const side of [1,-1]){
      g.save();g.translate(500,0);g.scale(side,1);
      const seam=new Path2D("M122 52Q217 183 264 355");
      g.lineWidth=13;g.strokeStyle="#43070b44";g.stroke(seam);
      g.strokeStyle="#ffe5bd66";g.lineWidth=3;g.setLineDash([7,4]);g.stroke(seam);
      g.restore();
    }
    g.restore();
    rib(g,253,740,494,66,pal[6],pal[2]);
    const wrap=new Path2D("M381 45 C423 182 577 182 619 45");
    g.save();g.lineCap="round";
    for(const [w,c] of [[71,"#35141944"],[60,pal[6]],[49,pal[1]]]){
      g.strokeStyle=c;g.lineWidth=w;g.stroke(wrap);
    }
    for(let i=0;i<=39;i++){
      const t=i/39,dx=1-t,px=381*dx**3+3*423*dx*dx*t+3*577*dx*t*t+619*t**3;
      const py=45+411*t*dx;
      const angle=Math.atan2(411*(1-2*t),126*dx*dx+924*t*dx+126*t*t);
      g.save();g.translate(px,py);g.rotate(angle);
      line(g,0,-26,0,26,"#33131952",3.6);line(g,3,-24,3,24,"#fff2c13f",1.9);g.restore();
    }
    g.restore();
    return drawing;
  }
  const memory=new Map();
  function knit(row,key){
    const slot=[row.day,row.id,key].join("-");
    if(!memory.has(slot)){
      if(memory.size>=6)memory.delete(memory.keys().next().value);
      memory.set(slot,garment(row,key));
    }
    return memory.get(slot);
  }
  function spark(g,x,y,size,ink) {
    g.save();g.translate(x,y);g.fillStyle=ink;
    g.beginPath();g.moveTo(0,-size);
    for(let a=0;a<4;a++){
      g.quadraticCurveTo(.1*size,-.1*size,size,0);
      g.rotate(Math.PI/2);
    }
    g.closePath();g.fill();g.restore();
  }
  function fit(g,text,x,y,size,width,style,face,ink,align="center"){
    g.save();g.fillStyle=ink;g.textAlign=align;g.textBaseline="middle";
    g.font=style+" "+size+"px "+face;
    const w=g.measureText(text).width;
    if(w>width)g.font=style+" "+Math.max(12,Math.floor(size*width/w))+"px "+face;
    g.fillText(text,x,y,width);
    g.restore();
  }
  const face='"Fraunces", Georgia, "Songti SC", "SimSun", serif';
  const sans='"DM Sans", "Microsoft YaHei", sans-serif';
  function stamp(g,x,y,date,accent){
    g.save();g.translate(x,y);g.rotate(.21);g.strokeStyle=accent;g.lineWidth=2;
    for(let r of [79,69]){g.beginPath();g.arc(0,0,r,0,7);g.stroke()}
    g.setLineDash([3,5]);g.lineWidth=4;g.beginPath();g.arc(0,0,88,0,7);g.stroke();g.setLineDash([]);
    fit(g,"DEC",0,-32,23,124,"700",sans,accent);
    fit(g,date.slice(-2),0,1,45,120,"700",face,accent);
    fit(g,"2026",0,38,21,110,"600",sans,accent);
    g.restore();
  }
  function draw(target,opts){
    const {row,trait,name,note,zh}=opts;
    const g=target.getContext("2d"),pal=colors[trait],light="#fff2d0",ink=pal[0];
    const random=rnd(Number(row.id));
    g.save();g.setTransform(target.width/1200,0,0,target.height/1500,0,0);
    square(0,0,1200,1500,"#fff5dc",g);
    square(23,23,1154,1192,ink,g);
    g.strokeStyle="#fff5d593";g.lineWidth=2;g.setLineDash([7,9]);g.strokeRect(45,45,1110,1148);g.setLineDash([]);
    for(let j=0;j<120;j++){
      const x=65+random()*1070,y=70+random()*1100;
      if((y<225&&x>205&&x<995)||(y>1010&&x>110&&x<1090))continue;
      g.beginPath();g.arc(x,y,random()*2.3+1.3,0,7);g.fillStyle="#fff4d481";g.fill();
    }
    for(const [x,y,r] of [[133,156,30],[193,307,17],[97,464,21],[1070,370,30],[953,292,13],[1104,508,12],[125,962,32],[1062,970,27],[966,881,14],[227,888,14]]){
      spark(g,x,y,r,pal[4]);
    }
    stamp(g,1038,158,row.day,"#ffe8b9d9");
    const recipient=zh?"送给"+(name||"你"):"For "+(name||"you");
    fit(g,recipient,600,155,100,690,zh?"700":"italic 560",face,light);
    const jumper=knit(row,trait);
    g.save();g.translate(600,627);g.rotate(-.057);
    g.shadowColor="#09171abd";g.shadowOffsetX=4;g.shadowOffsetY=18;g.shadowBlur=30;
    g.drawImage(jumper,-533,-412,1066,824);
    g.restore();
    fit(g,note,600,1113,51,1020,zh?"600":"italic 500",face,light);
    const title=row.name.replace(/^\((.*)\)$/,"$1");
    fit(g,zh?"地球飞掠  /  "+row.day:"EARTH FLYBY   /   "+row.day,68,1291,28,445,"700",sans,ink,"left");
    fit(g,title,65,1374,65,560,"680",face,ink,"left");
    line(g,655,1262,655,1436,ink+"56",2);
    const measures=[
      [zh?"相对速度":"Relative speed",row.speed.toFixed(1)+" km/s"],
      [zh?"地月距离倍数":"Miss distance",row.lunar.toFixed(1)+" LD"],
      [zh?"估计直径":"Est. diameter",Math.round(row.low)+"–"+Math.round(row.high)+" m"]
    ];
    measures.forEach(([title,value],i)=>{
      fit(g,title,700,1293+i*54,27,213,"520",sans,ink,"left");
      fit(g,value,1130,1293+i*54,31,210,"720",sans,ink,"right");
    });
    g.strokeStyle=ink+"83";g.lineWidth=2;g.strokeRect(23,1215,1154,261);
    g.restore();
    return target;
  }
  window.CloseKnitLoom={draw,canvas,colors,motifParameters};
})();
