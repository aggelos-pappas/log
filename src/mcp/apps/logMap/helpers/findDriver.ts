export const FIND_DRIVER = `(function () {
  var want = new URLSearchParams(globalThis.__kitSearch || location.search).get("find") || "";
  var boxOf = function () {
    return document.querySelector('textarea[placeholder*="Search" i],input[placeholder*="Search" i],textarea[placeholder*="Ask" i],input[placeholder*="Ask" i]');
  };
  if (!want) return;
  var tries = 0;
  var opened = false;
  var tell = function (box) {
    try { parent.postMessage({ logKitFind: { want: want, box: box ? box.value : null, opened: opened, at: new Date().toISOString() } }, "*"); } catch (e) {}
  };
  var timer = setInterval(function () {
    var box = boxOf();
    if (!box && !opened) {
      var buttons = document.querySelectorAll("button");
      for (var b = 0; b < buttons.length; b++) if (/^ask log$/i.test((buttons[b].innerText || "").trim())) { buttons[b].click(); opened = true; break; }
    }
    if (box) {
      var proto = box.tagName === "TEXTAREA" ? globalThis.HTMLTextAreaElement.prototype : globalThis.HTMLInputElement.prototype;
      var set = Object.getOwnPropertyDescriptor(proto, "value").set;
      if (box.value !== want) { set.call(box, want); box.dispatchEvent(new Event("input", { bubbles: true })); }
      tell(box);
      clearInterval(timer);
    }
    if (++tries > 80) { tell(box); clearInterval(timer); }
  }, 250);
})();`;
