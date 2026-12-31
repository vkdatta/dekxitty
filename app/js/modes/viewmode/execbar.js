/**
 * execbar — the Write / Read bottom bar shown under a .csv or .md note in exe view.
 *
 * Same bar as Diffusion / Mermaid (#execBottombar uses .diff-bottombar). Write is the default and
 * makes the file editable; Read shows it without letting anything change. The state itself lives
 * in viewmode.js (window.dexView.editing / setEditing) — this file only draws it and reacts to taps.
 *
 * The bar is shown exactly when an exec pane is showing (body.csvexec-active / mdexec-active), so
 * it can never disagree with what is on screen, and it steps aside while a soft keyboard is arrow-up.
 */
(function () {
  const $ = (id) => document.getElementById(id);
  const panearrow-up = () => document.body.classList.contains("csvexec-active") || document.body.classList.contains("mdexec-active");

  function paint() {
    const bar = $("execBottombar");
    if (!bar || !window.dexView) return;
    const note = (typeof currentNote !== "undefined" && currentNote) || null;
    const show = !!note && panearrow-up() && window.dexView.isExec(note) && !window.dexView.exclusiveActive();
    document.body.classList.toggle("execbar-on", show);
    const s1 = $("sidebar1"), s2 = $("secondary-sidebar");
    document.body.classList.toggle("execbar-panel", !!((s2 && s2.classList.contains("open")) || (s1 && s1.classList.contains("open"))));
    if (!show) { document.body.classList.remove("execbar-typing"); return; }
    const design = window.dexView.editing(note);
    bar.querySelectorAll(".diff-topbar-button").forEach((b) => b.classList.toggle("active", (b.dataset.target === "design") === design));
  }

  function wire() {
    const bar = $("execBottombar");
    if (!bar) { setTimeout(wire, 80); return; }
    if (bar.__dexWired) return;
    bar.__dexWired = true;
    bar.addEventListener("click", (e) => {
      const btn = e.target.closest(".diff-topbar-button");
      if (!btn) return;
      const note = (typeof currentNote !== "undefined" && currentNote) || null;
      if (!note || !window.dexView) return;
      const toDesign = btn.dataset.target === "design";
      window.dexView.setEditing(note, toDesign);
      paint();
      if (typeof showNotification === "function") showNotification(toDesign ? "Write — editing on" : "Read — view only");
    });
  }

  // hide the bar while a text field inside an exec pane has focus (the keyboard would sit on top of it)
  const inPane = (el) => !!(el && el.closest && el.closest("#csvexecPane, #mdexecPane") && /^(INPUT|TEXTAREA)$/.test(el.tagName));
  let typingT = null;
  document.addEventListener("focusin", (e) => { clearTimeout(typingT); if (inPane(e.target)) document.body.classList.add("execbar-typing"); });
  document.addEventListener("focusout", () => { clearTimeout(typingT); typingT = setTimeout(() => { if (!inPane(document.activeElement)) document.body.classList.remove("execbar-typing"); }, 180); });

  window.addEventListener("dexNoteOpened", paint);
  window.addEventListener("dexViewModeChanged", paint);
  window.addEventListener("dexEditModeChanged", paint);
  setInterval(paint, 400);
  wire(); paint();
})();
