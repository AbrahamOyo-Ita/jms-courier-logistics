/**
 * Runs before React, from the root layout. On a slow phone the page can be read, typed in and
 * pressed seconds before its code arrives. Without this, pressing a form's button in that time
 * reloads the page and loses what was typed, and typed text is replaced by the form's starting
 * value. This keeps both and hands them over once React has taken the field or form over.
 *
 * React marks an element it runs with a `__reactProps…` key. If a future version stops doing
 * that, nothing is handed over and the form is simply submitted again by the visitor.
 * Forms with an `action` (React's own form actions, plain links to a page) are left alone.
 */
export const EARLY_INPUT = `(function () {
  var MAX = 2400, typed = new Map(), sent = new Set();
  function live(el) { for (var k in el) if (k.indexOf("__reactProps") === 0) return true; return false; }
  function mark(form) {
    return [form.getAttribute("aria-label") || ""].concat([].map.call(form.elements, function (e) { return e.name || e.type; })).join("|");
  }
  // React may draw a form again instead of taking it over: the new one is then found by its fields.
  function finder(el) {
    var form = el instanceof HTMLFormElement ? el : el.form, key = form && mark(form), name = el.name;
    return function () {
      if (el.isConnected || !key) return el;
      var next = [].find.call(document.forms, function (f) { return mark(f) === key; });
      return (el === form ? next : next && name && next.elements.namedItem(name)) || el;
    };
  }
  function when(el, run) {
    var find = finder(el), n = 0, timer = setInterval(function () {
      var now = find();
      if (++n > MAX) { clearInterval(timer); run(null); }
      else if (now.isConnected && live(now)) { clearInterval(timer); setTimeout(function () { run(find()); }, 60); }
    }, 50);
  }
  function setValue(el, value) {
    var proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, value);
    // React ignores an input event whose value it has seen before.
    if (el._valueTracker) el._valueTracker.setValue(value + " ");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  addEventListener("input", function (e) {
    var el = e.target;
    if (!(el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !/^(checkbox|radio|file)$/.test(el.type)))) return;
    if (typed.has(el)) { typed.set(el, el.value); return; }
    if (live(el)) return;
    typed.set(el, el.value);
    when(el, function (now) {
      var value = typed.get(el);
      typed.delete(el);
      if (now) setValue(now, value);
    });
  }, true);
  addEventListener("submit", function (e) {
    var form = e.target, button = e.submitter;
    if (form.hasAttribute("action") || live(form)) return;
    e.preventDefault();
    if (sent.has(form)) return;
    sent.add(form);
    when(form, function (now) {
      sent.delete(form);
      // After the typed text, which is handed over in the same moment.
      if (now) setTimeout(function () {
        if (button && now.contains(button)) now.requestSubmit(button);
        else now.requestSubmit();
      }, 60);
    });
  }, true);
})();`;
