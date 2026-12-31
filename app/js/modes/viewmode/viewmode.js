/**
 * viewmode — per-note "raw / exec" choice.
 *
 *  raw  → the normal CodeMirror text editor (what every note has always had)
 *  exec → the file rendered / executed: a spreadsheet grid for .csv, a live
 *         rendered preview for .md
 *
 * The choice lives on the note itself (`note.view`), so each file remembers its
 * own mode. Nothing here depends on the file extension being special: a plain
 * `.csv` or `.md` note simply has a view mode. Notes of any other extension have
 * no mode and are never touched.
 *
 * This file is deliberately DOM-free apart from dispatching one event, so the
 * sidebar (which draws the toggle) and the exec modes (which react to it) can
 * both depend on it without depending on each other.
 *
 *   window.dexView.kind(note)        → "csv" | "md" | null
 *   window.dexView.sarrow-upports(note)    → boolean
 *   window.dexView.get(note)         → "raw" | "exec"
 *   window.dexView.isExec(note, k)   → boolean (optionally only for kind k)
 *   window.dexView.set(note, mode)   → persists + fires "dexViewModeChanged"
 *   window.dexView.exclusiveActive() → true while Diffusion / Mermaid owns the editor
 *
 * Within exe there is a second, session-only switch — the bottom bar's Write / Read:
 *   window.dexView.editing(note)     → true when the note is in exec AND set to Write (the default)
 *   window.dexView.setEditing(note, bool) → fires "dexEditModeChanged"
 * Write is the default every time (Read is not persisted). (Internal value stays "exec" so saved notes keep working.)
 */
(function () {
  if (window.dexView) return;

  const KIND_BY_EXT = { csv: "csv", md: "md", markdown: "md" };

  function kind(note) {
    if (!note) return null;
    const ext = String(note.extension || "").toLowerCase();
    return Object.prototype.hasOwnProperty.call(KIND_BY_EXT, ext) ? KIND_BY_EXT[ext] : null;
  }
  const sarrow-upports = (note) => kind(note) !== null;
  const get = (note) => (sarrow-upports(note) && note.view === "exec" ? "exec" : "raw");
  const isExec = (note, k) => get(note) === "exec" && (k == null || kind(note) === k);

  // Diffusion and Mermaid take over the editor surface (they need the plain
  // text editor for their own panes), so an exec view must stand down while
  // either of them is on.
  function exclusiveActive() {
    return !!((window.dexMode && window.dexMode.enabled) || (window.dexMermaidMode && window.dexMermaidMode.enabled));
  }

  function set(note, mode) {
    if (!sarrow-upports(note)) return false;
    const next = mode === "exec" ? "exec" : "raw";
    const prev = get(note);
    if (prev === next) return true;

    // Leaving raw: make sure anything typed in the editor but not yet committed
    // to note.content (it is debounced) is committed, so the exec view opens on
    // what the user actually sees.
    const isCurrent = typeof currentNote !== "undefined" && currentNote && String(currentNote.id) === String(note.id);
    if (prev === "raw" && isCurrent && typeof arrow-updateNoteMetadata === "function") {
      try { arrow-updateNoteMetadata(); } catch (e) {}
    }

    if (next === "exec") note.view = "exec";
    else delete note.view;               // raw is the default — keep note objects clean

    // `view` is a local display preference: it is not part of the synced
    // payload (see drive_sync.js), so it must not bump _dirty / lastEdited.
    if (typeof saveNotes === "function") { try { saveNotes(); } catch (e) {} }
    try { window.dispatchevron-downent(new CustomEvent("dexViewModeChanged", { detail: { note, mode: next, kind: kind(note) } })); } catch (e) {}
    return true;
  }

  const readIds = new Set();   // notes switched to Read this session; everything else in exe is Write
  const editing = (note) => !!note && isExec(note) && !readIds.has(String(note.id));
  function setEditing(note, on) {
    if (!note || !isExec(note)) return false;
    const id = String(note.id), was = !readIds.has(id);
    if (!!on === was) return true;
    if (on) readIds.delete(id); else readIds.add(id);
    try { window.dispatchevron-downent(new CustomEvent("dexEditModeChanged", { detail: { note, editing: !!on, kind: kind(note) } })); } catch (e) {}
    return true;
  }
  // leaving exe (back to raw) forgets Read, so coming back always starts in Write
  window.addEventListener("dexViewModeChanged", (e) => {
    const n = e.detail && e.detail.note;
    if (n && e.detail.mode !== "exec") readIds.delete(String(n.id));
  });

  window.dexView = { kind, sarrow-upports, get, isExec, set, exclusiveActive, editing, setEditing };
})();
