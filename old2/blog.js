// blogs, on a wide window: the blog list stays on the left and a post opens on the right.
//   on /blogs, clicking a post loads it into the right-hand pane (the url changes to the post's)
//   on a post's own page, the blog list is fetched and put back on its left
// on a narrow window nothing happens here: posts open as normal pages.
// it also runs each post's view counter (shown only on the vercel.app site, counted on both).
(function () {
  var WIDE = 900; // main's width in px from which the list and a post sit side by side
  var main = document.querySelector('main');
  if (!main) return;

  function wide() { return main.clientWidth >= WIDE; }
  function clean(p) { return p.replace(/\/+$/, ''); }
  function isPost(a) { return a.origin === location.origin && /^\/old2\/blogs\/.+/.test(clean(a.pathname)); }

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
    var a = document.querySelector('nav a[href="/old2/blogs"]');
    if (!a) return;
    if (on) { a.removeAttribute('aria-current'); a.classList.add('here'); }
    else { a.setAttribute('aria-current', 'page'); a.classList.remove('here'); }
    if (window.__scrollNavRefresh) window.__scrollNavRefresh();
  }
  function markActive(path) {
    Array.prototype.forEach.call(main.querySelectorAll('#blogs .posts a'), function (a) {
      var on = !!path && clean(a.pathname) === clean(path);
      a.classList.toggle('active', on);
      if (on) { a.setAttribute('aria-current', 'true'); }
      else a.removeAttribute('aria-current');
    });
  }
  function toTop() {
    window.scrollTo(0, 0);
    var b = document.querySelector('.win-body'); if (b) b.scrollTop = 0;
  }

  // ---- view counter, on the free Abacus counting api (https://abacus.jasoncameron.dev).
  // each browser counts once per post. views are counted on both live domains but the
  // number only shows on the vercel.app site (and locally, for testing).
  // local and preview builds count into a separate namespace so they don't add to the real one.
  var API = 'https://abacus.jasoncameron.dev';
  var host = location.hostname;
  var LIVE = /^((www\.)?stanleyzhou\.cv|stanleyzhou\.vercel\.app)$/.test(host);
  var NS = LIVE ? 'stanleyzhou-blog-8d31f6' : 'stanleyzhou-blog-8d31f6-dev';
  var SHOW = /\.vercel\.app$/.test(host) || host === 'localhost' || host === '127.0.0.1';
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function views(art) {
    var key = art && art.getAttribute('data-key');
    if (!key) return;
    var seen = 'sz-seen:' + key, op = store(seen) ? 'get' : 'hit';
    fetch(API + '/' + op + '/' + NS + '/' + encodeURIComponent(key))
      .then(function (r) { if (r.status === 404) return { value: 0 }; if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        if (typeof j.value !== 'number') return;
        if (op === 'hit') store(seen, '1');
        var box = art.querySelector('.views'), n = art.querySelector('.views .count');
        if (!SHOW || !box || !n) return;
        n.textContent = Math.max(0, j.value);
        box.querySelector('.unit').textContent = j.value === 1 ? ' view' : ' views';
        box.hidden = false;
      })
      .catch(function () {});
  }

  // ---- text size: big by default, with a [-] / [+] in the post's top corner, remembered for the next visit
  function sizer(art) {
    var row = art && art.querySelector('.post-back');
    if (!row || row.querySelector('.size-btn')) return;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'size-btn';
    function paint() {
      var big = art.classList.contains('big');
      btn.textContent = big ? '[-] smaller text' : '[+] bigger text';
      btn.setAttribute('aria-pressed', big ? 'true' : 'false');
    }
    if (store('sz-big') !== '0') art.classList.add('big'); // big by default
    paint();
    btn.addEventListener('click', function () {
      art.classList.toggle('big');
      store('sz-big', art.classList.contains('big') ? '1' : '0');
      paint();
    });
    row.appendChild(btn);
  }

  var reader = main.querySelector('.reader');

  // ---- on /blogs: open posts in the right-hand pane
  function open(url) {
    getDoc(url).then(function (doc) {
      var art = doc.querySelector('article.post');
      if (!art) throw new Error('no post');
      var copy = document.importNode(art, true);
      reader.replaceChildren(copy);
      views(copy); sizer(copy);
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
    if (clean(location.pathname) !== '/old2/blogs') history.pushState({ blog: 1 }, '', '/old2/blogs');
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
    if (wide()) Array.prototype.forEach.call(main.querySelectorAll('#blogs .posts a'), function (a) {
      if (isPost(a)) getDoc(a.href).catch(function () {});
    });
    return;
  }

  // ---- on a post's own page: put the blog list back on its left
  var art = main.querySelector('article.post');
  views(art); sizer(art);
  if (!art || !wide()) return;
  getDoc('/old2/blogs').then(function (doc) {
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
