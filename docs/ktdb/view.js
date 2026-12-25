// Public presentation layer. Read only the rounded metrics in the visible report tables.
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const groups = id => [...$(id).querySelectorAll("button")];
  const mapVersion = new URL($("atlas").src).search;
  const roadButtons = document.querySelectorAll(".roads-toggle");
  let roadsOnly = false;
  let lang = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "ko";
  const t = (ko, en) => lang === "en" ? en : ko;
  const fmt = (n, digits=0) => n.toLocaleString("en-US",{minimumFractionDigits:digits,maximumFractionDigits:digits});
  const delta = (n, start) => t("초기 대비 ","vs. prior ") + (n>start?"+":"") + fmt(100*(n/start-1),2)+"%";
  const roundName = k => k ? t(k+"차", "Update "+k) : t("초기 OD","Prior OD");
  const rows = body => [...body.rows].map((row,k)=>{
    const cells = [...row.cells].slice(1).map(cell=>Number(cell.textContent.replace(/[,%]/g,"")));
    const [trips,train,held,steps,gap]=cells;
    return {row,k,trips,train,held,steps,gap,image:row.querySelector("button")?.dataset.map};
  });
  let limit="1000", k=3, view="3d", measure="rmse";
  let body, historyRows, best;
  function pressed(id, value) {
    for(const b of groups(id)) b.setAttribute("aria-pressed",String((b.value||b.id)===value));
  }
  function setLimit(n) {
    limit=n;
    body=$("fw"+n);
    for(const group of $("history").tBodies) group.hidden=group!==body;
    historyRows=rows(body);
    best=historyRows.reduce((a,b)=>b.held<a.held?b:a);
    k=best.image===undefined ? historyRows.length-1 : best.k;
    pressed("limits",n);
    draw();
  }
  function chart() {
    const graph=$("graph"), comparing=measure==="rmse";
    $("key").classList.toggle("target",!comparing);
    graph.replaceChildren();
    const legend=comparing?[t("추정","Training"),t("검증","Holdout")]:[t("상대 격차","Relative gap"),t("목표 0.1%","Target 0.1%")];
    $("key").replaceChildren(...legend.map(name=>{
      const s=document.createElement("span");s.append(document.createElement("i"),name);return s;
    }));
    graph.setAttribute("aria-label",legend.join(" / ")+t(" · 아래 표에 상세 수치"," · values in the table below"));
    function svg(type,attrs,content) {
      const item=document.createElementNS("http://www.w3.org/2000/svg",type);
      for(const [key,val] of Object.entries(attrs))item.setAttribute(key,String(val));
      if(content!==undefined)item.textContent=content;
      graph.append(item);return item;
    }
    const compact=graph.clientWidth<395;
    const series=comparing?["train","held"]:["gap"];
    const domain=comparing?[17000,21500]:limit==="1000"?[0.098,0.1005]:[0,limit==="100"?1:5];
    const x=i=>93+128*i, y=v=>172-143*(v-domain[0])/(domain[1]-domain[0]);
    svg("rect",{x:x(k)-40,y:7,width:80,height:182,rx:9,fill:"#edf3ff"});
    const ticks=comparing?[17500,18500,19500,20500,21500]:limit==="1000"?[.098,.0985,.099,.0995,.1]:limit==="100"?[0,.25,.5,.75,1]:[0,1,2,3,4,5];
    function text(px,py,val,opts={}) {
      return svg("text",{x:px,y:py,"text-anchor":"middle",...opts},val);
    }
    for(const value of ticks) {
      svg("line",{x1:65,x2:515,y1:y(value),y2:y(value),stroke:"#dce4f0"});
      text(57,y(value)+4,comparing?fmt(value):fmt(value,limit==="1000"?4:limit==="100"?2:0)+"%",{"text-anchor":"end"});
    }
    if(!comparing)svg("line",{x1:65,x2:515,y1:y(.1),y2:y(.1),stroke:"#b3531b","stroke-width":2,"stroke-dasharray":"6 4"});
    historyRows.forEach(({k:i})=>text(x(i),211,roundName(i),i===k?{"font-weight":700}:{}));
    series.forEach((key,j)=>{
      const color=j?"#ad501a":"#2055da";
      svg("polyline",{points:historyRows.map(r=>x(r.k)+","+y(r[key])).join(" "),stroke:color,"stroke-width":2.5,fill:"none"});
      for(const r of historyRows){
        const px=x(r.k), py=y(r[key]), active=r.k===k;
        if(active)svg("circle",{cx:px,cy:py,r:10,fill:color,opacity:.15});
        if(j)svg("rect",{x:px-4.5,y:py-4.5,width:9,height:9,fill:color,transform:"rotate(45 "+px+" "+py+")"});
        else svg("circle",{cx:px,cy:py,r:4.7,fill:color});
        const upper=comparing?j===1:py>66;
        const dy=upper?-14:comparing&&r.k===0?28:22;
        const dx=comparing&&r.k===1&&upper?10:!comparing&&r.k===0?6:0;
        const value=comparing?fmt(r[key],compact?0:2):fmt(r[key],limit==="1000"?5:3)+"%";
        const label=text(px+dx,py+dy,value,{class:"num",stroke:active?"#edf3ff":"white","stroke-width":3,"paint-order":"stroke"});
        label.style.fill=color;
      }
    });
  }
  function loadMap(img,target) {
    const panel=img.parentElement;
    function status() {
      if (!img.complete) {
        panel.dataset.message=t("지도 불러오는 중","Loading map");
      } else if (!img.naturalWidth) {
        panel.dataset.message=t("지도를 불러오지 못했습니다","Map unavailable");
      } else {
        delete panel.dataset.message;
      }
      panel.setAttribute("aria-busy",String(!img.complete));
    }
    img.onload=img.onerror=status;
    if(img.getAttribute("src")!==target)img.src=target;
    status();
  }
  function showMap() {
    const img=$("atlas"), flat=view==="2d";
    const target="maps/"+(roadsOnly?"roads-":"")+"s"+historyRows[k].image+"-"+view+".webp"+mapVersion;
    loadMap(img,target);
    img.alt=(flat?"2D":"3D")+" · FW "+limit+" · "+roundName(k)+
      t(" · 도로 구간별 양방향 배정 인통행"," · Two-way person trips by road segment")+
      (roadsOnly?t(" · 도로만 보기"," · Roads only"):t("과 구역별 평균"," and mean per site by area"));
    for (const button of roadButtons)button.setAttribute("aria-pressed",String(roadsOnly));
    $("area-key").hidden=$("area-caption").hidden=roadsOnly;
    if($("zoom").open)syncZoom();
    $("angles").hidden=flat;
    pressed("dimension",flat?"2d":"3d");
    pressed("angles",view==="3d"?"center":view);
    for (const [id,ko,en] of [["left","왼쪽 시점","Left view"],["center","기본 시점","Default view"],["right","오른쪽 시점","Right view"],["close","닫기","Close"]]){
      $(id).title=t(ko,en);
      $(id).setAttribute("aria-label",t(ko,en));
    }
  }
  function draw(){
    const r=historyRows[k], prior=historyRows[0], available=historyRows.filter(v=>v.image!==undefined);
    const only=available.length===1;
    const seconds=Math.round(Number(body.dataset.seconds));
    $("runtime").textContent="Colab "+body.dataset.device+" · CPU × 12 · "+Math.floor(seconds/60)+t("분 "," min ")+seconds%60+t("초"," s");
    $("round").replaceChildren(...available.map(s=>new Option(roundName(s.k)+(only?t(" · 최종"," · final"):s===best?t(" · 검증 최저"," · best validation"):""),String(s.k))));
    $("round").value=String(k);
    $("round").disabled=only;
    $("trips").textContent=fmt(r.trips);
    $("dTrips").textContent=delta(r.trips,prior.trips);
    $("train").textContent=fmt(r.train,2);
    $("held").textContent=fmt(r.held,2);
    $("dHeld").textContent=delta(r.held,prior.held);
    $("gap").textContent=fmt(r.gap,6)+"%";
    $("steps").textContent="FW "+r.steps+t("회 · 목표 ≤ 0.1%"," steps · target ≤ 0.1%");
    $("gap").classList.toggle("miss",r.gap>.1);
    const met=historyRows.filter(v=>v.gap<=.1).length;
    $("convergence").textContent=t("수렴 기준 충족 "+met+" / 4회",met+" of 4 assignments converged");
    $("convergence").classList.toggle("miss",met<4);
    $("selection").textContent=t("검증 최저 "+roundName(best.k)+" · ","Best holdout at "+roundName(best.k)+" · ")+
      (only?t("지도와 상단 지표는 저장된 최종 회차 기준","Map and headline metrics show the final saved round"):
      t("회차 선택 시 지도와 상단 지표에 반영","Choose a round to update the map and headline metrics"));
    const headers=[...$("history").tHead.rows[0].cells].map(h=>h.querySelector('[lang="'+lang+'"]').textContent);
    historyRows.forEach(s=>{
      s.row.setAttribute("aria-current",String(s.k===k));
      [...s.row.cells].forEach((cell,i)=>cell.dataset.label=headers[i]);
    });
    showMap();chart();
  }
  function language(){
    document.documentElement.lang=lang;
    document.title=t("KTDB 247존 전국망","KTDB 247-zone network")+" · ODME";
    ["en","ko"].forEach(id=>$(id).setAttribute("aria-pressed",String(lang===id)));
    $("guide").href=$("repo").href="https://github.com/ycanns/ODME"+t("#readme","/blob/main/README.en.md");
  }
  ["en","ko"].forEach(id=>$(id).onclick=()=>{
    lang=id;language();draw();
    if(location.protocol.startsWith("http")) window.history.replaceState(null,"","?lang="+lang);
  });
  for(const b of groups("limits"))b.onclick=()=>setLimit(b.value);
  for(const b of roadButtons)b.onclick=()=>{roadsOnly=!roadsOnly;showMap();};
  for(const b of groups("dimension"))b.onclick=()=>{view=b.value;showMap();};
  for(const b of groups("angles"))b.onclick=()=>{view=b.id==="center"?"3d":b.id;showMap();};
  for(const b of groups("modes-national"))b.onclick=()=>{measure=b.value;pressed("modes-national",measure);chart();};
  $("round").onchange=()=>{k=Number($("round").value);draw();};
  $("history").onclick=e=>{
    const row=e.target.closest("tbody tr");
    if(!row?.querySelector("button"))return;
    k=row.sectionRowIndex; draw();
  };
  function syncZoom() {
    loadMap($("large"),$("atlas").getAttribute("src"));
    $("large").alt=$("atlas").alt;
    $("zoom").setAttribute("aria-label",$("atlas").alt);
    $("zoom-rounds").setAttribute("aria-label",t("OD 갱신 회차","OD update round"));
    for(const b of groups("zoom-rounds"))b.hidden=historyRows[Number(b.value)].image===undefined;
    pressed("zoom-rounds",String(k));
  }
  for(const b of groups("zoom-rounds"))b.onclick=()=>{k=Number(b.value);draw();};
  $("atlas").onclick=$("expand").onclick=()=>{syncZoom();$("zoom").showModal();};
  $("close").onclick=()=>$("zoom").close();
  $("zoom").onclick=e=>{if(e.target===$("zoom"))$("zoom").close();};
  language();setLimit(limit);
  window.addEventListener("resize",chart);
})();
