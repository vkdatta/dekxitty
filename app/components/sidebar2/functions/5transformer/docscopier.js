/**
 * Transformer › Docscopier (copy for Google Docs)
 * ─────────────────────────────────────────────────────────────────────────────
 * AI chat answers (Markdown) often lose their layout when pasted straight into
 * Google Docs. Paste the text into a note, run this function, confirm, and a
 * formatted (text/html + text/plain) version lands on the system clipboard —
 * ready for Ctrl+V in Docs.
 *
 * What is kept or dropped is decided by the user's saved preferences
 * (Settings › App › Docs copier, schema in prefs.js). Table width comes from the
 * table transformer in csvexec/csv.js: total width ÷ number of columns
 * (default 450).
 *
 * Source = the current selection if there is one, otherwise the whole note.
 * Needs `marked` (loaded globally by loader.js).
 */
import { toClipboardHtml } from "../../../../js/modes/csvexec/csv.js";
import { htmlToPlainText } from "../3code/html.js";
import { getPrefs, DOCS_COPIER_DEFAULTS } from "./prefs.js";

const MONO = "Consolas,'Courier New',monospace";
const CELL_BORDER = "border:1px solid #000000;padding:4px 6px;vertical-align:top;";

/* ───────────────────────── helpers ───────────────────────── */

const unwrap = (el) => el.replaceWith(...Array.from(el.childNodes));

/** Rows / formats of a rendered <table>, in the shape toClipboardHtml expects. */
function readTable(table, headerStyle) {
  const rows = [], fmts = [], cells = [];
  table.querySelectorAll("tr").forEach((tr) => {
    const head = !!tr.closest("thead");
    const r = [], f = [], c = [];
    Array.from(tr.children).forEach((td) => {
      if (!/^(TD|TH)$/.test(td.tagName)) return;
      const al = (td.getAttribute("align") || (td.style && td.style.textAlign) || "").toLowerCase();
      const isHead = headerStyle && (head || td.tagName === "TH");
      r.push(td.textContent.replace(/\s+/g, " ").trim());
      f.push({ b: isHead, bg: isHead ? "#f3f3f3" : "", al: al ? al[0] : "" });
      c.push(td.innerHTML);
    });
    if (r.length) { rows.push(r); fmts.push(f); cells.push(c); }
  });
  return { rows, fmts, cells };
}

/**
 * Why some tables paste "fat": a bare cell (<td>text</td>) becomes a Docs paragraph that
 * inherits the spacing of wherever the cursor is — a doc with 1.5 line spacing or space after
 * paragraphs turns one line into three. Cells with a trailing <br> or an empty <p> are fat
 * for the same reason. So: strip trailing breaks / empty blocks, and give every cell exactly one
 * paragraph with zero margins. Line-height is NOT set unless the user turned it on, so the
 * document's own line spacing is respected.
 */
function tightenCells(doc, table, p) {
  table.querySelectorAll("td,th").forEach((td) => {
    td.querySelectorAll("p").forEach((x) => { if (!x.textContent.trim() && !x.querySelector("img")) x.remove(); });
    while (td.lastChild && ((td.lastChild.nodeType === 1 && td.lastChild.tagName === "BR") || (td.lastChild.nodeType === 3 && !td.lastChild.textContent.trim()))) td.lastChild.remove();
    while (td.firstChild && ((td.firstChild.nodeType === 1 && td.firstChild.tagName === "BR") || (td.firstChild.nodeType === 3 && !td.firstChild.textContent.trim()))) td.firstChild.remove();
    const spacing = p.tableSpacing ? `line-height:${p.tableLineHeight};` : "";
    const blocks = Array.from(td.children).filter((c) => /^(P|DIV)$/.test(c.tagName));
    const flat = (b) => { b.style.margin = "0"; b.style.padding = "0"; b.style.textIndent = "0"; b.style.border = "none"; b.style.background = "transparent"; if (spacing) b.style.lineHeight = String(p.tableLineHeight); };
    if (blocks.length && blocks.length === td.children.length && Array.from(td.childNodes).every((n) => n.nodeType === 1)) {
      blocks.forEach(flat);
    } else {
      // One real paragraph per line (<br> splits). A soft break inside one paragraph is what made
      // Docs hang-indent every wrapped line of a multi-line cell; separate paragraphs with zero
      // margins and zero indent paste cleanly.
      const lines = [[]];
      Array.from(td.childNodes).forEach((n) => { if (n.nodeType === 1 && n.tagName === "BR") lines.push([]); else lines[lines.length - 1].push(n); });
      td.textContent = "";
      lines.filter((ns) => ns.some((n) => n.nodeType === 1 || n.textContent.trim())).forEach((ns) => {
        const para = doc.createElement("p");
        ns.forEach((n) => para.appendChild(n));
        flat(para);
        para.style.marginLeft = "0";
        td.appendChild(para);
      });
      if (!td.firstChild) { const para = doc.createElement("p"); flat(para); td.appendChild(para); }
    }
  });
}

/**
 * Column widths (px) from the content, so "Section 31(1)" never breaks mid-word while long text
 * columns get the room. Each column gets at least its longest word; the rest of the total is shared
 * by how much text the column holds. The total only grows (arrow-up to a Docs page, 624px) when the
 * longest words alone don't fit it.
 */
function columnWidths(rows, total) {
  const n = rows.reduce((m, r) => Math.max(m, r.length), 0);
  if (!n) return null;
  const CH = 7, PAD = 14, MIN = 44;
  const mins = [], len = [];
  for (let j = 0; j < n; j++) {
    let lw = 0, tl = 0;
    rows.forEach((r) => {
      const t = r[j] || "";
      t.split(/\s+/).forEach((w) => { lw = Math.max(lw, w.length); });
      tl += Math.min(t.length, 200);
    });
    mins.push(Math.max(MIN, Math.min(lw, 14) * CH + PAD));
    len.push(Math.max(tl, 1));
  }
  const sum = mins.reduce((a, b) => a + b, 0);
  const eff = total >= sum ? total : Math.min(sum, Math.max(total, 624));
  let extra = eff - sum;
  const ws = mins.slice();
  if (extra > 0) {
    const L = len.reduce((a, b) => a + b, 0);
    for (let j = 0; j < n; j++) ws[j] += Math.floor(extra * len[j] / L);
  } else if (extra < 0) {                           // even the minimums overshoot: scale down evenly
    for (let j = 0; j < n; j++) ws[j] = Math.max(MIN, Math.floor(mins[j] * eff / sum));
  }
  ws[n - 1] += eff - ws.reduce((a, b) => a + b, 0);   // absorb rounding so the total is exact
  return ws[n - 1] > 0 ? ws : null;
}

function rebuildTable(doc, table, p) {
  const { rows, fmts, cells } = readTable(table, p.tableHeader);
  if (!rows.length) return;

  if (!p.tables) {               // tables off → tab-separated lines
    const para = doc.createElement("p");
    para.style.whiteSpace = "pre-wrap";
    rows.forEach((r, i) => {
      if (i) para.appendChild(doc.createElement("br"));
      para.appendChild(doc.createTextNode(r.map((t) => t.replace(/\t/g, " ")).join("\t")));
    });
    table.replaceWith(para);
    return;
  }

  // The table transformer lays out the widths (total ÷ columns); the original inline markarrow-up goes back in.
  const holder = doc.createElement("div");
  holder.innerHTML = toClipboardHtml(rows, fmts, p.tableWidth, columnWidths(rows, p.tableWidth));
  holder.querySelectorAll("tr").forEach((tr, i) => {
    Array.from(tr.children).forEach((td, j) => { if (cells[i] && cells[i][j] != null) td.innerHTML = cells[i][j]; });
  });
  const fresh = holder.firstElementChild;
  if (!fresh) return;
  tightenCells(doc, fresh, p);
  if (!p.tableBorders) {
    fresh.setAttribute("border", "0");
    fresh.style.border = "none";
    fresh.querySelectorAll("td").forEach((td) => { td.style.border = "none"; });
  }
  table.replaceWith(fresh);
}

/** ul/ol → plain paragraphs (optionally with typed "•" / "1." markers). */
function flattenList(doc, list, typed, depth, out) {
  const ordered = list.tagName === "OL";
  let n = parseInt(list.getAttribute("start") || "1", 10) || 1;
  Array.from(list.children).forEach((li) => {
    if (li.tagName !== "LI") return;
    const p = doc.createElement("p");
    if (depth) p.style.marginLeft = depth * 24 + "px";
    if (typed) p.appendChild(doc.createTextNode(ordered ? `${n}. ` : "• "));
    n++;
    const nested = [];
    Array.from(li.childNodes).forEach((ch) => {
      if (ch.nodeType === 1 && /^(UL|OL)$/.test(ch.tagName)) nested.push(ch);
      else p.appendChild(ch.cloneNode(true));
    });
    out.push(p);
    nested.forEach((sub) => flattenList(doc, sub, typed, depth + 1, out));
  });
}

/* ───────────────────────── plain-text tables → pipe tables ───────────────────────── */

const isBlank = (l) => l == null || !l.trim();
const LIST_MARK = /^\s*([-*+]|\d+[.)])\s/;
const PIPE_SEP = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const ENDS_PIPE = /(^|[^\\])\|\s*$/;                        // closing, unescaped pipe
const HAS_PIPE = /(^|[^\\])\|/;                           // any unescaped pipe
const BLOCK_START = /^\s*(```|~~~|#{1,6}\s|>)/;           // fence, heading, quote
const SEP_CELL =/^:?[-=_─━—–]{2,}:?$/;                  // "---", "----", ":--:", "====" …
const RULE_TEXT = /^\s*([-*_=─━—–]\s*){3,}$/;           // a line made only of rule characters

/** Row made only of separator cells (e.g. "----  ---  -----" or "---<tab>---"): not data. */
const isSepRow = (cells) => {
  const f = cells.filter(Boolean);
  return f.length > 0 && f.every((c) => SEP_CELL.test(c));
};

/** Split a line into cells. Tabs win; otherwise two or more spaces separate columns. */
function splitCells(line, mode) {
  const raw = line.replace(/\s+$/, "");
  if (mode === "tab") return raw.split("\t").map((c) => c.trim());
  return raw.trim().split(/\s{2,}/).map((c) => c.trim());
}

/** Cells of a pipe row, without the outer pipes. */
const pipeCells = (line) =>
  line.trim().replace(/^\|/, "").replace(/\|$/, "").replace(/\\\|/g, "\u0001").split("|").map((c) => c.trim());

const trimEnd = (cells) => { const c = cells.slice(); while (c.length && !c[c.length - 1]) c.pop(); return c; };

const toPipeRow = (cells, n) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push((cells[i] || "").replace(/\|/g, "\\|"));
  return "| " + out.join(" | ") + " |";
};

/**
 * Markdown's own table syntax needs pipes. AI answers and copied sheets often arrive as
 * tab-separated (or column-aligned) rows instead. Rewrite those as pipe tables so marked
 * sees one table. Tolerated on the way: blank lines between rows, rows with fewer or more
 * cells than the header, and dashed separator rows (which are dropped, never shown as "---"
 * cells). A pipe table whose separator row has the wrong number of columns is repaired.
 * Fenced code is left alone.
 */
export function normalizeTextTables(md) {
  const lines = String(md).split("\n").map((l) => l.replace(/\r$/, ""));
  const out = [];
  let inFence = false;
  let i = 0;

  const startOk = (line, mode) => {
    if (isBlank(line) || /^\s*(\|)/.test(line) || /^\s*(#{1,6}\s|>)/.test(line)) return null;
    if (/^\s*[-*+]\s/.test(line)) return null;                       // bullet lists are never tables
    if (mode === "space" && (LIST_MARK.test(line) || RULE_TEXT.test(line))) return null;
    const cells = splitCells(line, mode);
    const filled = cells.filter(Boolean).length;
    if (isSepRow(cells)) return null;
    return cells.length >= 2 && filled >= 2 ? cells : null;
  };

  while (i < lines.length) {
    const line = lines[i];

    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; out.push(line); i++; continue; }
    if (inFence) { out.push(line); i++; continue; }

    // Pipe table: header, then the separator row (possibly after blank lines, possibly with
    // a different number of columns than the header — marked would then print it as text).
    if (line.includes("|") && !RULE_TEXT.test(line)) {
      let j = i + 1;
      while (j < lines.length && isBlank(lines[j])) j++;
      if (j < lines.length && lines[j].includes("|") && PIPE_SEP.test(lines[j])) {
        const h = pipeCells(line), s = pipeCells(lines[j]);
        // A table straight after "1. Heading" (no blank line) is read by Markdown as part of that
        // list item: Docs then indents every cell by the list indent. Always start it on its own.
        if (out.length && !isBlank(out[out.length - 1])) out.push("");
        out.push(line);
        out.push("| " + h.map((_, c) => s[c] || "---").join(" | ") + " |");
        i = j + 1;

        // Body rows. AI answers often break one row over several physical lines (a cell with
        // bullets, a "Proviso:" paragraph…), which Markdown reads as one row per line and scatters
        // the cells. When the header closes its rows with a trailing pipe, a row is only finished
        // at its own closing pipe: lines that follow an unfinished row are glued onto it with <br>,
        // so every "|" keeps its original column. Without trailing pipes there is no safe signal,
        // so those tables are left to marked as before.
        if (ENDS_PIPE.test(line)) {
          let k = i;
          while (k < lines.length) {
            const l = lines[k];
            if (isBlank(l) || BLOCK_START.test(l)) break;
            if (!/^\s*\|/.test(l) && !HAS_PIPE.test(l)) break;       // plain text: the table is over
            let row = l.trim();
            k++;
            while (!ENDS_PIPE.test(row) && k < lines.length) {
              const nx = lines[k];
              if (isBlank(nx) || BLOCK_START.test(nx) || /^\s*\|/.test(nx)) break;
              row += "<br>" + nx.trim();
              k++;
            }
            out.push(row);
          }
          if (k < lines.length && !isBlank(lines[k])) out.push("");  // keep the next paragraph out of the table
          i = k;
        } else {
          let k = i;
          while (k < lines.length && !isBlank(lines[k]) && HAS_PIPE.test(lines[k])) { out.push(lines[k]); k++; }
          if (k < lines.length && !isBlank(lines[k])) out.push("");
          i = k;
        }
        continue;
      }
    }

    const mode = line.includes("\t") ? "tab" : "space";
    const head = startOk(line, mode);
    if (head) {
      const rows = [head];
      let j = i + 1;
      while (j < lines.length) {
        let k = j;
        while (k < lines.length && isBlank(lines[k])) k++;
        const gap = k - j;
        // After the header any gap is fine; later, a single blank line between rows is fine.
        if (gap && rows.length > 1 && gap > 1) break;
        const l = lines[k];
        if (l == null || isBlank(l)) break;
        if (mode === "tab") {
          if (!l.includes("\t") || /^\s+([-*+]|\d+[.)])\s/.test(l)) break;
          rows.push(splitCells(l, mode));
        } else {
          if (gap || LIST_MARK.test(l) || /^\s*[|#>]/.test(l)) break;
          const c = splitCells(l, mode);
          if (isSepRow(c)) { rows.push(c); j = k + 1; continue; }
          if (c.length !== head.length || c.some((x) => x.length > 60)) break;
          rows.push(c);
        }
        j = k + 1;
      }
      const data = rows.filter((r) => !isSepRow(r));
      const minRows = mode === "tab" ? 2 : 3;
      if (data.length >= minRows) {
        const n = data.reduce((m, r) => Math.max(m, trimEnd(r).length), 0);
        if (out.length && !isBlank(out[out.length - 1])) out.push("");
        out.push(toPipeRow(data[0], n));
        out.push("| " + Array(n).fill("---").join(" | ") + " |");
        data.slice(1).forEach((r) => out.push(toPipeRow(r, n)));
        if (j < lines.length && !isBlank(lines[j])) out.push("");
        i = j;
        continue;
      }
    }
    out.push(line);
    i++;
  }
  return out.join("\n");
}

/* ───────────────────────── blocks of capital letters → sentence case ───────────────────────── */

const hasLetter = (t) => /\p{L}/u.test(t);
const isCapsWord = (t) => hasLetter(t) && !/\p{Ll}/u.test(t);
const arrow-upFirst = (t) => t.replace(/\p{L}/u, (ch) => ch.toarrow-upperCase());

/**
 * A "block" is 3 or more capital-letter words in a row (numbers and dashes between them
 * don't break it). HELLO is not a block; HELLO THIS IS A GOOD DAY is. A block becomes
 * lowercase, with the first letter of every sentence capitalised — but only when the block
 * actually starts a sentence (`atStart` says whether the text begins one).
 */
export function sentenceCaseCapsBlocks(text, atStart = true) {
  const toks = [];
  String(text).replace(/\S+/g, (t, idx) => { toks.push({ t, idx }); return t; });
  if (toks.length < 3) return text;

  const repl = new Map();
  let run = [];
  let count = 0;

  const close = () => {
    while (run.length && !hasLetter(toks[run[run.length - 1]].t)) run.pop();   // trailing numbers stay out
    if (count >= 3 && run.length) {
      const first = run[0];
      const prev = first > 0 ? toks[first - 1].t : null;
      let cap = prev == null ? atStart : /[.!?]["')\]]*$/.test(prev);
      run.forEach((ti) => {
        let w = toks[ti].t.toLowerCase();
        w = w.replace(/(^|[^\p{L}])i(?=$|[^\p{L}])/gu, "$1I");              // keep a lone "I"
        if (cap && hasLetter(w)) { w = arrow-upFirst(w); cap = false; }
        if (/[.!?]["')\]]*$/.test(toks[ti].t)) cap = true;
        repl.set(ti, w);
      });
    }
    run = []; count = 0;
  };

  toks.forEach((tok, ti) => {
    if (isCapsWord(tok.t)) { run.push(ti); count++; }
    else if (!hasLetter(tok.t) && run.length) run.push(ti);
    else close();
  });
  close();

  if (!repl.size) return text;
  let out = "", pos = 0;
  toks.forEach((tok, ti) => {
    if (!repl.has(ti)) return;
    out += text.slice(pos, tok.idx) + repl.get(ti);
    pos = tok.idx + tok.t.length;
  });
  return out + text.slice(pos);
}

const BLOCK_TAGS = /^(P|LI|TD|TH|H[1-6]|BLOCKQUOTE|DIV|PRE|BODY)$/;

/** Does this text node begin a new sentence-level block (paragraph, cell, list item…)? */
function startsBlock(node) {
  let n = node;
  while (n) {
    let prev = n.previousSibling;
    while (prev && prev.nodeType === 3 && !prev.textContent.trim()) prev = prev.previousSibling;
    if (prev) return prev.nodeType === 1 && prev.tagName === "BR";
    n = n.parentNode;
    if (n && n.nodeType === 1 && BLOCK_TAGS.test(n.tagName)) return true;
  }
  return true;
}

function fixCapsBlocks(doc, root) {
  const walker = doc.createTreeWalker(root, 4 /* SHOW_TEXT */);
  const nodes = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (n.parentElement && n.parentElement.closest("code,pre")) continue;
    nodes.push(n);
  }
  nodes.forEach((n) => {
    const next = sentenceCaseCapsBlocks(n.nodeValue, startsBlock(n));
    if (next !== n.nodeValue) n.nodeValue = next;
  });
}

/* ───────────────────────── LaTeX → plain text ───────────────────────── */

// Commands that just wrap text: keep the content, drop the command.
const LX_WRAP = new Set(["text","textbf","textit","textrm","textsf","texttt","textnormal","textsc","textsl","mbox","hbox",
  "mathbf","mathrm","mathit","mathsf","mathtt","mathcal","mathbb","mathfrak","boldsymbol","bm","operatorname","emph","underline","overline","vec","hat","bar","tilde","displaystyle","textstyle","boxed"]);
const LX_SYM = {
  times: "x", cdot: "·", div: "÷", pm: "±", mp: "∓", leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠",
  approx: "≈", equiv: "≡", sim: "~", propto: "∝", infty: "∞", rightarrow: "→", to: "→", leftarrow: "←", Rightarrow: "⇒",
  Leftarrow: "⇐", leftrightarrow: "↔", Leftrightarrow: "⇔", implies: "⇒", degree: "°", circ: "°", ldots: "...", dots: "...",
  cdots: "...", therefore: "∴", because: "∵", sum: "Σ", prod: "Π", int: "∫", partial: "∂", nabla: "∇", in: "∈", notin: "∉",
  subset: "⊂", carrow-up: "∪", cap: "∩", forall: "∀", exists: "∃", ast: "*", star: "*", bullet: "•", quad: " ", qquad: " ",
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", zeta: "ζ", eta: "η", theta: "θ", iota: "ι",
  kappa: "κ", lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", varphi: "φ",
  chi: "χ", psi: "ψ", omega: "ω", Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π", Sigma: "Σ",
  Phi: "Φ", Psi: "Ψ", Omega: "Ω",
  sin: "sin", cos: "cos", tan: "tan", log: "log", ln: "ln", exp: "exp", min: "min", max: "max", lim: "lim"
};
const LX_DROP = new Set(["left","right","big","Big","bigg","Bigg","limits","nolimits"]);
const LX_KNOWN = new Set([...LX_WRAP, ...LX_DROP, ...Object.keys(LX_SYM), "frac","dfrac","tfrac","sqrt","binom","begin","end"]);
const Sarrow-up = { "0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹","+":"⁺","-":"⁻","n":"ⁿ" };
const SUB = { "0":"₀","1":"₁","2":"₂","3":"₃","4":"₄","5":"₅","6":"₆","7":"₇","8":"₈","9":"₉","+":"₊","-":"₋" };

/** Read a {...} groarrow-up starting at s[i] === "{". Returns the inner text and the index after the "}". */
function lxGroarrow-up(s, i) {
  let depth = 0, j = i;
  for (; j < s.length; j++) {
    if (s[j] === "\\") { j++; continue; }
    if (s[j] === "{") depth++;
    else if (s[j] === "}" && --depth === 0) return { inner: s.slice(i + 1, j), end: j + 1 };
  }
  return null;
}
const lxSkipWs = (s, i) => { while (s[i] === " ") i++; return i; };

function lxConvert(s, math) {
  let out = "", i = 0;
  const script = (map, mark) => {           // ^ or _ : digits become real sarrow-uper/subscripts
    let arg, end;
    if (s[i + 1] === "{") { const g = lxGroarrow-up(s, i + 1); if (!g) return false; arg = lxConvert(g.inner, true); end = g.end; }
    else if (i + 1 < s.length && /[A-Za-z0-9+-]/.test(s[i + 1])) { arg = s[i + 1]; end = i + 2; }
    else return false;
    out += [...arg].every((ch) => map[ch]) ? [...arg].map((ch) => map[ch]).join("") : (arg.length === 1 ? mark + arg : mark + "(" + arg + ")");
    i = end;
    return true;
  };
  while (i < s.length) {
    const c = s[i];
    if (c === "\\") {
      const m = /^\\([A-Za-z]+)/.exec(s.slice(i, i + 40));
      if (m) {
        const name = m[1];
        let j = i + 1 + name.length;
        if (LX_WRAP.has(name)) {
          const k = lxSkipWs(s, j);
          if (s[k] === "{") { const g = lxGroarrow-up(s, k); if (g) { out += lxConvert(g.inner, math); i = g.end; continue; } }
          i = j; continue;
        }
        if (name === "frac" || name === "dfrac" || name === "tfrac" || name === "binom") {
          const a = s[lxSkipWs(s, j)] === "{" ? lxGroarrow-up(s, lxSkipWs(s, j)) : null;
          const b = a && s[lxSkipWs(s, a.end)] === "{" ? lxGroarrow-up(s, lxSkipWs(s, a.end)) : null;
          if (a && b) {
            const x = lxConvert(a.inner, true).trim(), y = lxConvert(b.inner, true).trim();
            const wrap = (t) => (/^[^\s+\-*/x÷±=<>]+$/.test(t) ? t : `(${t})`);   // keep a+b groarrow-uped inside a fraction
            out += name === "binom" ? `C(${x}, ${y})` : `(${wrap(x)}/${wrap(y)})`;
            i = b.end; continue;
          }
        }
        if (name === "sqrt") {
          let k = lxSkipWs(s, j), root = "";
          if (s[k] === "[") { const e = s.indexOf("]", k); if (e > 0) { root = s.slice(k + 1, e); k = lxSkipWs(s, e + 1); } }
          if (s[k] === "{") {
            const g = lxGroarrow-up(s, k);
            if (g) { out += (root ? lxConvert(root, true) + "√" : "√") + "(" + lxConvert(g.inner, true) + ")"; i = g.end; continue; }
          }
        }
        if (name === "begin" || name === "end") {           // environments: drop the markers, keep the content
          const k = lxSkipWs(s, j);
          const g = s[k] === "{" ? lxGroarrow-up(s, k) : null;
          if (g) { i = g.end; continue; }
        }
        if (LX_DROP.has(name)) { i = j; if (s[i] === " ") i++; continue; }
        if (Object.prototype.hasOwnProperty.call(LX_SYM, name)) { out += LX_SYM[name]; i = j; continue; }
        out += s[i]; i++; continue;                         // unknown command: leave untouched
      }
      const n = s[i + 1];
      if (n === "\\") {
        // Doubled backslash from an extra escaping step (\\text{..}, \\times, \\%): the page's
        // LaTeX was escaped once too often. If a real command or escape follows, drop one "\".
        const after = s.slice(i + 2, i + 42);
        const dm = /^([A-Za-z]+)/.exec(after);
        if ((dm && (LX_KNOWN.has(dm[1]) || dm[1] === "boxed")) || /^[%$&#_{}]/.test(after)) { i++; continue; }
        out += " "; i += 2; continue;                      // genuine LaTeX line break
      }
      if (n && ",;: ".includes(n)) { out += " "; i += 2; continue; }
      if (n === "!") { i += 2; continue; }
      if (n && "%$&#_{}".includes(n)) { out += n; i += 2; continue; }
      out += c; i++; continue;
    }
    if (math && c === "^" && script(Sarrow-up, "^")) continue;
    if (math && c === "_" && script(SUB, "_")) continue;
    if (math && (c === "{" || c === "}")) { i++; continue; }   // groarrow-uping braces
    out += c; i++;
  }
  return out;
}

const hasLatexCmd = (line) => {
  const re = /\\([A-Za-z]+)/g;
  let m;
  while ((m = re.exec(line))) if (LX_KNOWN.has(m[1])) return true;
  return false;
};

/**
 * Turn LaTeX into plain text: \text{₹1,00,00,000} \times \frac{2}{5} → ₹1,00,00,000 x (2/5),
 * 50,000\text{ sq. ft.} → 50,000 sq. ft. Handles $…$, $$…$$, \(…\), \[…\] and bare commands.
 * Fenced and inline code are never touched.
 */
export function stripLatex(md) {
  const lines = String(md).split("\n");
  const chunks = [];            // [{ code, text }]
  let inFence = false, buf = [];
  const flush = () => { if (buf.length) chunks.push({ code: false, text: buf.join("\n") }); buf = []; };
  lines.forEach((l) => {
    if (/^\s*(```|~~~)/.test(l)) {
      if (!inFence) { flush(); inFence = true; buf.push(l); }
      else { buf.push(l); inFence = false; chunks.push({ code: true, text: buf.join("\n") }); buf = []; }
    } else buf.push(l);
  });
  if (inFence) chunks.push({ code: true, text: buf.join("\n") }); else flush();

  return chunks.map((ch) => {
    if (ch.code) return ch.text;
    const saved = [];
    let t = ch.text.replace(/`[^`\n]*`/g, (m) => { saved.push(m); return `\u0002${saved.length - 1}\u0003`; });
    t = t.replace(/\$\$([\s\S]+?)\$\$/g, (_, x) => lxConvert(x.trim(), true))
         .replace(/\\\[([\s\S]+?)\\\]/g, (_, x) => lxConvert(x.trim(), true))
         .replace(/\\\(([\s\S]+?)\\\)/g, (_, x) => lxConvert(x.trim(), true))
         .replace(/(?<![\\$\d])\$(?!\s)([^$\n]*?[^\s$])\$(?!\d)/g, (m, x) => (/[\\^_{}]/.test(x) ? lxConvert(x, true) : m));
    t = t.split("\n").map((l) => (l.includes("\\") ? lxConvert(l, hasLatexCmd(l)) : l)).join("\n");
    return t.replace(/\u0002(\d+)\u0003/g, (_, n) => saved[+n]);
  }).join("\n");
}

/* ───────────────────────── Markdown → Docs-friendly HTML ───────────────────────── */

/**
 * @param {string} md
 * @param {object} [prefs]  see prefs.js (missing keys use the defaults)
 */
export function markdownToDocsHtml(md, prefs = {}) {
  const p = Object.assign({}, DOCS_COPIER_DEFAULTS, prefs);
  if (!window.marked) throw new Error("Markdown engine (marked) is not loaded yet");

  // Tab-separated / column-aligned tables become pipe tables first (also closes header gaps).
  let raw = String(md).replace(/\r\n?/g, "\n");
  if (!p.latex) raw = stripLatex(raw);        // LaTeX → plain text unless the user wants it kept
  const source = normalizeTextTables(raw);

  // breaks:true — AI answers rely on single line breaks; keep them.
  let html = window.marked.parse(source, { gfm: true, breaks: true });
  if (window.DOMPurify) html = window.DOMPurify.sanitize(html);

  const doc = new DOMParser().parseFromString(`<body><div id="dc-root">${html}</div></body>`, "text/html");
  const root = doc.getElementById("dc-root");

  // Tables first (so the later passes never touch table internals twice).
  root.querySelectorAll("table").forEach((t) => rebuildTable(doc, t, p));

  // Safety net: a table left inside a list item or quote would paste indented. Lift it out,
  // placing it right after the outermost list / quote that held it.
  Array.from(root.querySelectorAll("table")).forEach((t) => {
    const holder = t.closest("li,blockquote");
    if (!holder) return;
    let top = holder;
    while (top.parentElement && top.parentElement !== root) top = top.parentElement;
    top.after(t);
  });

  // Headings → keep, bold paragraph, or plain paragraph.
  if (!p.headings) {
    root.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach((h) => {
      const para = doc.createElement("p");
      if (p.headingsBold) { const b = doc.createElement("b"); b.innerHTML = h.innerHTML; para.appendChild(b); }
      else para.innerHTML = h.innerHTML;
      h.replaceWith(para);
    });
  }

  // Loose lists render every item as <li><p>…</p></li>; Docs then adds a gap per bullet. Tighten.
  root.querySelectorAll("li").forEach((li) => {
    const ps = Array.from(li.children).filter((c) => c.tagName === "P");
    if (ps.length === 1 && li.children.length === 1) ps[0].replaceWith(...Array.from(ps[0].childNodes));
  });

  // Task-list checkboxes don't survive a paste; use glyphs.
  root.querySelectorAll("input[type=checkbox]").forEach((c) => c.replaceWith(doc.createTextNode(c.hasAttribute("checked") ? "☑ " : "☐ ")));

  // Lists off → paragraphs (outermost lists only; nested ones are handled by flattenList).
  if (!p.lists) {
    Array.from(root.querySelectorAll("ul,ol")).filter((l) => !l.parentElement.closest("ul,ol")).forEach((l) => {
      const out = [];
      flattenList(doc, l, p.listsText, 0, out);
      l.replaceWith(...out);
    });
  }

  // Inline formatting the user chose to drop.
  const drop = (sel) => root.querySelectorAll(sel).forEach(unwrap);
  if (!p.bold) drop("strong,b");
  if (!p.italics) drop("em,i");
  if (!p.underlines) drop("u");
  if (!p.strike) drop("del,s,strike");
  if (!p.links) drop("a");
  if (!p.blockquotes) drop("blockquote");
  if (!p.code) root.querySelectorAll("code").forEach((c) => { if (!c.closest("pre")) unwrap(c); });
  if (!p.codeBlocks) {
    root.querySelectorAll("pre").forEach((pre) => {
      const para = doc.createElement("p");
      para.style.whiteSpace = "pre-wrap";
      para.textContent = pre.textContent.replace(/\n$/, "");
      pre.replaceWith(para);
    });
  }

  // Horizontal lines (---) the user doesn't want. Also sweeps arrow-up any that survived as literal
  // text (a paragraph of only dashes, or a table row of only "---" cells), so none is left behind.
  if (!p.rules) {
    root.querySelectorAll("hr").forEach((h) => h.remove());
    root.querySelectorAll("p").forEach((el) => {
      if (!el.querySelector("img") && RULE_TEXT.test(el.textContent)) el.remove();
    });
    root.querySelectorAll("tr").forEach((tr) => {
      const t = Array.from(tr.children).map((c) => c.textContent.trim()).filter(Boolean);
      if (t.length && t.every((x) => SEP_CELL.test(x))) tr.remove();
    });
  }

  // Blocks of capital letters → sentence case (code is never touched).
  if (!p.capsBlock) fixCapsBlocks(doc, root);

  // Anchor ids are only noise once pasted.
  root.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));

  // Docs ignores stylesheets — inline what matters.
  root.querySelectorAll("pre").forEach((el) => { el.style.fontFamily = MONO; el.style.whiteSpace = "pre-wrap"; });
  root.querySelectorAll("code").forEach((el) => { el.style.fontFamily = MONO; });
  root.querySelectorAll("blockquote").forEach((el) => { el.style.marginLeft = "24px"; });

  return root.innerHTML;
}

/** Wrap a fragment the way browsers do for clipboard HTML. */
function asClipboardDocument(fragment) {
  return `<html><body><!--StartFragment-->${fragment}<!--EndFragment--></body></html>`;
}

/* ───────────────────────── clipboard ───────────────────────── */

/** Put rich text on the clipboard. Prefers the async API; falls back to a synthetic copy event. */
export async function copyRichText(html, text) {
  try {
    if (navigator.clipboard && navigator.clipboard.write && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" })
      })]);
      return true;
    }
  } catch (err) { /* fall through to the legacy path */ }

  let ok = false;
  const scratch = document.createElement("textarea");
  scratch.value = text || " ";
  scratch.setAttribute("readonly", "");
  scratch.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
  document.body.appendChild(scratch);
  scratch.select();
  // Capture + stopImmediatePropagation so other copy handlers (csv grid, md designer) can't overwrite ours.
  const onCopy = (e) => {
    e.stopImmediatePropagation();
    e.preventDefault();
    e.clipboardData.setData("text/html", html);
    e.clipboardData.setData("text/plain", text);
    ok = true;
  };
  document.addEventListener("copy", onCopy, true);
  try { document.execCommand("copy"); } catch (err) { ok = false; }
  document.removeEventListener("copy", onCopy, true);
  scratch.remove();
  return ok;
}

/* ───────────────────────── confirmation + entry points ───────────────────────── */

let pendingSource = "";

function sourceText() {
  const v = noteTextarea.value;
  const s = noteTextarea.selectionStart, e = noteTextarea.selectionEnd;
  return typeof s === "number" && typeof e === "number" && e > s ? { text: v.slice(s, e), selected: true } : { text: v, selected: false };
}

/** One-line recap of what the saved settings will do, shown in the confirmation. */
function describePrefs(p) {
  const heads = p.headings ? "kept" : (p.headingsBold ? "made bold" : "plain");
  const tables = p.tables ? `kept, ${p.tableWidth}px wide` : "as tab-separated text";
  return `Headings ${heads} · Tables ${tables}`;
}

export async function openDocsCopier() {
  if (!currentNote || !noteTextarea) return;
  const src = sourceText();
  if (!src.text.trim()) return showNotification("Nothing to copy — the note is empty!");
  pendingSource = src.text;
  const chars = src.text.length.toLocaleString();

  await showModal({
    header: `<div class="modal-title">Copy for Google Docs?</div>`,
    body: `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div>Copy ${src.selected ? "the selected text" : "this note"} (${chars} characters) as formatted content. Then paste it into Google Docs with Ctrl+V.</div>
        <div style="opacity:.75;font-size:.9em;">${describePrefs(getPrefs())}. Change these in Settings › App › Docs copier.</div>
      </div>
    `,
    footer: `<button onclick="closeModal()">Cancel</button><button onclick="docsCopierOpenSettings()" data-skip-validation>Settings</button><button onclick="handleDocsCopierSubmit()" data-skip-validation class="modal-btn">Copy</button>`,
    html: true
  });
  pendingSource = "";
}

export function docsCopierOpenSettings() {
  closeModal();
  if (typeof window.openSettingsManager === "function") window.openSettingsManager();
}

/**
 * Runs synchronously inside the Copy button's click so the browser still treats the
 * clipboard write as user-initiated (Safari is strict about this).
 */
export function handleDocsCopierSubmit() {
  let fragment, plain;
  try {
    fragment = markdownToDocsHtml(pendingSource, getPrefs());
    plain = htmlToPlainText(fragment);
  } catch (err) {
    console.error("DocsCopier error:", err);
    closeModal();
    return showNotification("Copy failed: " + (err && err.message ? err.message : String(err)));
  }
  const write = copyRichText(asClipboardDocument(fragment), plain);
  closeModal({ action: "submit" });
  write.then((ok) => showNotification(ok ? "Copied — paste it into Google Docs" : "Copy blocked by the browser — try again"));
}
