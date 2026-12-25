/* Adds the JRZ Games home button and favicon to game pages. Add data-pos="left" to the script tag to put the button bottom-left, or "mid-left" for halfway up the left edge. */
(function () {
  var me = document.currentScript;
  if (!document.querySelector('link[rel="icon"]')) {
    var ic = document.createElement("link");
    ic.rel = "icon"; ic.type = "image/svg+xml"; ic.href = "/jrz.svg";
    document.head.appendChild(ic);
  }
  var css = document.createElement("style");
  css.textContent =
    ".jrzhome{position:fixed;right:14px;bottom:14px;z-index:2147483647;width:46px;height:46px;border-radius:14px;" +
    "display:block;box-shadow:0 4px 14px rgba(20,10,40,.35);transition:transform .12s;opacity:.92}" +
    ".jrzhome.left,.jrzhome.mid-left{right:auto;left:14px}.jrzhome.mid-left{bottom:calc(50% - 23px)}" +
    ".jrzhome:hover{transform:scale(1.08);opacity:1}.jrzhome:focus-visible{outline:3px solid #ffc83d;outline-offset:3px}" +
    ".jrzhome img{width:100%;height:100%;display:block}" +
    "@media print{.jrzhome{display:none!important}}";
  document.head.appendChild(css);
  function add() {
    var a = document.createElement("a");
    a.className = "jrzhome" + (me && /^(left|mid-left)$/.test(me.dataset.pos) ? " " + me.dataset.pos : "");
    a.href = "/"; a.title = "More games at JRZ Games"; a.setAttribute("aria-label", "JRZ Games home");
    a.innerHTML = '<img src="/jrz.svg" alt="">';
    document.body.appendChild(a);
  }
  if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
})();
