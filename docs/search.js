const search = document.querySelector('#search');
const results = document.querySelector('#results');
function filterGuides() {
  const words = search.value.toLowerCase().trim().split(/\s+/);
  for (const video of document.querySelectorAll('.video-list')) video.hidden = Boolean(words[0]);
  const hits = new Set();
  for (const role of document.querySelectorAll('.role')) {
    const category = role.querySelector('h2').textContent.toLowerCase();
    for (const item of role.querySelectorAll('li')) {
      const text = [category, item.textContent, item.dataset.terms].join(' ').toLowerCase();
      item.hidden = !words.every(word => text.includes(word));
      if (!item.hidden) hits.add(item.querySelector('a').href);
    }
    role.hidden = !role.querySelector('li:not([hidden])');
  }
  results.textContent = !words[0] ? '' : hits.size ? hits.size + (hits.size === 1 ? ' matching guide' : ' matching guides') : 'No matches. Try “webcam”, “Bash” or “USB”.';
}
search.addEventListener('input', filterGuides);
window.addEventListener('pageshow', filterGuides);
if (location.hash === '#search') search.focus();
