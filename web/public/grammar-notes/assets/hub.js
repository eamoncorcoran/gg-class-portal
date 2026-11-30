// Tells the hub how tall the notes are, so the frame grows with them (no scroll bar inside a scroll bar),
// and sends links to another lesson to the hub, which opens that lesson in its own player.
(function () {
  var last = 0;
  function tell() {
    var h = Math.ceil(document.documentElement.getBoundingClientRect().height);
    if (Math.abs(h - last) < 2) return;
    last = h;
    parent.postMessage({ source: 'gg-grammar-notes', height: h }, location.origin);
  }
  new ResizeObserver(tell).observe(document.documentElement);
  window.addEventListener('load', tell);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-lesson]');
    if (!a) return;
    e.preventDefault();
    parent.postMessage({ source: 'gg-grammar-notes', lesson: a.getAttribute('data-lesson') }, location.origin);
  });
})();
