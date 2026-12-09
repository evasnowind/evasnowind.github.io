'use strict';
(async function () {
  const $ = id => document.getElementById(id);
  async function loadJson(url) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try { const response = await fetch(url); if (!response.ok) throw new Error(`无法加载 ${url}`); return await response.json(); }
      catch (error) { if (attempt === 1) throw error; }
    }
  }
  const [data, geography, chronology, candidateCoverage, route, chapterClues, sceneReviews] = await Promise.all(['journey', 'geography', 'chronology', 'candidate-coverage', 'route-xufengnian', 'chapter-clues', 'scene-reviews'].map(name => loadJson(`data/${name}.json?v=world-review-20261124nm`)));
  const occurrenceSummary = candidateCoverage.paragraph_records === undefined ? '' : `机器索引另有 ${candidateCoverage.paragraph_records} 条候选与段落的对应记录，其中 ${candidateCoverage.records_with_review_reference} 条的段落被该候选的审核记录引用；引用同段不代表逐次审核完成。`;
  $('candidate-coverage').textContent = `${candidateCoverage.sample_reviewed} / ${candidateCoverage.candidate_count} 条机器候选已有样例判断或地图关联，${candidateCoverage.without_sample} 条尚无样例。${candidateCoverage.scope}${occurrenceSummary}`;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs) => { const el = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k,v]) => el.setAttribute(k,v)); return el; };
  let current = 0;
  let activeFilter = '全部';
  let searchTerm = '';
  let selectedPeriod = 'all';
  let selectedPending = null;
  const majorPlaces = new Set(['yingchuan','mountain','canglan','chunshen','east-sea','wudicheng','taian','xiangfan','jubei','qingliang','wudang','longhu','huishan','guangling','beidi','nanyanjing','hutou','huaiyang','hulu','shangyin','yanzi','shujiang','lantuo','rouran','dunhuang','qingcang','lingzhou-city','shenh','hujia','daoma','laoyu','tiemen']);
  const featureById = Object.fromEntries(geography.features.map(f => [f.id, f]));
  const pendingByName = Object.fromEntries((geography.pending || []).map(p => [p.name, p]));
  const placeById = Object.fromEntries(data.places.map(p => [p.id,p]));
  const firstEvent = placeId => data.events.findIndex(e => e.place === placeId);
  const chineseVolume = n => ['','一','二','三','四','五'][n] || String(n);
  const chapterLabel = e => {
    const volume = e.volume || 1;
    const finale = ['','收官章一（上）','收官章一（下）','收官章二（上）','收官章二（中）','收官章二（下）','最终章'];
    if (volume === 5) return `收官部分 · ${finale[e.chapter] || `文件 ${e.chapter}（章名待核）`}`;
    const original = volume === 2 && e.chapter === 147 ? '（底本题作“第一四十七章”）' : '';
    return `第${chineseVolume(volume)}卷 · 第 ${e.chapter} 章${original}`;
  };
  const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const sourceList = sources => sources.map(e => {const volume=e.volume || 1; const link=volume===1 ? data.official_chapters[e.chapter] : undefined; return `<li><strong>${escapeHtml(e.claim)}</strong><span>${chapterLabel(e)} · EPUB 正文第 ${e.paragraph} 段</span><span class="source-anchor">原文定位：“${escapeHtml(e.anchor)}”</span>${link ? ` <a href="${link}" target="_blank" rel="noopener noreferrer">正版章节</a>` : ''}</li>`}).join('');
  const externalList = sources => (sources || []).map(s=>`<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)}</a><span>${escapeHtml(s.note)}</span></li>`).join('');
  function relatedStories(featureId, pendingName) {
    const scenes = sceneReviews.scenes.filter(scene => featureId ? scene.feature === featureId : scene.pending_name === pendingName);
    if (!scenes.length) return '<p class="story-empty">暂未关联人物剧情；不代表此处没有故事。</p>';
    const stories = scenes.map(scene => `<article class="place-story"><strong>${escapeHtml(scene.title)}</strong><span class="story-meta">${chapterLabel(scene)}${scene.characters?.length ? ` · ${scene.characters.map(escapeHtml).join('、')}` : ''}</span><p>${escapeHtml(scene.detail)}</p><details><summary>查看这段剧情的原文依据</summary><ul>${sourceList(scene.sources)}</ul></details><button type="button" class="story-chapter" data-story-volume="${scene.volume}" data-story-chapter="${scene.chapter}">在逐章核查中查看</button></article>`).join('');
    return `<details class="place-stories"><summary>相关人物与剧情 <span>${scenes.length} 条</span></summary><p class="story-intro">按已整理的剧情记录展示；记载所在章节不等于事件发生年代。</p>${stories}</details>`;
  }
  const observationFor = feature => (feature.temporal_observations || []).find(o => o.period_id === selectedPeriod);
  function chooseFeature(feature){const box=$('map').viewBox.baseVal; if(feature.x<box.x||feature.x>box.x+box.width||feature.y<box.y||feature.y>box.y+box.height) changeView('full'); const i=feature.event ? data.events.findIndex(e=>e.id===feature.event) : -1; if(i>=0) render(i,feature.id); else showGeography(feature.id,placeById[data.events[current].place])}

  function showPending(item){
    selectedPending = item;
    const region=item.region_feature && featureById[item.region_feature];
    if(region){
      searchTerm=''; $('place-search').value=''; changeFilter('全部');
      const box=$('map').viewBox.baseVal;
      if(region.x<box.x||region.x>box.x+box.width||region.y<box.y||region.y>box.y+box.height) changeView('full');
    }
    document.querySelectorAll('.geo-point').forEach(g=>g.classList.toggle('active',Boolean(region && g.dataset.feature===region.id)));
    const regional=region ? `<p class="period-note"><strong>仅示意相关区域：${escapeHtml(region.name)}</strong>。高亮的是该区域原有推测点，不是此剧情地点的坐标或范围。</p>` : '';
    $('geo-info').innerHTML=`<div><div class="geo-info-kicker">名称与位置待核</div><h3>${escapeHtml(item.name)}</h3><div class="certainty-tags"><span>位置未知 · 不落点</span></div><p>${escapeHtml(item.note)}</p><p class="period-note">时期：${escapeHtml(item.period_note)}</p>${regional}</div>${relatedStories(null, item.name)}${item.sources ? `<div class="geo-evidence"><h4>相关原文依据</h4><ul>${sourceList(item.sources)}${externalList(item.external_sources)}</ul></div>` : ''}`;
  }

  const chaptersByVolume=chapterClues.chapters.reduce((groups,c)=>{(groups[c.volume] ||= []).push(c);return groups},{ });
  const volumeSelect=$('chapter-volume'), chapterSelect=$('chapter-select');
  Object.keys(chaptersByVolume).map(Number).sort((a,b)=>a-b).forEach(volume=>{const option=document.createElement('option');option.value=volume;option.textContent=volume===5?'收官部分':`第${chineseVolume(volume)}卷`;volumeSelect.append(option)});
  function renderChapter(){
    const volume=Number(volumeSelect.value), number=Number(chapterSelect.value);
    const chapter=chaptersByVolume[volume].find(c=>c.chapter===number);
    const curated=sceneReviews.scenes.filter(s=>s.volume===volume&&s.chapter===number);
    const related=route.nodes.filter(node=>node.sources.some(s=>(s.volume||1)===volume&&s.chapter===number));
    const events=data.events.filter(event=>event.evidence.some(s=>(s.volume||1)===volume&&s.chapter===number));
    $('chapter-status').textContent=`${chapter.title.replace(/\s+/g,' ')} · ${chapter.paragraph_count} 段；已阅读附件可见正文，缺字与遗漏仍需独立复核。`;
    const list=$('chapter-reviewed');list.replaceChildren();
    [...curated.map(s=>({title:s.title,detail:s.detail,feature:s.feature,pending_name:s.pending_name,sources:s.sources,characters:s.characters})),...related.map(n=>({title:n.title,detail:n.detail,feature:n.feature,pending_name:n.pending_name,sources:n.sources})),...events.map(e=>({title:e.title,detail:e.detail,feature:e.place,sources:e.evidence}))].forEach(item=>{
      const card=document.createElement('article');card.className='chapter-card';card.innerHTML=`<strong>${escapeHtml(item.title)}</strong>${item.characters ? `<p>角色：${item.characters.map(escapeHtml).join('、')}</p>` : ''}<p>${escapeHtml(item.detail)}</p><ul>${sourceList(item.sources)}</ul>`;
      if(item.feature && featureById[item.feature]){const b=document.createElement('button');b.type='button';b.textContent='在地图查看地点';b.addEventListener('click',()=>{chooseFeature(featureById[item.feature]);$('geo-info').scrollIntoView({behavior:'smooth',block:'nearest'})});card.append(b)}
      else if(item.pending_name && pendingByName[item.pending_name]?.region_feature){const b=document.createElement('button');b.type='button';b.textContent='查看所在区域（地点待定）';b.addEventListener('click',()=>{showPending(pendingByName[item.pending_name]);$('geo-info').scrollIntoView({behavior:'smooth',block:'nearest'})});card.append(b)}
      list.append(card);
    });
    if(!list.children.length)list.textContent='本章尚无已关联的剧情地点记录；不代表没有重要场景。';
    const clues=$('chapter-clue-list');clues.replaceChildren();
    chapter.clues.forEach(clue=>{const b=document.createElement('button');b.type='button';b.className='chapter-clue';b.textContent=`第 ${clue.paragraph} 段：${clue.characters.join('、')} / ${clue.place_term}`;b.addEventListener('click',()=>{const feature=featureById[clue.feature];$('chapter-clue-detail').textContent=`机器线索：人物和“${clue.place_term}”在同一段出现；请回读${chapterLabel({volume,chapter:number})}第 ${clue.paragraph} 段，确认是实地剧情、回忆、预期还是谈论其他地点。`;if(feature)chooseFeature(feature)});clues.append(b)});
    $('chapter-clue-detail').textContent=chapter.clue_count ? `共 ${chapter.clue_count} 条机器同段线索，以下最多显示 20 条；仅作待核线索。` : '没有命中指定人物与现有地图地名的同段规则，不代表本章没有场景。';
  }
  function changeChapterVolume(){const chapters=chaptersByVolume[Number(volumeSelect.value)];chapterSelect.replaceChildren();chapters.forEach(c=>{const option=document.createElement('option');option.value=c.chapter;option.textContent=c.title.replace(/\s+/g,' ');chapterSelect.append(option)});renderChapter()}
  volumeSelect.addEventListener('change',changeChapterVolume);chapterSelect.addEventListener('change',renderChapter);changeChapterVolume();
  $('geo-info').addEventListener('click', event => {
    const button = event.target.closest('[data-story-volume]');
    if (!button) return;
    const research = document.querySelector('.research-drawer');
    research.open = true;
    volumeSelect.value = button.dataset.storyVolume;
    changeChapterVolume();
    chapterSelect.value = button.dataset.storyChapter;
    renderChapter();
    document.querySelector('.chapter-explorer').scrollIntoView({behavior:'smooth',block:'start'});
  });

  // These lines express narrative order only; intermediate stops and paths remain unknown.
  const routeLayer = $('route-layer');
  let activeRouteNodes=[];
  let routePositions=[];
  function changeJourney(journeyId){
    const journey=route.journeys.find(j=>j.id===journeyId);
    activeRouteNodes=route.nodes.filter(node=>node.journey===journeyId);
    routePositions=activeRouteNodes.map((node,i)=>{
      const point=node.feature && featureById[node.feature]; if(!point)return null;
      const visits=activeRouteNodes.map((n,j)=>n.feature===node.feature?j:-1).filter(j=>j>=0);
      // Offset repeated visits only to keep their numbered markers selectable.
      return {x:point.x+(visits.indexOf(i)-(visits.length-1)/2)*17,y:point.y};
    });
    routeLayer.replaceChildren(); $('route-stops').replaceChildren();
    $('route-scope').textContent=journey.scope;
    document.querySelectorAll('[data-journey]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.journey===journeyId)));
    activeRouteNodes.forEach((node,i)=>{
      const point=routePositions[i];
      if(node.feature && !point) throw new Error(`行程地点不存在：${node.feature}`);
      const previous=i && routePositions[i-1];
      if(point && previous && node.connect_from_previous!==false) routeLayer.append(svg('line',{x1:previous.x,y1:previous.y,x2:point.x,y2:point.y,class:'route-order-line'}));
    });
    activeRouteNodes.forEach((node,i)=>{
      const point=routePositions[i];
      if(point){
        const marker=svg('g',{class:'route-node',transform:`translate(${point.x} ${point.y})`,tabindex:'0',role:'button','data-route-index':i,'aria-label':`行程 ${i+1}：${node.title}`});
        marker.append(svg('circle',{r:'8'}));const number=svg('text',{x:'0',y:'3','text-anchor':'middle'});number.textContent=i+1;marker.append(number);
        const select=()=>selectRouteNode(i);marker.addEventListener('click',select);marker.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select()}});routeLayer.append(marker);
      }
      const button=document.createElement('button');button.type='button';button.className='route-stop';button.innerHTML=`<span>${String(i+1).padStart(2,'0')}</span><strong>${escapeHtml(node.title)}</strong>`;button.addEventListener('click',()=>selectRouteNode(i));$('route-stops').append(button);
    });
    selectRouteNode(0);
  }
  route.journeys.forEach(journey=>{const button=document.createElement('button');button.type='button';button.dataset.journey=journey.id;button.textContent=journey.label;button.addEventListener('click',()=>changeJourney(journey.id));$('route-journeys').append(button)});
  function selectRouteNode(i){
    const node=activeRouteNodes[i], point=node.feature && featureById[node.feature];
    document.querySelectorAll('.route-node,.route-stop').forEach(el=>el.classList.remove('selected'));
    routeLayer.querySelector(`[data-route-index="${i}"]`)?.classList.add('selected'); $('route-stops').children[i].classList.add('selected');
    $('route-detail').innerHTML=`<strong>${i+1}. ${escapeHtml(node.title)}</strong><p>${escapeHtml(node.detail)}</p><p>时间：${escapeHtml(node.time || '具体日期未确认')}</p><ul>${sourceList(node.sources)}</ul><p>${!point ? '地点待定位，不在地图上落点；相邻线段断开。' : node.connect_from_previous === false ? '与上一节点间的具体行程尚未核完，地图不画连接线。' : '图上位置与线段为示意。'}</p>`;
    if(!point){
      const item=pendingByName[node.pending_name];
      if(item?.region_feature){showPending(item); const b=document.createElement('button');b.type='button';b.textContent='查看所在区域（地点待定）';b.addEventListener('click',()=>{showPending(item);$('geo-info').scrollIntoView({behavior:'smooth',block:'nearest'})});$('route-detail').append(b);}
      else $('geo-info').innerHTML=`<div><div class="geo-info-kicker">尚无法定位</div><h3>${escapeHtml(node.title)}</h3><p>${escapeHtml(node.detail)}</p></div><div class="geo-evidence"><ul>${sourceList(node.sources)}</ul></div>`;
      return;
    }
    const box=$('map').viewBox.baseVal; if(point.x<box.x||point.x>box.x+box.width||point.y<box.y||point.y>box.y+box.height) changeView('full');
    showGeography(node.feature,placeById[data.events[current].place]);
  }
  $('route-toggle').addEventListener('click',()=>{const showing=$('route-toggle').getAttribute('aria-pressed')==='true'; $('route-toggle').setAttribute('aria-pressed',String(!showing)); $('route-toggle').textContent=showing?'在地图显示行程':'隐藏地图行程'; routeLayer.classList.toggle('route-hidden',showing);});
  routeLayer.classList.add('route-hidden');
  changeJourney(route.journeys[0].id);


  geography.features.forEach(feature => {
    const areaOnly=feature.category==='区域' || feature.id==='shortcut';
    const group = svg('g',{class:'geo-point' + (majorPlaces.has(feature.id) ? ' major' : '') + (areaOnly ? ' area-only' : '') + (feature.label_mode==='on-select' ? ' compact-label' : ''),transform:`translate(${feature.x} ${feature.y})`,tabindex:'0',role:'button','aria-label':`${feature.name}，${feature.status}`,'data-feature':feature.id,'data-category':feature.category});
    group.append(areaOnly ? svg('rect',{class:'geo-point-halo',x:'-9',y:'-9',width:'18',height:'18'}) : svg('circle',{class:'geo-point-halo',r:'11'}),svg('circle',{class:'geo-point-center',r:'4'}));
    const label=svg('text',{x:feature.labelDx,y:feature.labelDy,class:'geo-point-name','text-anchor':feature.labelAnchor || 'start'}); label.textContent=feature.name; group.append(label);
    const status=svg('text',{x:feature.labelDx,y:feature.labelDy+16,class:'geo-point-status','text-anchor':feature.labelAnchor || 'start'}); status.textContent=feature.epoch ? `${feature.epoch} · 推测` : areaOnly?'区域示意':'推测位置'; group.append(status);
    const select=()=>chooseFeature(feature);
    group.addEventListener('click',select); group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select()}}); $('geo-points').append(group);
  });
  ['区域','城池','山脉','江河湖海','关隘','行程地点'].forEach(category=>{
    const items=geography.features.filter(f=>f.category===category); if(!items.length)return;
    const group=document.createElement('div'); group.className='index-group'; group.dataset.category=category; const heading=document.createElement('h4'); heading.textContent=category; group.append(heading);
    const buttons=document.createElement('div'); buttons.className='index-buttons'; items.forEach(feature=>{const button=document.createElement('button'); button.type='button'; button.dataset.feature=feature.id; button.innerHTML=`${feature.name}${feature.epoch ? `<small>${feature.epoch}</small>` : ''}`; button.addEventListener('click',()=>{chooseFeature(feature); $('geo-info').scrollIntoView({behavior:'smooth',block:'nearest'})}); buttons.append(button)}); group.append(buttons); $('feature-index-list').append(group);
  });
  (geography.pending || []).forEach(item=>{
    const button=document.createElement('button'); button.type='button'; button.className='unknown-place'; button.dataset.unknownName=item.name; button.innerHTML=`<strong>${escapeHtml(item.name)} · 关系待核</strong><span>${escapeHtml(item.note)}</span>`; button.addEventListener('click',()=>{showPending(item); $('geo-info').scrollIntoView({behavior:'smooth',block:'nearest'})}); $('unlocated-list').append(button);
  });
  geography.unlocated.forEach(item=>{
    const p=placeById[item.place]; const button=document.createElement('button'); button.type='button'; button.className='unknown-place'; button.dataset.unknownName=p.name; button.innerHTML=`<strong>${p.name}</strong><span>${item.why}</span>`;
    button.addEventListener('click',()=>{const index=firstEvent(item.place); if(index>=0)render(index)}); $('unlocated-list').append(button);
  });
  data.events.forEach((event,i)=>{const b=document.createElement('button'); b.type='button'; b.innerHTML=`<small>${String(i+1).padStart(2,'0')} / ${event.chapter}</small><strong>${event.title}</strong>`; b.addEventListener('click',()=>render(i)); $('timeline').append(b)});
  function showGeography(featureId,place) {
    selectedPending = null;
    document.querySelectorAll('.geo-point').forEach(g=>g.classList.toggle('active',g.dataset.feature===featureId));
    const f=featureById[featureId];
    if(!f){
      const unknown=geography.unlocated.find(u=>u.place===place.id);
      $('geo-info').innerHTML=`<div><div class="geo-info-kicker">尚无法定位</div><h3>${place.name}</h3><p>${unknown ? unknown.why : place.certainty}</p>${unknown?.period_note ? `<p class="period-note">时期：${unknown.period_note}</p>` : ''}</div>${unknown?.sources ? `<div class="geo-evidence"><h4>相关原文依据</h4><ul>${sourceList(unknown.sources)}</ul></div>` : '<p class="geo-info-hint">该事件仍可在下方时间轴查看原文依据。</p>'}`;
      return;
    }
    const observation = selectedPeriod !== 'all' ? observationFor(f) : null;
    const selected = chronology.periods.find(p=>p.id===selectedPeriod);
    const temporalNote = selected ? `<p class="period-note"><strong>${escapeHtml(selected.label)}：</strong>${observation ? escapeHtml(observation.description) : '这一时期是否存在或发生变化尚未判定；不能据此认定不存在。'}</p>` : '';
    const external = externalList(f.external_sources);
    const areaOnly=f.category==='区域' || f.id==='shortcut';
    $('geo-info').innerHTML=`<div><div class="geo-info-kicker">${escapeHtml(f.type)} · ${escapeHtml(f.status)}</div><h3>${escapeHtml(f.name)}</h3><div class="certainty-tags"><span>原文关系见下方依据</span><span>${areaOnly?'区域示意 · 边界未定':'图上位置为推测'}</span></div><p>${escapeHtml(f.note)}</p><p class="period-note"><strong>时期：</strong>${escapeHtml(f.period_note)}</p>${temporalNote}</div>${relatedStories(featureId)}<div class="geo-evidence"><h4>地理依据</h4><ul>${sourceList(f.sources)}${external}</ul></div>`;
  }
  function render(i,selectedFeature){
    current=Math.max(0,Math.min(data.events.length-1,i)); const event=data.events[current], place=placeById[event.place];
    [...$('timeline').children].forEach((b,j)=>{b.classList.toggle('selected',j===current); b.setAttribute('aria-pressed',j===current?'true':'false')});
    const target=featureById[selectedFeature || event.place]; if(target && searchTerm && !featureMatches(target)){searchTerm='';$('place-search').value='';applyFilters()} if(target && activeFilter!=='全部' && activeFilter!==target.category) changeFilter('全部');
    showGeography(selectedFeature || event.place,place);
    const selected=$('timeline').children[current]; $('timeline').scrollLeft=Math.max(0,selected.offsetLeft-$('timeline').offsetLeft-$('timeline').clientWidth/3);
    $('prev').disabled=current===0; $('next').disabled=current===data.events.length-1;
    $('detail').innerHTML=`<div><div class="detail-tag">${event.certainty} · ${event.chapter}</div><h3>${event.title}</h3><div class="subtitle">${event.subtitle} / ${place.name}</div><p>${event.summary}</p><p class="detail-note">${event.detail}</p></div><div class="evidence"><h4>原文依据 <span>SOURCE NOTES</span></h4><ul>${sourceList(event.evidence)}</ul><p class="detail-note">${place.certainty}</p></div>`;
  }
  function changeView(view){
    const boxes={full:'0 0 1200 850',north:'310 95 520 350',regional:'260 325 420 340',south:'570 385 610 430',mountain:'370 510 350 260',wudang:'365 365 150 120'};
    $('map').setAttribute('viewBox',boxes[view]); $('map').classList.toggle('mountain-view',view==='mountain'); $('map').classList.toggle('wudang-view',view==='wudang'); $('map').classList.toggle('regional-view',view==='regional'); $('map').classList.toggle('south-view',view==='south'); $('map').classList.toggle('north-view',view==='north');
    refreshDensity();
    $('map-full').setAttribute('aria-pressed',String(view==='full')); $('map-north').setAttribute('aria-pressed',String(view==='north')); $('map-regional').setAttribute('aria-pressed',String(view==='regional')); $('map-mountain').setAttribute('aria-pressed',String(view==='mountain')); $('map-wudang').setAttribute('aria-pressed',String(view==='wudang')); $('map-south').setAttribute('aria-pressed',String(view==='south'));
  }
  $('map-full').onclick=()=>changeView('full'); $('map-north').onclick=()=>changeView('north'); $('map-regional').onclick=()=>changeView('regional'); $('map-mountain').onclick=()=>changeView('mountain'); $('map-wudang').onclick=()=>{changeView('wudang');showGeography('wudang',placeById[data.events[current].place])}; $('map-south').onclick=()=>changeView('south');
  function refreshDensity(){
    const map=$('map');
    map.classList.toggle('map-overview', map.viewBox.baseVal.width > 700 && activeFilter==='全部' && !searchTerm);
    map.classList.toggle('map-searching', Boolean(searchTerm));
  }
  function featureMatches(f){return !searchTerm || [f.name,...(f.aliases || [])].some(name=>name.includes(searchTerm));}
  function applyFilters(){
    document.querySelectorAll('.geo-point').forEach(node=>node.classList.toggle('filter-hidden',(activeFilter!=='全部' && node.dataset.category!==activeFilter)||!featureMatches(featureById[node.dataset.feature])));
    document.querySelectorAll('.index-group').forEach(group=>{let shown=0;group.querySelectorAll('button[data-feature]').forEach(button=>{const show=(activeFilter==='全部'||group.dataset.category===activeFilter)&&featureMatches(featureById[button.dataset.feature]);button.classList.toggle('filter-hidden',!show);if(show)shown++});group.classList.toggle('filter-hidden',shown===0)});
    document.querySelectorAll('.unknown-place').forEach(button=>button.classList.toggle('filter-hidden',Boolean(searchTerm && !button.dataset.unknownName.includes(searchTerm))));
    refreshDensity();
  }
  function changePeriod(periodId){
    selectedPeriod = periodId;
    const period = chronology.periods.find(p=>p.id===periodId);
    const count = geography.features.filter(f=>observationFor(f)).length;
    document.querySelectorAll('[data-period]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.period===periodId)));
    document.querySelectorAll('.geo-point').forEach(node=>{
      const observed = period && observationFor(featureById[node.dataset.feature]);
      node.classList.toggle('year-unresolved',Boolean(period && !observed));
      node.classList.toggle('year-observed',Boolean(observed));
    });
    document.querySelectorAll('.index-buttons button[data-feature]').forEach(button=>{
      const observed=period && observationFor(featureById[button.dataset.feature]);
      button.classList.toggle('year-unresolved',Boolean(period && !observed));
      button.classList.toggle('year-observed',Boolean(observed));
    });
    $('year-summary').textContent = period ? `${period.label}：${count} 处有这一时期的已核实记载；其余地点时期未判定；总览默认显示主要地点，可放大或搜索查看更多。` : '汇集不同时期资料；选择时期可突出已有明确记载的地点，不能把材料卷次当作地点始建年代。';
    const external = (period?.external_sources || []).map(s=>`<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.title)}</a> · ${escapeHtml(s.note)}</li>`).join('');
    $('period-evidence').innerHTML = period ? `<p>${escapeHtml(period.description)}</p><ul>${sourceList(period.sources)}${external}</ul>` : '<p>年代轴仍在补充；纪年、回忆和预叙均以各条原文为准。</p>';
    const active=document.querySelector('.geo-point.active');
    if(active && !selectedPending) showGeography(active.dataset.feature,placeById[data.events[current].place]);
  }
  const periodControls=$('year-controls');
  [{id:'all',label:'全部时期'},...chronology.periods].forEach(period=>{
    const button=document.createElement('button'); button.type='button'; button.dataset.period=period.id;
    button.textContent=period.label; button.setAttribute('aria-pressed',String(period.id==='all'));
    button.addEventListener('click',()=>changePeriod(period.id)); periodControls.append(button);
  });
  function changeFilter(category){ activeFilter=category; applyFilters(); document.querySelectorAll('[data-filter]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filter===category))); }
  function renderSearchResults() {
    const results=$('search-results'); results.replaceChildren();
    if(!searchTerm){results.hidden=true;return;}
    const matches=[...geography.features.filter(featureMatches).map(item=>({item, pending:false})),...(geography.pending || []).filter(item=>item.name.includes(searchTerm)).map(item=>({item,pending:true}))];
    results.hidden=false;
    if(!matches.length){const empty=document.createElement('p');empty.textContent='没有找到匹配的地点';results.append(empty);return;}
    matches.slice(0,10).forEach(({item,pending})=>{const button=document.createElement('button');button.type='button';button.innerHTML=`${escapeHtml(item.name)}<small>${pending?'位置待核':escapeHtml(item.type || item.category)+' · 位置示意'}</small>`;button.addEventListener('click',()=>{searchTerm='';$('place-search').value='';results.hidden=true;changeFilter('全部');if(pending)showPending(item);else chooseFeature(item);$('geo-info').scrollIntoView({behavior:'smooth',block:'nearest'});});results.append(button)});
    if(matches.length>10){const more=document.createElement('p');more.textContent=`还有 ${matches.length-10} 处，请输入更多字缩小范围。`;results.append(more)}
  }
  $('place-search').addEventListener('input',event=>{searchTerm=event.target.value.trim();applyFilters();renderSearchResults()});
  $('place-search').addEventListener('keydown',event=>{if(event.key==='Escape')$('search-results').hidden=true});
  document.addEventListener('click',event=>{if(!event.target.closest('.map-search'))$('search-results').hidden=true});
  const mapEl=$('map');
  function setMapBox(x,y,width){
    const w=Math.max(150,Math.min(1200,width)), h=w*850/1200;
    const nx=Math.max(0,Math.min(1200-w,x)), ny=Math.max(0,Math.min(850-h,y));
    mapEl.setAttribute('viewBox',`${nx} ${ny} ${w} ${h}`); refreshDensity();
  }
  function zoomMap(factor){
    const box=mapEl.viewBox.baseVal, w=Math.max(150,Math.min(1200,box.width*factor)), h=w*850/1200;
    setMapBox(box.x+(box.width-w)/2,box.y+(box.height-h)/2,w);
    document.querySelectorAll('.map-view-controls button').forEach(button=>button.setAttribute('aria-pressed','false'));
  }
  $('zoom-in').addEventListener('click',()=>zoomMap(.7));
  $('zoom-out').addEventListener('click',()=>zoomMap(1/.7));
  $('zoom-reset').addEventListener('click',()=>changeView('full'));
  mapEl.addEventListener('keydown',event=>{
    if(event.target!==mapEl)return;
    if(event.key==='+' || event.key==='='){event.preventDefault();zoomMap(.7);return}
    if(event.key==='-'){event.preventDefault();zoomMap(1/.7);return}
    if(event.key==='0'){event.preventDefault();changeView('full');return}
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(!directions[event.key])return;
    event.preventDefault();const box=mapEl.viewBox.baseVal, [dx,dy]=directions[event.key];
    setMapBox(box.x+dx*box.width*.12,box.y+dy*box.height*.12,box.width);
  });
  let pan=null;
  mapEl.addEventListener('pointerdown',event=>{
    if(event.button!==0 || event.target.closest('.geo-point,.route-node'))return;
    const b=mapEl.viewBox.baseVal, rect=mapEl.getBoundingClientRect();
    pan={id:event.pointerId,startX:event.clientX,startY:event.clientY,x:b.x,y:b.y,width:b.width,height:b.height,rect};
    mapEl.setPointerCapture(event.pointerId);mapEl.classList.add('is-dragging');
  });
  mapEl.addEventListener('pointermove',event=>{if(!pan||pan.id!==event.pointerId)return;setMapBox(pan.x-(event.clientX-pan.startX)*pan.width/pan.rect.width,pan.y-(event.clientY-pan.startY)*pan.height/pan.rect.height,pan.width)});
  const stopPan=event=>{if(pan?.id===event.pointerId){pan=null;mapEl.classList.remove('is-dragging')}};
  mapEl.addEventListener('pointerup',stopPan);mapEl.addEventListener('pointercancel',stopPan);

  document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>changeFilter(button.dataset.filter)));
  data.constraints.forEach(c=>{const item=document.createElement('article'); item.className='constraint'; item.innerHTML=`<div class="constraint-kind">${c.kind}</div><h3>${c.title}</h3><p>${c.summary}</p><div class="constraint-source">${c.evidence.map(e=>`第 ${e.chapter} 章 · 第 ${e.paragraph} 段`).join(' / ')}</div>`; $('constraints').append(item)});
  $('prev').onclick=()=>render(current-1); $('next').onclick=()=>render(current+1);
  $('about-btn').onclick=()=>$('about').showModal(); $('close-about').onclick=()=>$('about').close(); $('ok-about').onclick=()=>$('about').close();
  render(0);
  if(featureById.jubei) chooseFeature(featureById.jubei);
  refreshDensity();
})().catch(error=>{document.getElementById('detail').textContent='数据加载失败。请通过本地 HTTP 服务打开本项目。';console.error(error)});
