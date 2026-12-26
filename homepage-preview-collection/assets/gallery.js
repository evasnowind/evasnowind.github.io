'use strict';

(async () => {
  const designs = window.HOME_DESIGNS;
  if (!designs?.length) throw new Error('Unable to load design index');
  const $ = id => document.getElementById(id);
  const remembered = {};
  const groups = new Map();
  designs.forEach(({round}, index) => {
    if (!groups.has(round)) {
      groups.set(round, []);
      remembered[round] = index;
    }
    groups.get(round).push(index);
  });
  for (const [round, group] of groups) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.round = round;
    const range = [group[0], group.at(-1)].map(i => String(designs[i].number).padStart(2, '0'));
    button.innerHTML = `第 ${round} 组 <span>${range.join('–')}</span>`;
    button.addEventListener('click', () => select(remembered[round]));
    $('rounds').append(button);
  }
  const requested = new URLSearchParams(location.search).get('design');
  let current = designs.findIndex(item => item.id === requested);
  if (current < 0) current = remembered[designs.at(-1).round];
  let activeRound = designs[current].round;
  let standaloneUrl;
  const preferred = new URLSearchParams(location.search).get('mode');
  let mode = preferred === 'mobile' ? 'mobile' : 'desktop';
  const buttons = designs.map((design, index) => {
    const button = document.createElement('button');
    button.className = 'design-choice';
    button.type = 'button';
    button.innerHTML = `<span class="choice-number">${String(design.number).padStart(2, '0')}</span><span><span class="choice-title">${design.name}</span><span class="choice-style">${design.style}</span></span><span class="choice-colors" aria-hidden="true">${design.palette.map(color => `<i style="background:${color}"></i>`).join('')}</span>`;
    button.addEventListener('click', () => select(index));
    $('design-list').append(button);
    return button;
  });

  function sizeFrame() {
    const stage = $('preview-stage');
    const availableWidth = stage.clientWidth - (innerWidth <= 650 ? 20 : 32);
    const availableHeight = Math.max(1, stage.clientHeight - 32);
    const width = mode === 'mobile' ? 390 : 1200;
    const scale = Math.min(1, Math.max(.2, availableWidth / width), mode === 'mobile' ? availableHeight / 760 : Math.max(.64, availableHeight / 705));
    const height = Math.min(mode === 'mobile' ? 1000 : 820, Math.max(240, Math.floor(availableHeight / scale)));
    const frame = $('preview');
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    frame.style.transform = `scale(${scale})`;
    $('frame-shell').style.width = `${width * scale}px`;
    $('frame-shell').style.height = `${height * scale}px`;
    $('frame-shell').classList.toggle('mobile', mode === 'mobile');
    $('desktop').setAttribute('aria-pressed', String(mode === 'desktop'));
    $('mobile').setAttribute('aria-pressed', String(mode === 'mobile'));
  }

  function select(index) {
    current = (index + designs.length) % designs.length;
    const design = designs[current];
    activeRound = design.round;
    remembered[activeRound] = current;
    buttons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === current));
      button.hidden = designs[i].round !== activeRound;
    });
    document.querySelectorAll('[data-round]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.round) === activeRound)));
    buttons[current].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('design-count').textContent = `${String(design.number).padStart(2, '0')} / ${designs.at(-1).number}`;
    $('design-title').textContent = design.name;
    $('design-style').textContent = design.style;
    $('design-description').textContent = design.description;
    $('design-reference').replaceChildren();
    $('design-reference').append('灵感：');
    if (design.url) {
      const ref = document.createElement('a');
      ref.href = design.url;
      ref.target = '_blank';
      ref.rel = 'noopener noreferrer';
      ref.textContent = design.reference;
      $('design-reference').append(ref);
    } else $('design-reference').append(design.reference);
    $('design-palette').innerHTML = design.palette.map(color => `<i style="background:${color}"></i>`).join('');
    const source = `designs/${design.id}.html`;
    if (design.document) {
      $('preview').removeAttribute('src');
      $('preview').srcdoc = design.document;
      if (standaloneUrl) URL.revokeObjectURL(standaloneUrl);
      standaloneUrl = URL.createObjectURL(new Blob([design.document], { type: 'text/html' }));
    } else $('preview').src = source;
    $('preview').title = `${design.name} 首页预览`;
    $('standalone').href = standaloneUrl || source;
    updateUrl();
    sizeFrame();
  }

  function updateUrl() {
    const params = new URLSearchParams({ design: designs[current].id, mode });
    try { history.replaceState(null, '', `?${params}`); } catch { /* Offline file previews still work. */ }
  }
  function step(delta) {
    const indices = groups.get(activeRound);
    select(indices[(indices.indexOf(current) + delta + indices.length) % indices.length]);
  }
  const fitTiles = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      target.firstElementChild.style.transform = `scale(${contentRect.width / 1200})`;
    }
  });
  function compare() {
    $('overview-title').textContent = `第 ${activeRound} 组 · ${groups.get(activeRound).length} 套首页`;
    for (const i of groups.get(activeRound)) {
      const design = designs[i];
      const tile = document.createElement('button');
      tile.className = 'tile';
      tile.type = 'button';
      tile.innerHTML = `<span class="sheet" inert><iframe tabindex="-1" aria-hidden="true" title="${design.name}缩略图"></iframe></span>
        <span class="tile-caption"><b>${String(design.number).padStart(2, '0')}</b> ${design.name}</span>`;
      const mini = tile.querySelector('iframe');
      if (design.document) mini.srcdoc = design.document;
      else mini.src = `designs/${design.id}.html`;
      tile.addEventListener('click', () => {
        $('overview').close();
        select(i);
      });
      $('thumbnails').append(tile);
      fitTiles.observe(tile.querySelector('.sheet'));
    }
    $('overview').showModal();
    $('overview').scrollTop = 0;
  }
  $('compare').addEventListener('click', compare);
  $('back').addEventListener('click', () => $('overview').close());
  $('overview').addEventListener('close', () => {
    fitTiles.disconnect();
    $('thumbnails').replaceChildren();
  });
  $('desktop').addEventListener('click', () => { mode = 'desktop'; updateUrl(); sizeFrame(); });
  $('mobile').addEventListener('click', () => { mode = 'mobile'; updateUrl(); sizeFrame(); });
  $('previous').addEventListener('click', () => step(-1));
  $('next').addEventListener('click', () => step(1));
  function navigate(event) {
    if (event.defaultPrevented || event.isComposing || $('overview').open ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (event.currentTarget === document && designs[current].id === '32-keypad' && !event.repeat) {
      const board=$('preview').contentDocument;
      const key=Array.from(board?.querySelectorAll('[data-key]')||[]).find(k=>k.dataset.key===event.key.toLowerCase());
      if(key){event.preventDefault();key.click();return;}
    }
    if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
  }
  document.addEventListener('keydown', navigate);
  $('preview').addEventListener('load', () => {
    $('preview').contentDocument?.addEventListener('keydown', navigate);
  });
  new ResizeObserver(sizeFrame).observe($('preview-stage'));
  select(current);
  if (document.body.hasAttribute('data-compare')) compare();
})().catch(error => { console.error(error); document.getElementById('error').hidden = false; });
