// view counter for blog posts, on the free Abacus counting api (https://abacus.jasoncameron.dev).
// each browser counts once per post, and both live domains share one total.
// to use it on a post: <span data-views="some-key"></span> where the number should go.
(function () {
  var box = document.querySelector('[data-views]');
  if (!box) return;
  var key = box.getAttribute('data-views'), seen = 'sz-seen:' + key;
  // local and preview builds count separately, so they don't add to the real number
  var live = /^((www\.)?stanleyzhou\.cv|stanleyzhou\.vercel\.app)$/.test(location.hostname);
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  var op = store(seen) ? 'get' : 'hit';
  fetch('https://abacus.jasoncameron.dev/' + op + '/stanleyzhou-blog-8d31f6' + (live ? '' : '-dev') + '/' + encodeURIComponent(key))
    .then(function (r) { if (r.status === 404) return { value: 0 }; if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (j) {
      if (typeof j.value !== 'number') return;
      if (op === 'hit') store(seen, '1');
      box.textContent = ' - ' + Math.max(0, j.value) + (j.value === 1 ? ' view' : ' views');
    })
    .catch(function () {}); // no number is fine; the post reads the same without it
})();
