// Preserve existing bookmarks such as /user#screenshots on both hosts.
function openBookmarkedGuide() {
  const link = document.getElementById(location.hash.slice(1));
  if (link?.matches('.guide-list a[id]')) location.replace(link.href);
}
window.addEventListener('hashchange', openBookmarkedGuide);
openBookmarkedGuide();
