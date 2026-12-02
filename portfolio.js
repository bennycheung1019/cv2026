const isTraditionalChinese = document.documentElement.lang.startsWith("zh-Hant");
const toolbar = document.querySelector('[data-work-toolbar]');
const cards = [...document.querySelectorAll('.project')];

if (toolbar) {
  const filterCards = cards.filter(card => card.hasAttribute('data-category'));
  const filterButtons = [...toolbar.querySelectorAll('[data-filter]')];
  const count = toolbar.querySelector('[data-work-count]');

  function selectFilter(category) {
    let visible = 0;
    for (const card of filterCards) {
      card.hidden = category !== 'all' && !card.dataset.category.split(' ').includes(category);
      if (!card.hidden) visible += 1;
    }
    for (const button of filterButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === category));
    }
    count.textContent = isTraditionalChinese
      ? `${visible} 個項目`
      : `${visible} ${visible === 1 ? 'project' : 'projects'}`;
  }

  for (const button of filterButtons) {
    button.addEventListener('click', () => selectFilter(button.dataset.filter));
  }
  selectFilter('all');
  toolbar.hidden = false;

  for (const link of document.querySelectorAll('a[href^="#"]')) {
    const destination = document.getElementById(link.hash.slice(1));
    if (destination?.matches('.project')) {
      link.addEventListener('click', () => {
        if (destination.hidden) selectFilter('all');
      });
    }
  }
}

const viewer = document.querySelector('.image-viewer');
const viewerImage = viewer.querySelector('img');
const viewerTitle = viewer.querySelector('h2');
const viewerCaption = viewer.querySelector('[data-image-caption]');
const viewerNav = viewer.querySelector('[data-image-nav]');
let gallery = [];
let currentImage = 0;

function showImage(index) {
  currentImage = (index + gallery.length) % gallery.length;
  const { image, caption } = gallery[currentImage];
  viewerImage.src = image.currentSrc || image.src;
  viewerImage.alt = image.alt;
  viewerCaption.textContent = gallery.length > 1
    ? `${caption} (${currentImage + 1} / ${gallery.length})`
    : caption;
}

if (typeof viewer.showModal === 'function') {
  for (const card of cards) {
    const title = card.querySelector('h2, h3').textContent;
    const projectImages = [...card.querySelectorAll('.project-image img, .project-gallery-image img')];
    const projectGallery = projectImages.map(image => ({
      image,
      caption: image.parentElement.dataset.caption || image.closest('figure')?.querySelector('figcaption')?.textContent || (isTraditionalChinese ? '項目概覽' : 'Project overview')
    }));
    projectGallery.forEach(({ image, caption }, index) => {
      const button = document.createElement('button');
      button.className = 'view-image';
      button.type = 'button';
      if (index === 0 && projectGallery.length > 1) {
        button.textContent = isTraditionalChinese ? `查看圖集（${projectGallery.length}）` : `View gallery (${projectGallery.length})`;
        button.setAttribute('aria-label', isTraditionalChinese
          ? `查看圖集：${title}，${projectGallery.length} 張圖片`
          : `View gallery: ${title}, ${projectGallery.length} images`);
      } else {
        const imageLabel = index === 0 ? title : caption;
        button.textContent = isTraditionalChinese ? '查看圖片' : 'View image';
        button.setAttribute('aria-label', isTraditionalChinese ? `查看圖片：${imageLabel}` : `View image: ${imageLabel}`);
      }
      image.parentElement.appendChild(button);
      button.addEventListener('click', () => {
        gallery = projectGallery;
        viewerTitle.textContent = title;
        viewerNav.hidden = gallery.length < 2;
        showImage(index);
        viewer.showModal();
      });
    });
  }
  viewerNav.querySelector('[data-image-prev]').addEventListener('click', () => showImage(currentImage - 1));
  viewerNav.querySelector('[data-image-next]').addEventListener('click', () => showImage(currentImage + 1));
  viewer.addEventListener('keydown', event => {
    if (gallery.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    showImage(currentImage + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  viewer.addEventListener('close', () => {
    viewerImage.removeAttribute('src');
    viewerImage.alt = '';
    viewerCaption.textContent = '';
  });
}
