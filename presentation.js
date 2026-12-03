const chapters = [...document.querySelectorAll('[data-chapter]')];
const header = document.querySelector('.shell-header');
const controls = document.querySelector('.deck-controls');
const progress = controls.querySelector('.deck-progress span');
const count = controls.querySelector('[data-slide-count]');
const label = controls.querySelector('[data-slide-label]');
const previous = controls.querySelector('[data-slide-prev]');
const next = controls.querySelector('[data-slide-next]');
const exit = controls.querySelector('[data-slide-exit]');
const start = document.querySelector('[data-present]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let current = -1;
let requested = null;
let scrollSettleTimer;

function syncPresentationLocation(index, presenting) {
  const url = new URL(window.location.href);
  url.hash = chapters[index].id;
  if (presenting) url.searchParams.set('present', '1');
  else url.searchParams.delete('present');
  if (url.href === window.location.href) return;
  try {
    window.history.replaceState(null, '', url);
  } catch (error) {
    // Local file previews may restrict history updates.
    if (error.name !== 'SecurityError') throw error;
  }
  syncLanguageLinks();
}

function updateChapter(index) {
  current = index;
  count.textContent = `${index + 1} / ${chapters.length}`;
  label.textContent = chapters[index].dataset.chapter;
  progress.style.width = `${(index + 1) / chapters.length * 100}%`;
  previous.disabled = index === 0;
  next.disabled = index === chapters.length - 1;
}

function scanPosition() {
  if (controls.hidden || requested !== null) return;
  const readingLine = header.getBoundingClientRect().bottom + Math.min(window.innerHeight * .2, 140);
  const index = chapters.findLastIndex(chapter => chapter.getBoundingClientRect().top <= readingLine);
  const chapterIndex = Math.max(0, index);
  if (chapterIndex !== current) {
    updateChapter(chapterIndex);
    syncPresentationLocation(chapterIndex, true);
  }
}

function requestScan() {
  window.clearTimeout(scrollSettleTimer);
  scrollSettleTimer = window.setTimeout(scanPosition, 180);
}

function goToChapter(index) {
  const chapter = chapters[index];
  if (!chapter) return;
  window.clearTimeout(scrollSettleTimer);
  const heading = chapter.querySelector('h1, h2');
  requested = index;
  updateChapter(index);
  heading.tabIndex = -1;
  heading.focus({preventScroll: true});
  const top = Math.max(0, window.scrollY + chapter.getBoundingClientRect().top - header.offsetHeight);
  window.scrollTo({top, behavior: 'instant'});
  syncPresentationLocation(index, true);
  requested = null;
}

function openPresentation(index) {
  controls.hidden = false;
  document.body.classList.add('is-presenting');
  goToChapter(index);
}

function startPresentation(event) {
  event.preventDefault();
  openPresentation(0);
}

function exitPresentation() {
  controls.hidden = true;
  document.body.classList.remove('is-presenting');
  syncPresentationLocation(current, false);
  const heading = chapters[current].querySelector('h1, h2');
  heading.tabIndex = -1;
  heading.focus({preventScroll: true});
}

start.addEventListener('click', startPresentation);
previous.addEventListener('click', () => goToChapter(current - 1));
next.addEventListener('click', () => goToChapter(current + 1));
exit.addEventListener('click', exitPresentation);
window.addEventListener('scroll', requestScan, {passive: true});
window.addEventListener('resize', requestScan);
window.addEventListener('hashchange', () => {
  if (controls.hidden) return;
  const index = chapters.findIndex(chapter => chapter.id === window.location.hash.slice(1));
  if (index !== -1) goToChapter(index);
});
document.addEventListener('keydown', event => {
  if (controls.hidden || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    exitPresentation();
    return;
  }
  if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
  const target = {
    ArrowLeft: current - 1,
    ArrowRight: current + 1,
    PageUp: current - 1,
    PageDown: current + 1
  }[event.key];
  if (target === undefined) return;
  event.preventDefault();
  goToChapter(target);
});

if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('reveal-pending');
      observer.unobserve(entry.target);
    }
  }, {rootMargin: '0px 0px -7% 0px'});

  for (const element of document.querySelectorAll('[data-reveal]')) {
    if (element.getBoundingClientRect().top < window.innerHeight) continue;
    element.classList.add('reveal-pending');
    observer.observe(element);
  }

  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    observer.disconnect();
    for (const element of document.querySelectorAll('.reveal-pending')) {
      element.classList.remove('reveal-pending');
    }
  });
}

// Preserve bookmarks to projects and films from the original homepage.
const fragment = window.location.hash.slice(1);
const archiveAnchors = new Set([
  'work', 'currenc-brand', 'expo', 'tng-community', 'office',
  'currenc-social', 'currenc-presentation', 'wallet', 'money-usa', 'money-europe',
  'money-asia', 'press-launch', 'tng-retail', 'tng-exhibition-concepts', 'gift-set',
  'brochure', 'enterprise', 'job-app', 'playgrounds', 'toy-packaging', 'minibus',
  'toy-concepts', 'character-stationery', 'citybus-terminal', 'tng-sim', 'time-out-cafe',
  'tng-taxi', 'tng-community-case', 'film', 'tongling'
]);
if (archiveAnchors.has(fragment)) {
  const archive = document.querySelector('.shell-nav a[href^="./portfolio"]');
  const destination = new URL(archive.href);
  destination.hash = fragment;
  window.location.replace(destination.href);
} else if (new URLSearchParams(window.location.search).get('present') === '1') {
  const index = chapters.findIndex(chapter => chapter.id === fragment);
  const resume = () => openPresentation(Math.max(0, index));
  if (document.readyState === 'complete') resume();
  else window.addEventListener('load', resume, {once: true});
}
