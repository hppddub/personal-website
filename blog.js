// blogs, on a wide window: the blog list stays on the left and a post opens on the right.
//   on /blogs, clicking a post loads it into the right-hand pane (the url changes to the post's)
//   on a post's own page, the blog list is fetched and put back on its left
// on a narrow window nothing happens here: posts open as normal pages.
(function () {
  var WIDE = 900; // main's width in px from which the list and a post sit side by side
  var main = document.querySelector('main');
  if (!main) return;

  function wide() { return main.clientWidth >= WIDE; }
  function clean(p) { return p.replace(/\/+$/, ''); }
  function isPost(a) { return a.origin === location.origin && /^\/blogs\/.+/.test(clean(a.pathname)); }

  var docs = {};
  function getDoc(url) {
    var k = clean(new URL(url, location.href).pathname);
    if (!docs[k]) docs[k] = fetch(k + '/', { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (t) { return new DOMParser().parseFromString(t, 'text/html'); })
      .catch(function (e) { delete docs[k]; throw e; });
    return docs[k];
  }

  // the window's title bar shows where you are, like on every other page
  function setWinTitle(path) {
    var t = document.querySelector('.win-title');
    if (t) t.textContent = '~/' + (clean(path).split('/').pop() || 'about');
  }
  // while a post is open, "blogs" stays lit in the tabs but the arrow keys and
  // scrolling past the end stop jumping to the next section, so you can read
  function reading(on) {
    var a = document.querySelector('nav a[href="/blogs"]');
    if (!a) return;
    if (on) { a.removeAttribute('aria-current'); a.classList.add('here'); }
    else { a.setAttribute('aria-current', 'page'); a.classList.remove('here'); }
    if (window.__scrollNavRefresh) window.__scrollNavRefresh();
  }
  function markActive(path) {
    Array.prototype.forEach.call(main.querySelectorAll('#blogs details.posts a'), function (a) {
      var on = !!path && clean(a.pathname) === clean(path);
      a.classList.toggle('active', on);
      if (on) { a.setAttribute('aria-current', 'true'); a.closest('details').open = true; }
      else a.removeAttribute('aria-current');
    });
  }
  function toTop() {
    window.scrollTo(0, 0);
    var b = document.querySelector('.win-body'); if (b) b.scrollTop = 0;
  }

  var reader = main.querySelector('.reader');

  // ---- on /blogs: open posts in the right-hand pane
  function open(url) {
    getDoc(url).then(function (doc) {
      var art = doc.querySelector('article.post');
      if (!art) throw new Error('no post');
      reader.replaceChildren(document.importNode(art, true));
      main.classList.add('open');
      var path = new URL(url, location.href).pathname;
      if (clean(location.pathname) !== clean(path)) history.pushState({ blog: 1 }, '', path);
      document.title = doc.title;
      setWinTitle(path); markActive(path); reading(true); toTop();
    }).catch(function () { location.href = url; });
  }
  function close() {
    main.classList.remove('open');
    reader.replaceChildren();
    if (clean(location.pathname) !== '/blogs') history.pushState({ blog: 1 }, '', '/blogs');
    document.title = 'stanley zhou | blogs';
    setWinTitle('/blogs'); markActive(''); reading(false);
  }

  if (reader) {
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target) return;
      if (a.closest('.post-back') && main.classList.contains('open')) { e.preventDefault(); close(); return; }
      if (isPost(a) && a.closest('#blogs') && wide()) { e.preventDefault(); open(a.href); }
    });
    // warm the posts so the first click is instant
    if (wide()) Array.prototype.forEach.call(main.querySelectorAll('#blogs details.posts a'), function (a) {
      if (isPost(a)) getDoc(a.href).catch(function () {});
    });
    return;
  }

  // ---- on a post's own page: put the blog list back on its left
  var art = main.querySelector('article.post');
  if (!art || !wide()) return;
  getDoc('/blogs').then(function (doc) {
    var list = doc.querySelector('section#blogs');
    if (!list) return;
    var pane = document.createElement('div');
    pane.className = 'reader';
    main.insertBefore(document.importNode(list, true), art);
    main.insertBefore(pane, art);
    pane.appendChild(art);
    main.classList.add('blog-split', 'open');
    markActive(location.pathname);
  }).catch(function () {});
})();
