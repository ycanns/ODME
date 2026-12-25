(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const repo = "https://github.com/ycanns/ODME";
  const strings = {
    title: ["기종점 통행량 추정 시뮬레이터", "Origin–destination demand simulator"],
    networkInfo: ["5개 존 · 20개 OD 쌍 · 26개 노드 · 방향별 링크 74개", "5 zones · 20 OD pairs · 26 nodes · 74 directed links"],
    open: ["로컬 자료 열기", "Open local data"],
    privacy: ["브라우저 내 계산 · 서버 전송 없음", "In-browser computation · No upload"],
    demo: ["가상망으로 전환", "Use demo"],
    back: ["내장 연구망 열기", "Use embedded network"],
    local: ["로컬 연구망", "Local network"],
    example: ["가상 예제망", "Simulated network"],
    priorCase: ["초기 OD 조건", "Prior OD scenario"],
    missing: ["도로 링크 결측률", "Missing road links"],
    hidden: ["관측 제외", "Withheld"],
    reset: ["조건 초기화", "Reset settings"],
    total: ["추정 총통행량", "Estimated trips"],
    rmse: ["추정 OD 오차 (RMSE)", "Estimated OD RMSE"],
    change: ["OD 오차 감소율", "RMSE reduction"],
    vsPrior: ["초기 OD 오차 대비", "Relative to prior RMSE"],
    iteration: ["추정 반복 횟수", "Iterations"],
    done: ["종료 기준 충족", "Stopping criterion met"],
    stop: ["반복 상한 도달", "Iteration limit reached"],
    matrix: ["기종점 통행량", "OD matrix"],
    units: ["단위 · 통행", "Trips"],
    prior: ["초기값", "Prior"],
    estimate: ["추정값", "Estimate"],
    delta: ["변화량", "Change"],
    truth: ["참값", "Reference"],
    axes: ["행 · 출발지  /  열 · 도착지", "Rows · Origins  /  Columns · Destinations"],
    map: ["도로 네트워크", "Road network"],
    flow: ["배정 교통량", "Assigned flow"],
    observed: ["관측 교통량", "Observed flow"],
    vc: ["배정량 / 용량", "Flow / capacity"],
    zone: ["존 중심점", "Zone"],
    road: ["도로 노드", "Road node"],
    absent: ["관측 결측", "Missing count"],
    selectPair: ["구간 선택 시 아래 표 연동", "Select a road for details"],
    thickness: ["선 두께", "Width"],
    linkDetail: ["구간별 교통량", "Link details"],
    segment: ["양방향 구간", "Road segment"],
    export: ["결과 CSV", "Results CSV"],
    missingNote: ["결측 관측량은 ‘–’ 표시 · 보정 후 값은 추정에 사용한 입력값", "Dash for withheld counts · Adjusted input used in estimation"],
    link: ["링크", "Link"],
    direction: ["방향", "Direction"],
    time: ["자유통행시간", "Free-flow time"],
    capacity: ["용량", "Capacity"],
    obs: ["관측량", "Observed"],
    assigned: ["배정량", "Assigned"],
    adjusted: ["보정 후", "Adjusted"],
    notes: ["입력 자료와 계산 방법", "Data and method"],
    guide: ["사용 안내 ↗", "User guide ↗"],
    invalid: ["입력 오류 · 변환 도구로 생성한 odme-local.json 형식 확인", "Invalid input · Expected odme-local.json from the conversion tool"],
    localNote: ["로컬 자료 · EMME 모형 좌표와 MATLAB 링크 속성 적용 · 실제 지리 좌표 미확인", "Local data · EMME model coordinates and MATLAB attributes · No geographic reference"],
    demoNote: ["가상 예제 · 브라우저에서 직교 격자망과 통행 수요 생성 · 초기 OD 조건별 무작위 변동 폭 적용", "Demo · Generated square grid and demand · Random variation bounded by the prior setting"],
    method: ["Cho 모형 · 조건 변경 시 자동 계산 · Frank–Wolfe 초기 배정 100회 후 OD와 교통량 동시 갱신", "Cho model · Automatic recalculation · 100 Frank–Wolfe assignment steps followed by joint OD and flow updates"],
    missingInfo: ["결측률 · 존 연결 링크를 제외한 도로 링크 64개 기준의 명목 비율 · 결측 링크도 통행 가능", "Missing share · Nominal percentage of 64 directed road links · Withheld counts, roads still open"],
    interpretation: ["변화량 · 추정값 − 초기값 / RMSE · 20개 OD 쌍의 추정 오차를 제곱한 뒤 평균한 값의 제곱근 / 음의 감소율 · 오차 증가", "Change · Estimate minus prior / RMSE · Root mean square error across 20 OD pairs against the reference / Negative reduction · Higher error"],
    end: ["종료 기준 · OD별 비용 차이 합의 절댓값 1 미만 또는 999회 도달 · 양·음 차이의 상쇄 가능성", "Stop · Absolute sum of signed OD cost gaps below 1 or 999 iterations · Possible cancellation across pairs"],
    line: ["추세선 · 반복별 종료 지표의 로그 변환값 / 도로망 · 양방향을 구분한 링크별 합산 교통량", "Sparkline · Log-scaled stopping metric by iteration / Network · Total link flows by direction"],
    how: ["연구망 불러오기 · 로컬 변환 도구로 만든 odme-local.json 선택 · 공개 페이지 새로고침 시 가상망 복귀", "Research network · Open odme-local.json from the local converter · Public page reset to demo on reload"],
    offline: ["오프라인 전용 파일 · 연구 자료 내장 · 외부 공유 제외", "Private offline file · Embedded research data · Local use only"],
    gap: ["최종 종료 지표", "Final stopping metric"]
  };
  let lang = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "ko";
  const t = key => strings[key][lang === "en" ? 1 : 0];
  const fmt = (n, digits = 0) => n.toLocaleString("en-US", {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  });
  const signed = (x, d = 0) => (x > 0 ? "+" : "") + fmt(x, d);
  const matrixButtons = [...document.querySelectorAll("[data-mode]")];
  const embedded = $("local-data");
  let dataset, local, fit, prior, seen, missing, pair, mode, road, segments, problem = false;
  const tuple = (x, n) => Array.isArray(x) && x.length === n;
  const finite = x => Number.isFinite(x) && Math.abs(x) <= 1e9;
  const nonnegative = x => finite(x) && x >= 0;
  const volume = v => tuple(v, 74) && v.every(nonnegative);
  const od = o => tuple(o, 5) && o.every((row,i) =>
    tuple(row, 5) && row.every(nonnegative) && row[i] === 0);
  const node = n => Number.isInteger(n) && n >= 1 && n <= 26;

  function validate(data) {
    const {nodes, links, truth, priors, observed, masks, observations} = data;
    const check = ok => { if (!ok) throw new Error("Invalid network"); };
    check(tuple(links, 74) && od(truth) && volume(observed));
    const points = new Set(), arcs = new Set();
    for (let i=1; i<=26; i++) {
      check(tuple(nodes[i], 2) && nodes[i].every(finite));
      points.add(nodes[i].join(","));
    }
    check(points.size === 26);
    links.forEach((row,i) => {
      check(tuple(row,5));
      const [id,u,v,time,cap] = row;
      check(id === i+1 && node(u) && node(v) && u!==v &&
        finite(time) && time>0 && finite(cap) && cap>0);
      arcs.add(u+"-"+v);
    });
    check(arcs.size===74 && links.every(([,u,v]) => arcs.has(v+"-"+u)));
    check(links.filter(([,u,v]) => Math.min(u,v)>5).length===64);
    for (let z=1; z<=5; z++) check(links.filter(([,u,v]) => u===z && v>5).length===1);
    for (const level of [5,10,20,30]) check(od(priors[level]));
    for (const level of [10,20,30,40,50]) {
      const ids = masks[level];
      check(tuple(ids,Math.round(64*level/100)) && new Set(ids).size===ids.length);
      check(ids.every(k => Number.isInteger(k) && k>=1 && k<=74 &&
        Math.min(links[k-1][1],links[k-1][2])>5));
      if (observations) check(volume(observations[level]));
    }
  }

  function translate() {
    document.documentElement.lang = lang;
    document.title = "ODME · " + t("title");
    document.querySelectorAll("[data-t]").forEach(el => el.textContent = t(el.dataset.t));
    ["en","ko"].forEach(k => $(k).setAttribute("aria-pressed", String(lang===k)));
    for (const [id,key] of [["modes","matrix"],["heat","axes"],["network","map"],["layer","map"],["segment","segment"]])
      $(id).setAttribute("aria-label",t(key));
    $("guide").href = $("repo").href = repo + (lang==="en" ? "/blob/main/README.en.md" : "#readme");
    if (embedded) document.querySelector(".files .hint").textContent=t("offline");
    $("error").textContent=t("invalid");
    $("error").hidden=!problem;
  }

  function calculate(data, p, m) {
    const start = data.priors[p], obs = data.observations?.[m] || data.observed;
    const mask = data.masks[m] || [];
    const result = ODME.solve({links:data.links, prior:start, observed:obs, missing:mask});
    return {result, start, obs, mask};
  }

  // Commit the view only after a successful solve.
  function simulate(data, isLocal, reset) {
    const p = reset ? 10 : parseInt($("prior").value,10);
    const m = reset ? 10 : parseInt($("missing").value,10);
    const {result,start,obs,mask} = calculate(data,p,m);
    dataset = data;
    local = isLocal;
    fit = result;
    prior = start;
    seen = obs;
    missing = new Set(mask);
    if (reset) {
      $("prior").value = p+"%";
      $("missing").value = m+"%";
      $("layer").value = "flow";
      mode = "od";
      const peak = fit.od.flat().indexOf(Math.max(...fit.od.flat()));
      pair = [Math.floor(peak/5), peak%5];
      segments = data.links.filter(([,u,v]) => u<v).sort((a,b)=>a[1]-b[1]||a[2]-b[2]);
      $("segment").replaceChildren(...segments.map(([k,u,v]) => new Option(u+" ↔ "+v,k)));
      const busiest = data.links.filter(([,u,v]) => Math.min(u,v)>5)
        .sort((a,b) => fit.flow[b[0]-1]-fit.flow[a[0]-1])[0];
      road = segments.find(([,u,v]) => u===Math.min(busiest[1],busiest[2]) &&
        v===Math.max(busiest[1],busiest[2]))[0];
    }
    problem=false;
    render();
  }

  function render() {
    translate();
    $("source").textContent=t(local?"local":"example");
    $("source").classList.toggle("local",local);
    $("demo").hidden=!local && !embedded;
    $("demo").textContent=t(local?"demo":"back");
    $("count").textContent=t("hidden")+" "+missing.size+" / 64";
    const truth = dataset.truth.flat();
    const total = xs => xs.reduce((a,b)=>a+b,0);
    const error = o => Math.sqrt(total(o.flat().map((x,i)=>(x-truth[i])**2))/20);
    const before = error(prior), now = error(fit.od);
    $("total").textContent=fmt(total(fit.od.flat()));
    $("baseline").textContent=t("truth")+" "+fmt(total(truth));
    $("rmse").textContent=fmt(now,2);
    $("prev").textContent=t("prior")+" "+fmt(before,2);
    $("improvement").textContent = before ? fmt(100*(1-now/before),1)+"%" : "–";
    $("iterations").textContent=fmt(fit.history.length);
    $("status").textContent=t(fit.converged?"done":"stop");
    $("status").classList.toggle("stop",!fit.converged);
    const gap = fit.history.map(([g]) => Math.log1p(g));
    const peak = Math.max(1e-12,...gap);
    const path = gap.map((value,i)=>(i?"L":"M")+(i*102/Math.max(1,gap.length-1)+1)+","+(38-36*value/peak)).join("");
    $("spark").innerHTML = gap.length===1 ? "" :
      '<path d="'+path+' L103,40 L1,40Z" fill="#ecf2ff"/><path d="'+path+'" fill="none" stroke="#245ee6" stroke-width="1.8"/>';
    $("notes").replaceChildren(...[local?"localNote":"demoNote","method","missingInfo","interpretation","end","line","gap",embedded?"offline":"how"].map(key=>{
      const item=document.createElement("li");
      item.textContent=t(key)+(key==="gap"?" · "+fmt(fit.history.at(-1)[0],4):"");
      return item;
    }));
    drawMatrix();
    drawRoad();
  }

  function drawMatrix() {
    const delta = fit.od.map((row,i) => row.map((v,j) => v-prior[i][j]));
    const values = {prior,od:fit.od,delta,truth:dataset.truth};
    const change = mode==="delta";
    const peak = Math.max(1,...(change ? delta.flat().map(Math.abs) :
      [...prior.flat(),...fit.od.flat(),...dataset.truth.flat()]));
    const color = (x) => {
      const f = Math.abs(x)/peak;
      return "hsl("+(x<0?"217 15% ":"219 79% ")+(97-f*58)+"%)";
    };
    matrixButtons.forEach(b => b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));
    const heat=$("heat");
    heat.replaceChildren();
    const head=heat.createTHead().insertRow();
    for (let i=0;i<=5;i++) {
      const th=document.createElement("th");
      th.textContent=i||"↘";
      head.append(th);
    }
    const body=heat.createTBody();
    values[mode].forEach((row,i)=>{
      const tr=body.insertRow(), th=document.createElement("th");
      th.scope="row"; th.textContent=i+1; tr.append(th);
      row.forEach((v,j)=>{
        const td=tr.insertCell();
        if (i===j) { td.textContent="–"; return; }
        const b=document.createElement("button");
        b.textContent=change?signed(v):fmt(v);
        b.setAttribute("aria-pressed",String(pair[0]===i && pair[1]===j));
        b.setAttribute("aria-label",(i+1)+" → "+(j+1)+" · "+b.textContent);
        b.style.background=color(v);
        b.style.color=Math.abs(v)/peak>.63?"white":"#091b39";
        b.onclick=()=>{
          pair=[i,j];
          heat.querySelectorAll("button").forEach(el=>el.setAttribute("aria-pressed",String(b===el)));
          drawPair();
        };
        td.append(b);
      });
    });
    const start=change?-peak:0;
    const gradient=(change?color(start)+",":"")+color(0)+","+color(peak);
    $("ramp").innerHTML=fmt(start)+'<i style="background:linear-gradient(90deg,'+gradient+')"></i>'+fmt(peak);
    drawPair();
  }

  function drawPair() {
    const [i,j]=pair;
    const values=[["prior",fmt(prior[i][j],1)],["estimate",fmt(fit.od[i][j],1)],
      ["delta",signed(fit.od[i][j]-prior[i][j],1)],["truth",fmt(dataset.truth[i][j],1)]];
    $("pair").innerHTML="<strong>"+(i+1)+" → "+(j+1)+"</strong>"+
      values.map(([key,v])=>"<span><em>"+t(key)+"</em><b>"+v+"</b></span>").join("");
  }

  function drawRoad() {
    const layer=$("layer").value;
    $("segment").value=String(road);
    $("scaleNote").textContent=t("thickness")+" · "+t(layer==="obs"?"observed":layer);
    const svg=$("network");
    const w=svg.parentNode.clientWidth;
    if(!w)return;
    const {links,nodes}=dataset;
    const x=Object.values(nodes).map(p=>p[0]), y=Object.values(nodes).map(p=>p[1]);
    const x0=Math.min(...x),y1=Math.max(...y);
    const dx=Math.max(...x)-x0, dy=y1-Math.min(...y);
    const h=Math.min(410, Math.round(w));
    const scale=Math.min((w-48)/dx,(h-48)/dy);
    const point = k=>[(w-dx*scale)/2+(nodes[k][0]-x0)*scale,(h-dy*scale)/2+(y1-nodes[k][1])*scale];
    svg.setAttribute("height",h);
    svg.replaceChildren();
    function add(tag,attrs,text) {
      const el=document.createElementNS("http://www.w3.org/2000/svg",tag);
      Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));
      if(text!=null)el.textContent=text;
      svg.append(el);
      return el;
    }
    const value=links.map(([k,,, ,cap],i)=>layer==="obs"?
      (missing.has(k)?0:seen[i]):layer==="flow"?fit.flow[i]:fit.flow[i]/cap);
    const max=Math.max(1e-8,...value);
    const radius=w<360?8.4:w<460?10:11;
    const size=n=>n<=5?radius+2:radius;
    const selected=links[road-1].slice(1,3);
    const hit=[];
    for(const [id,u,v] of segments){
      const [x1,yA]=point(u), [x2,yB]=point(v);
      const active=id===road;
      const length=Math.hypot(x2-x1,yB-yA);
      if (!length) continue;
      const small=length<size(u)+size(v)+17;
      if(active)add("line",{x1,y1:yA,x2,y2:yB,stroke:"#4387fe","stroke-width":small?10:17,opacity:.6});
      const reverse=links.find(([,a,b])=>a===v&&b===u);
      for (const [k,a,b] of [links[id-1],reverse]) {
        const [ax,ay]=point(a),[bx,by]=point(b);
        const ux=(bx-ax)/length,uy=(by-ay)/length;
        const offset=small?1.65:3.3, amount=Math.sqrt(value[k-1]/max);
        const weight=small?1+1.8*amount:1.15+(w<390?2.7:3.8)*amount;
        const stroke=active?"#ffffff":missing.has(k)?"#ccd4e5":"#74b3ff";
        const startX=ax-uy*offset,startY=ay+ux*offset;
        add("line",{x1:startX,y1:startY,x2:bx-uy*offset,y2:by+ux*offset,
          stroke,"stroke-width":weight,"stroke-dasharray":missing.has(k)?"4 4":"none",
          opacity:active||missing.has(k)?1:.58+.42*amount});
        if(!small) {
          const tip=length*.57+2;
          const pts=[[tip,0],[tip-6,3.1],[tip-6,-3.1]].map(([l,d])=>
            (startX+ux*l-uy*d)+","+(startY+uy*l+ux*d)).join(" ");
          add("polygon",{points:pts,fill:active?"#fff":"#c5e1ff"});
        }
      }
      hit.push([id,x1,yA,x2,yB]);
    }
    for(const [id,x1,yA,x2,yB] of hit) {
      const line=add("line",{class:"hit",x1,y1:yA,x2,y2:yB,stroke:"transparent","stroke-width":23});
      line.onclick=()=>{road=id;drawRoad();};
    }
    for (let k=1;k<=26;k++) {
      const [cx,cy]=point(k),r=size(k);
      const zone=k<=5;
      const common={"pointer-events":"none",stroke:selected.includes(k)?"#589aff":zone?"#bddeff":"#e4efff",
        "stroke-width":selected.includes(k)?3:1.3,fill:zone?"#245ada":"#edf4ff"};
      if(zone)add("rect",{x:cx-r,y:cy-r,width:2*r,height:2*r,rx:5,...common});
      else add("circle",{cx,cy,r,...common});
      add("text",{x:cx,y:cy+.6,fill:zone?"white":"#0c2448","font-size":Math.max(10.4,r+1.5)},k);
    }
    const cols=["link","direction","time","capacity","obs","assigned","adjusted"];
    const table=$("linkTable");
    table.replaceChildren();
    const head=table.createTHead().insertRow();
    cols.forEach(key=>{
      const th=document.createElement("th"); th.textContent=t(key); head.append(th);
    });
    const body=table.createTBody();
    for(const [k,u,v,time,cap] of links.filter(([,a,b])=>selected.includes(a)&&selected.includes(b))) {
      const row=body.insertRow();
      [k,u+" → "+v,time,fmt(cap),missing.has(k)?"–":fmt(seen[k-1],1),fmt(fit.flow[k-1],1),
        fmt(fit.imputed[k-1],1)].forEach((v,j)=>{
        const cell=row.insertCell();
        cell.textContent=v; cell.dataset.label=t(cols[j]);
      });
    }
  }

  function download() {
    const rows=[["kind","id","from","to","prior","estimated","reference","observed","adjusted","capacity","free_time","prior_case","missing_case","iterations","converged"]];
    const meta=[parseInt($("prior").value,10),parseInt($("missing").value,10),fit.history.length,Number(fit.converged)];
    fit.od.forEach((row,i)=>row.forEach((v,j)=>{
      if(i!==j)rows.push(["OD","",i+1,j+1,prior[i][j],v,dataset.truth[i][j],"","","","",...meta]);
    }));
    dataset.links.forEach(([k,u,v,time,cap],i)=>{
      rows.push(["link",k,u,v,"",fit.flow[i],"",missing.has(k)?"":seen[i],fit.imputed[i],cap,time,...meta]);
    });
    const url=URL.createObjectURL(new Blob([rows.map(r=>r.join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");
    a.href=url; a.download="odme-"+(local?"local":"demo")+"-"+meta[0]+"-"+meta[1]+".csv";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }

  function load(data,isLocal) {
    validate(data);
    simulate(data,isLocal,true);
  }
  function alertInvalid() {
    problem=true;
    translate();
  }
  for (const k of ["ko","en"]) $(k).onclick=()=>{
    lang=k;
    if (location.protocol==="https:"||location.protocol==="http:")
      history.replaceState(null,"","?lang="+lang);
    render();
  };
  matrixButtons.forEach(b=>b.onclick=()=>{mode=b.dataset.mode;drawMatrix();});
  $("open").onclick=()=>$("file").click();
  $("file").onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    e.target.value="";
    try {
      if(file.size>1024*1024)throw new Error("Oversize file");
      load(JSON.parse(await file.text()),true);
    } catch { alertInvalid(); }
  };
  $("demo").onclick=()=>local ? load(makeExample(),false) : load(JSON.parse(embedded.textContent),true);
  $("reset").onclick=()=>simulate(dataset,local,true);
  $("prior").onchange=$("missing").onchange=()=>{
    try { simulate(dataset,local,false); }
    catch {
      $("prior").value=Object.keys(dataset.priors).find(k=>dataset.priors[k]===prior)+"%";
      $("missing").value=Math.round(missing.size/64*10)*10+"%";
      alertInvalid();
    }
  };
  $("layer").onchange=drawRoad;
  $("segment").onchange=()=>{road=Number($("segment").value); drawRoad();};
  $("export").onclick=download;
  let lastWidth;
  new ResizeObserver(([entry])=>{
    const width=entry.contentRect.width;
    if (dataset && width!==lastWidth) drawRoad();
    lastWidth=width;
  }).observe($("network").parentNode);
  if (embedded) {
    try { load(JSON.parse(embedded.textContent),true); }
    catch { load(makeExample(),false); alertInvalid(); }
  } else load(makeExample(),false);
})();
