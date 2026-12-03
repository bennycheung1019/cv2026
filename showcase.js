(() => {
  'use strict';
  const zh = document.documentElement.lang.startsWith('zh-Hant');
  const t = (en, tc) => zh ? tc : en;
  const touchPointer = matchMedia('(pointer: coarse)');
  const chapters = [...document.querySelectorAll('[data-chapter]')];
  const cards = [...document.querySelectorAll('.project')];
  if (!chapters.length && !cards.length) return;
  if (typeof HTMLDialogElement === 'undefined') return;

  const clean = value => value?.replace(/\s+/g, ' ').trim() || '';
  const textOf = (root, selector) => clean(root.querySelector(selector)?.textContent);
  const node = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const mediaOf = image => ({
    src: image.currentSrc || image.src,
    alt: image.alt,
    width: image.naturalWidth || Number(image.getAttribute('width')),
    height: image.naturalHeight || Number(image.getAttribute('height')),
    caption: clean(image.closest('figure')?.querySelector('figcaption')?.textContent)
      || clean(image.parentElement.dataset.caption)
  });
  const asset = (filename, en, tc, width = 1600, height = 900) => ({
    src: `./images/${filename}.webp`, alt: t(en, tc), caption: t(en, tc), width, height
  });
  const note = (enLabel, tcLabel, en, tc) => ({label: t(enLabel, tcLabel), value: t(en, tc)});
  const captureLabel = t('Screenshot mode', '截圖模式');
  const captureControl = () => {
    const control = node('button', 'capture-control');
    control.type = 'button';
    control.title = captureLabel;
    control.setAttribute('aria-label', captureLabel);
    const icon = node('span', 'capture-icon');
    icon.setAttribute('aria-hidden', 'true');
    control.append(icon);
    return control;
  };

  const dialog = node('dialog', 'showcase-dialog');
  dialog.setAttribute('aria-labelledby', 'showcase-title');
  const toolbar = node('div', 'showcase-toolbar');
  const position = node('p', 'showcase-position');
  position.setAttribute('aria-live', 'polite');
  const count = node('span');
  const positionLabel = node('span');
  position.append(count, positionLabel);
  const actions = node('div', 'showcase-actions');
  const button = (name, en, tc) => {
    const control = node('button', '', t(en, tc));
    control.type = 'button';
    control.dataset[`showcase${name}`] = '';
    actions.append(control);
    return control;
  };
  const previous = button('Prev', 'Previous', '上一頁');
  const next = button('Next', 'Next', '下一頁');
  const close = button('Close', 'Exit', '退出');
  const capture = captureControl();
  capture.dataset.showcaseCapture = '';
  capture.title = `${captureLabel} (S)`;
  capture.setAttribute('aria-keyshortcuts', 'S');
  capture.setAttribute('aria-pressed', 'false');
  actions.append(capture);
  toolbar.append(position, actions);
  const viewport = node('div', 'showcase-viewport');
  const fit = node('div', 'showcase-fit');
  const stage = node('article', 'showcase-stage');
  fit.append(stage);
  viewport.append(fit);
  const hint = node('p', 'showcase-hint', t(
    'Left / Right: change page · Esc: exit',
    '左右方向鍵：轉頁 · Esc：退出'
  ));
  const toast = node('p', 'showcase-toast');
  toast.setAttribute('role', 'status');
  toast.hidden = true;
  dialog.append(toolbar, viewport, hint, toast);
  document.body.append(dialog);

  let slides = [];
  let current = 0;
  let trigger = null;
  let toastTimer;

  function fitStage() {
    if (!dialog.open || matchMedia('(max-width: 640px)').matches) return;
    const style = getComputedStyle(viewport);
    const width = viewport.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const height = viewport.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const scale = Math.max(.01, Math.min(width / 1280, height / 720, 1.5));
    fit.style.width = `${1280 * scale}px`;
    fit.style.height = `${720 * scale}px`;
    stage.style.transform = `scale(${scale})`;
  }

  function syncLocation() {
    const slide = slides[current];
    const url = new URL(location.href);
    url.searchParams.set('present', '1');
    if (slide.key && slide.key !== slide.id) url.searchParams.set('slide', slide.key);
    else url.searchParams.delete('slide');
    if (dialog.classList.contains('is-capturing')) url.searchParams.set('capture', '1');
    else url.searchParams.delete('capture');
    url.hash = slide.id;
    try { history.replaceState(null, '', url); } catch (error) {
      if (error.name !== 'SecurityError') throw error;
    }
    if (typeof syncLanguageLinks === 'function') syncLanguageLinks();
  }

  function render(index) {
    if (!slides[index]) return;
    current = index;
    const slide = slides[index];
    stage.replaceChildren();
    stage.classList.toggle('is-dark', Boolean(slide.dark));
    const heading = node('header', 'showcase-heading');
    heading.append(node('p', 'showcase-label', slide.label));
    const title = node('h2', 'showcase-title', slide.title);
    title.id = 'showcase-title';
    if (slide.title.length > (zh ? 24 : 52)) title.classList.add('is-long');
    heading.append(title);
    const media = node('div', 'showcase-media');
    if (slide.content) {
      const content = slide.content.cloneNode(true);
      for (const element of [content, ...content.querySelectorAll('[id], [aria-labelledby]')]) {
        element.removeAttribute('id');
        element.removeAttribute('aria-labelledby');
      }
      media.append(content);
    } else {
      for (const item of slide.media || []) {
        const figure = node('figure');
        const image = node('img');
        image.src = item.src;
        image.alt = item.alt;
        image.decoding = 'async';
        image.loading = 'eager';
        figure.append(image);
        if (item.caption) figure.append(node('figcaption', '', item.caption));
        media.append(figure);
      }
    }
    const notes = node('dl', 'showcase-notes');
    notes.style.setProperty('--note-count', Math.max(1, slide.notes?.length || 0));
    for (const item of slide.notes || []) {
      const pair = node('div');
      pair.append(node('dt', '', item.label), node('dd', '', item.value));
      if (item.content) pair.lastChild.append(item.content.cloneNode(true));
      notes.append(pair);
    }
    // Keep a stable empty row so the image row receives all available space.
    const footer = node('footer', 'showcase-footer');
    footer.append(node('strong', '', 'Benny Cheung'), node('span', '', 'bennycheung.online'));
    stage.append(heading, media, notes, footer);
    count.textContent = `${index + 1} / ${slides.length}`;
    positionLabel.textContent = slide.title;
    previous.disabled = index === 0;
    next.disabled = index === slides.length - 1;
    viewport.scrollTop = 0;
    syncLocation();
    fitStage();
  }

  function setCapture(enabled, announce = true) {
    if (enabled && dialog.contains(document.activeElement)) {
      stage.tabIndex = -1;
      stage.focus({preventScroll: true});
    }
    dialog.classList.toggle('is-capturing', enabled);
    capture.setAttribute('aria-pressed', String(enabled));
    clearTimeout(toastTimer);
    toast.hidden = !enabled || !announce;
    if (enabled && announce) {
      toast.textContent = touchPointer.matches
        ? t('Double-tap the slide to restore controls.', '輕點投影片兩下可恢復控制列。')
        : t('Press S or Esc to restore controls. Use Left / Right to change page.', '按 S 或 Esc 恢復控制列；左右方向鍵繼續轉頁。');
      toastTimer = setTimeout(() => { toast.hidden = true; }, 2000);
    }
    if (!enabled) capture.focus({preventScroll: true});
    syncLocation();
    fitStage();
  }

  function open(deck, index = 0, source = null, capturing = false) {
    slides = deck;
    trigger = source || document.activeElement;
    dialog.showModal();
    render(Math.max(0, index));
    if (capturing) setCapture(true, touchPointer.matches || Boolean(source?.matches('[data-capture-start]')));
    else (next.disabled ? close : next).focus({preventScroll: true});
  }

  function finish() {
    clearTimeout(toastTimer);
    dialog.classList.remove('is-capturing');
    capture.setAttribute('aria-pressed', 'false');
    toast.hidden = true;
    const url = new URL(location.href);
    for (const key of ['present', 'slide', 'capture']) url.searchParams.delete(key);
    try { history.replaceState(null, '', url); } catch (error) {
      if (error.name !== 'SecurityError') throw error;
    }
    if (typeof syncLanguageLinks === 'function') syncLanguageLinks();
    if (trigger?.isConnected) trigger.focus({preventScroll: true});
  }

  previous.addEventListener('click', () => render(current - 1));
  next.addEventListener('click', () => render(current + 1));
  capture.addEventListener('click', () => setCapture(true));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', finish);
  dialog.addEventListener('cancel', event => {
    if (!dialog.classList.contains('is-capturing')) return;
    event.preventDefault();
    setCapture(false);
  });
  stage.addEventListener('dblclick', () => {
    if (touchPointer.matches && dialog.classList.contains('is-capturing')) setCapture(false);
  });
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const direction = {ArrowLeft: -1, ArrowRight: 1, PageUp: -1, PageDown: 1}[event.key];
    if (direction !== undefined) {
      event.preventDefault();
      render(current + direction);
    } else if (event.key.toLowerCase() === 's') {
      event.preventDefault();
      setCapture(!dialog.classList.contains('is-capturing'));
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      render(event.key === 'Home' ? 0 : slides.length - 1);
    }
  });
  new ResizeObserver(fitStage).observe(viewport);
  window.addEventListener('resize', fitStage);

  function mainSlides() {
    const deck = chapters.map(chapter => ({
      id: chapter.id, key: chapter.id,
      title: textOf(chapter, 'h1, h2'),
      label: textOf(chapter, '.deck-label'),
      dark: chapter.matches('.chapter-dark, .chapter-hero'),
      media: [...chapter.querySelectorAll('img')].slice(0, 3).map(mediaOf),
      notes: []
    }));
    const find = id => deck.find(slide => slide.id === id);
    find('intro').title = 'Benny Cheung';
    find('intro').notes = [
      note('Creative leadership', '創意領導', 'Strategy and delivery across products, brand and communications.', '統籌產品、品牌與企業傳訊的創意策略及執行。'),
      note('Experience', '經驗', '22+ years in design and technology; 15+ years in leadership.', '22 年以上設計及科技經驗；15 年以上管理經驗。'),
      note('Based in', '所在地', 'Hong Kong · Creative Director', '香港 · 創意總監')
    ];
    const career = node('div', 'showcase-career');
    career.append(document.querySelector('.career-metrics').cloneNode(true), document.querySelector('.career-line').cloneNode(true));
    find('experience').content = career;
    find('experience').notes = [note('Foundation', '專業基礎', 'BSc in Computer Science, Rutgers University.', '羅格斯大學電腦科學理學士。')];
    if (find('leadership')) {
      const leadership = node('div', 'showcase-leadership');
      leadership.append(document.querySelector('.team-chart').cloneNode(true));
      find('leadership').content = leadership;
      find('leadership').label = t('People leadership', '團隊領導');
      find('leadership').notes = [...document.querySelectorAll('.leadership-metrics > div')].map(pair => ({label: textOf(pair, 'dt'), value: textOf(pair, 'dd')}));
    }
    if (find('leadership-workflow')) {
      const workflow = node('div', 'showcase-workflow');
      workflow.append(document.querySelector('.management-flow').cloneNode(true));
      find('leadership-workflow').content = workflow;
    }
    if (find('leadership-philosophy')) {
      const philosophy = node('div', 'showcase-philosophy');
      philosophy.append(document.querySelector('.philosophy-mantra').cloneNode(true));
      find('leadership-philosophy').content = philosophy;
      find('leadership-philosophy').label = t('Leadership approach', '領導方式');
      find('leadership-philosophy').notes = [
        note('Direction', '方向', 'Align team efforts with business objectives.', '讓團隊的努力與業務目標一致。'),
        note('Trust', '信任', 'Understand individual strengths and encourage ownership.', '了解個人長處，鼓勵成員主動承擔責任。'),
        note('Standards', '標準', 'Build better processes and maintain high execution standards.', '改善流程，維持高水平的執行標準。')
      ];
    }
    find('communications').notes = [
      note('Purpose', '目的', 'Make the group’s business clear to investors and partners.', '向投資者及合作夥伴清晰傳達集團業務。'),
      note('My role', '我的工作', 'Creative strategy and production for corporate and investor communications.', '統籌企業及投資者傳訊的創意策略與製作。'),
      note('Scope', '範圍', 'Brand, digital products and campaigns across markets.', '涵蓋品牌、數碼產品及跨市場推廣。')
    ];
    find('product').notes = [
      note('Purpose', '目的', 'Explain everyday wallet services through clear product design.', '透過清晰的產品設計，介紹電子錢包的日常用途。'),
      note('My role', '我的工作', 'Creative direction and UI/UX for TNG Wallet.', '帶領 TNG Wallet 的創意方向及 UI/UX 設計。'),
      note('Delivery', '執行', 'Worked with the CEO on marketing and coordinated commercial production.', '與行政總裁合作推廣，並統籌廣告製作。')
    ];
    find('events').notes = [
      note('Exhibitions', '展覽', 'Identity, booth design, production and installation.', '展覽形象、展位設計、製作及安裝。'),
      note('Community', '社群活動', 'In-person programmes for Hong Kong’s domestic helper community.', '為香港家庭傭工社群籌辦現場活動。'),
      note('Management', '管理', 'Budgets, attendee arrivals, check-in and on-site delivery.', '管理預算、參加者抵達、登記及現場執行。')
    ];
    const eventIndex = deck.findIndex(slide => slide.id === 'events');
    deck.splice(eventIndex + 1, 0, {
      id: 'events', key: 'events-exhibition', title: 'Singapore FinTech Festival', label: t('Event detail · From concept to installation', '活動細節 · 從概念到現場'),
      media: [asset('expo-concept', 'Booth proposal', '展位設計提案', 1103, 792), asset('expo-booth', 'Completed installation', '完成安裝的展位', 1680, 1260)],
      notes: [
        note('My role', '我的工作', 'Led expo identity and booth design.', '帶領展覽形象及展位設計。'),
        note('Production', '製作', 'Managed production through installation.', '統籌製作至現場安裝。'),
        note('Budget', '預算', 'HK$200–400K expo budgets.', '展覽預算港幣 20 萬至 40 萬元。')
      ]
    }, {
      id: 'events', key: 'events-community', title: t('TNG community events', 'TNG 社群活動'), label: t('Event detail · On-site programme delivery', '活動細節 · 現場流程管理'),
      media: [asset('tng-academy-poster', 'TNG Academy session', 'TNG Academy 課堂', 1280, 720), asset('tng-arrivals-poster', 'Attendee arrivals', '參加者抵達', 480, 848), asset('tng-check-in-poster', 'Queue and check-in', '排隊及登記', 480, 848)],
      notes: [
        note('Audience', '對象', 'Hong Kong’s domestic helper community.', '香港家庭傭工社群。'),
        note('My role', '我的工作', 'Organised and managed in-person programmes.', '籌辦及管理現場活動。'),
        note('Delivery', '現場執行', 'Arrivals, check-in and programme delivery.', '統籌抵達、登記及活動流程。')
      ]
    });
    find('business').media = [asset('playground-concepts', 'Playground design concepts', '遊樂場設計概念')];
    find('business').notes = [
      note('My role', '我的工作', 'Co-Founder & Design Manager · P&L, tenders and negotiations.', '聯合創辦人兼設計經理；管理損益、投標及合約協商。'),
      note('Delivery', '執行', 'Led designers and on-site teams from concept through construction.', '帶領設計師及現場團隊，由概念跟進至施工。'),
      note('Project scale', '項目規模', '30+ playground projects · HK$100–800K project values.', '30 多個遊樂場項目；項目金額港幣 10 萬至 80 萬元。')
    ];
    const contact = node('div', 'showcase-contact');
    contact.append(node('p', '', t('Creative direction, technical fluency and commercial ownership.', '結合創意領導、技術理解及商業管理經驗。')));
    contact.append(document.querySelector('.close-details').cloneNode(true));
    find('about').content = contact;
    const contactLinks = document.querySelector('#contact .contact-links');
    find('about').notes = contactLinks ? [{label: t('Contact · Hong Kong', '聯絡 · 香港'), content: contactLinks}]
      : [note('Connect', '聯絡', 'linkedin.com/in/bennycheung1019', 'linkedin.com/in/bennycheung1019')];
    return deck;
  }

  function projectSlides(card) {
    const title = textOf(card, 'h2, h3');
    const label = textOf(card, '.eyebrow');
    const images = [...card.querySelectorAll('.project-image img, .project-gallery-image img')].map(mediaOf);
    if (!images.length) return [];
    const description = textOf(card, '.project-copy > p:not(.eyebrow)');
    const deck = [{id: card.id, key: card.id, title, label, media: [images[0]], notes: description ? [{label: t('Overview', '項目概覽'), value: description}] : []}];
    for (let i = 1; i < images.length;) {
      const group = [images[i++]];
      if (group[0].width / group[0].height < .85) {
        while (i < images.length && group.length < 3 && images[i].width / images[i].height < .85) group.push(images[i++]);
      }
      deck.push({id: card.id, key: `${card.id}-detail-${deck.length}`, title, label: t('Project detail', '項目細節'), media: group, notes: []});
    }
    return deck;
  }

  const params = new URLSearchParams(location.search);
  const fragment = decodeURIComponent(location.hash.slice(1));
  const requestedKey = params.get('slide');
  if (chapters.length) {
    const deck = mainSlides();
    const start = document.querySelector('[data-present]');
    start?.addEventListener('click', event => { event.preventDefault(); open(deck, 0, start); });
    const screenshot = captureControl();
    screenshot.dataset.captureStart = '';
    const footer = document.querySelector('.site-contact-inner');
    const corner = node('div', 'capture-corner');
    corner.append(screenshot);
    if (footer) footer.append(corner);
    else document.querySelector('main.presentation').after(corner);
    screenshot.addEventListener('click', () => open(deck, 0, screenshot, true));
    if (params.get('present') === '1') {
      const index = deck.findIndex(slide => requestedKey ? slide.key === requestedKey : slide.id === fragment);
      open(deck, Math.max(0, index), start, params.get('capture') === '1');
    } else if (fragment && !chapters.some(chapter => chapter.id === fragment)) {
      // Preserve older homepage bookmarks to projects and films.
      const known = new Set(['work','currenc-brand','expo','tng-community','office','currenc-social','currenc-presentation','wallet','money-usa','money-europe','money-asia','press-launch','tng-retail','tng-exhibition-concepts','gift-set','brochure','enterprise','job-app','playgrounds','toy-packaging','minibus','toy-concepts','character-stationery','citybus-terminal','tng-sim','time-out-cafe','tng-taxi','tng-community-case','film','tongling']);
      if (known.has(fragment)) location.replace(`./portfolio${zh ? '-zh' : ''}.html#${fragment}`);
    }
  }
  for (const card of cards) {
    const deck = projectSlides(card);
    if (!deck.length) continue;
    const launch = node('button', 'showcase-launch', t('Present project', '展示此項目'));
    launch.type = 'button';
    launch.setAttribute('aria-label', t(`Present project: ${deck[0].title}`, `展示項目：${deck[0].title}`));
    launch.addEventListener('click', () => open(deck, 0, launch));
    const copy = card.querySelector('.project-copy');
    copy.insertBefore(launch, copy.querySelector('details'));
    if (params.get('present') === '1' && fragment === card.id) {
      const index = deck.findIndex(slide => slide.key === requestedKey);
      open(deck, Math.max(0, index), launch, params.get('capture') === '1');
    }
  }
})();
