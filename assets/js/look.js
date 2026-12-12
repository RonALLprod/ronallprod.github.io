(() => {
const D = document, img = D.querySelector('#cimg'), scene = D.querySelector('.scene');
if (!scene) return;
const bg = D.createElement('div'); bg.className = 'flat-bg'; scene.appendChild(bg);
const set = () => { if (img && img.src) bg.style.backgroundImage = `url("${img.currentSrc || img.src}")`; };
if (img) img.addEventListener('load', set);
set();
})();
