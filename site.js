const languageLinks = [...document.querySelectorAll('[data-language]')];

function syncLanguageLinks() {
  for (const link of languageLinks) {
    const target = new URL(link.href);
    target.hash = window.location.hash;
    if (document.body.classList.contains('presentation-page')) {
      target.search = window.location.search;
    }
    link.href = target.href;
  }
}

syncLanguageLinks();
window.addEventListener('hashchange', syncLanguageLinks);
