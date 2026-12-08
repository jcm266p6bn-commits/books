/* ==========================================================================
   Calculational Mathematics Textbook — Shared Viewer Engine (book-engine.js)
   Classic <script> (IIFE) exposing window.BookEngine for file:// & GitHub Pages
   Features:
     - Multi-language external chapter loader (content/ja/*.ja.js, content/en/*.en.js)
       with in-page JA | EN toggle preserving scroll anchor & open drawer
     - Single I18N dictionary (ja / en) with language-independent logic keys
     - Recursive-descent Native MathML Core parser (\{ \} separation, NBSP mtext,
       \dfrac displaystyle, Unicode math alphabets, .mml-unknown fallback)
     - Dedicated \infer[label]{premise}{conclusion} layout
     - Balanced bracket scanner for @ID[note], @ID{label}, @ref:ID
     - Full-document DAG check + proof self-ref + 3-color DFS indirect cycles
     - Multi-calc continuous step practice mode per proof-block
     - Table-of-contents drawer (h2/h3 with live active section highlight)
     - Global Hide-Hints toggle (corner brackets + endnotes) with tap-to-peek
     - navigator.language auto-detection + Paper / Sepia / Ink theme persistence
   ========================================================================== */
(function (global) {
  "use strict";

  /* ------------------------------------------------------------------------
     1. I18N Dictionary (Single Source for All UI Text & Punctuation)
     ------------------------------------------------------------------------ */
  const I18N = {
    ja: {
      langCode: "ja",
      langLabel: "日本語",
      langShort: "JA",
      themes: { paper: "紙", sepia: "セピア", ink: "墨" },
      tocBtn: "目次",
      drawerTitleToc: "目次",
      hideHints: "ヒント隠し",
      hintPeekTitle: "クリックでヒントを表示／隠す",
      hintMaskedCue: "···",
      showIds: "ID表示",
      dagOk: (n) => `DAG 正常 (${n})`,
      dagOkWithPreview: (n, p) => `DAG 正常 (${n} · 予告 ${p})`,
      dagErr: (e) => `DAG エラー (${e})`,
      proofLabel: "証明",
      kinds: {
        axiom: "公理",
        rule: "原始規則",
        def: "定義公理",
        sugar: "構文略記",
        derived: "導出規則",
        theorem: "定理",
        meta: "メタ定理"
      },
      emptyDeps: {
        axiom: "体系の公理（前提なし）",
        rule: "原始推論規則（前提なし）",
        def: "原始記号からの定義公理（前提なし）",
        sugar: "構文略記・構文糖衣（前提なし）",
        meta: "前提の記録なし（付録参照）",
        derived: "前提の記録なし",
        theorem: "前提の記録なし"
      },
      sourceKinds: {
        decl: "宣言",
        proof: "証明",
        body: "本文"
      },
      formatNote: (s) => `（${s}）`,
      endnoteDash: "—— ",
      drawerMeta: (sec, id, ext) =>
        ext ? `(${ext} / ${id})` : (sec ? `(${sec}節 / ${id})` : `(${id})`),
      drawerTitleRef: "参照リファレンス",
      drawerTitleDag: "DAG 依存検証レポート",
      drawerBack: "← 戻る",
      drawerClose: "閉じる",
      drawerJump: "本文の位置へ移動",
      drawerDepsHeading: "前提とする法則",
      drawerUsedByHeading: "この法則を参照している項目",
      drawerNoUsedBy: "この章内での参照なし",
      drawerMissing: (id) => `未定義の参照 ID です: ${id}`,
      practiceToggle: "ステップ演習",
      practiceExit: "演習を終了",
      practiceHint: "次のヒント",
      practiceStep: "次の式",
      practiceAll: "すべて表示",
      practiceReset: "最初に戻す",
      practiceCounter: (cur, max) => `ステップ ${cur} / ${max}`,
      dagStats: {
        decls: "宣言数",
        edges: "依存エッジ",
        errors: "エラー件数",
        previews: "本文の予告参照"
      },
      dagSections: {
        undefined: "未定義の参照",
        forward: "前方依存エラー（未出の法則に依存）",
        cycles: "循環依存エラー",
        previews: "本文・非依存参照での予告言及（エラー外）",
        none: "該当なし"
      },
      dagSelfCycle: (id) => `${id} → ${id}（証明内の自己参照）`,
      dagIndirectCycle: (path) => `${path.join(" → ")}（間接循環）`,
      dagForwardItem: (from, to, kindLabel) => `${from}（${kindLabel}） → ${to}`,
      dagUndefItem: (where, id) => `${where}: @${id}`,
      dagPreviewItem: (where, id) => `${where} → ${id}`
    },
    en: {
      langCode: "en",
      langLabel: "English",
      langShort: "EN",
      themes: { paper: "Paper", sepia: "Sepia", ink: "Ink" },
      tocBtn: "Contents",
      drawerTitleToc: "Contents",
      hideHints: "Hide Hints",
      hintPeekTitle: "Click to reveal / hide hint",
      hintMaskedCue: "···",
      showIds: "Show IDs",
      dagOk: (n) => `DAG OK (${n})`,
      dagOkWithPreview: (n, p) => `DAG OK (${n} · ${p} ${p === 1 ? "preview" : "previews"})`,
      dagErr: (e) => `DAG Errors (${e})`,
      proofLabel: "Proof",
      kinds: {
        axiom: "Axiom",
        rule: "Primitive Rule",
        def: "Definition",
        sugar: "Syntax Sugar",
        derived: "Derived Rule",
        theorem: "Theorem",
        meta: "Meta-Theorem"
      },
      emptyDeps: {
        axiom: "Axiom of the system (no premises)",
        rule: "Primitive inference rule (no premises)",
        def: "Definitional axiom from primitives (no premises)",
        sugar: "Syntactic abbreviation (no premises)",
        meta: "No recorded premises (see Appendix)",
        derived: "No recorded premises",
        theorem: "No recorded premises"
      },
      sourceKinds: {
        decl: "declaration",
        proof: "proof",
        body: "prose"
      },
      formatNote: (s) => ` (${s})`,
      endnoteDash: "— ",
      drawerMeta: (sec, id, ext) =>
        ext ? `(${ext} / ${id})` : (sec ? `(§${sec} / ${id})` : `(${id})`),
      drawerTitleRef: "Reference",
      drawerTitleDag: "DAG Verification Report",
      drawerBack: "← Back",
      drawerClose: "Close",
      drawerJump: "Jump to location",
      drawerDepsHeading: "Depends on",
      drawerUsedByHeading: "Referenced by",
      drawerNoUsedBy: "Not referenced in this chapter",
      drawerMissing: (id) => `Undefined reference ID: ${id}`,
      practiceToggle: "Step Practice",
      practiceExit: "Exit Practice",
      practiceHint: "Next Hint",
      practiceStep: "Next Step",
      practiceAll: "Show All",
      practiceReset: "Reset",
      practiceCounter: (cur, max) => `Step ${cur} / ${max}`,
      dagStats: {
        decls: "Declarations",
        edges: "Dependency Edges",
        errors: "Errors",
        previews: "Forward Previews"
      },
      dagSections: {
        undefined: "Undefined References",
        forward: "Forward Dependency Errors",
        cycles: "Cyclic Dependency Errors",
        previews: "Forward Previews in Prose / @ref (non-error)",
        none: "None"
      },
      dagSelfCycle: (id) => `${id} → ${id} (self-reference in proof)`,
      dagIndirectCycle: (path) => `${path.join(" → ")} (indirect cycle)`,
      dagForwardItem: (from, to, kindLabel) => `${from} (${kindLabel}) → ${to}`,
      dagUndefItem: (where, id) => `${where}: @${id}`,
      dagPreviewItem: (where, id) => `${where} → ${id}`
    }
  };

  function normalizeLang(lang) {
    const code = String(lang || "ja").toLowerCase();
    return code.startsWith("en") ? "en" : "ja";
  }

  function getLangPack(lang) {
    return I18N[normalizeLang(lang)] || I18N.ja;
  }

  /* ------------------------------------------------------------------------
     1.5 External Chapter & Registry Store (content/ja/*.ja.js, content/en/*.en.js)
     ------------------------------------------------------------------------ */
  const registeredChapters = Object.create(null);
  const registeredRegistries = Object.create(null);

  function registerChapter(lang, content) {
    const code = normalizeLang(lang);
    registeredChapters[code] = Array.isArray(content) ? content.join("\n") : String(content || "");
  }

  function registerRegistry(lang, map) {
    const code = normalizeLang(lang);
    registeredRegistries[code] = Object.assign(registeredRegistries[code] || Object.create(null), map || {});
  }

  /* ------------------------------------------------------------------------
     2. Low-level Utilities & Balanced Bracket Scanner
     ------------------------------------------------------------------------ */
  function escHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function readBalanced(str, startIdx, openCh, closeCh) {
    if (str[startIdx] !== openCh) return null;
    let depth = 0;
    let i = startIdx;
    while (i < str.length) {
      const ch = str[i];
      if (ch === "\\" && i + 1 < str.length) {
        i += 2;
        continue;
      }
      if (ch === openCh) depth++;
      else if (ch === closeCh) {
        depth--;
        if (depth === 0) {
          return {
            content: str.slice(startIdx + 1, i),
            end: i + 1
          };
        }
      }
      i++;
    }
    return null;
  }

  /* ------------------------------------------------------------------------
     3. Recursive-Descent Native MathML Core Parser (texToMathML)
     ------------------------------------------------------------------------ */
  const TEX_SYMBOLS = {
    equiv: "≡",
    nequiv: "≢",
    Leftrightarrow: "⇔",
    iff: "⟺",
    Rightarrow: "⇒",
    implies: "⟹",
    Leftarrow: "⇐",
    to: "→",
    rightarrow: "→",
    leftarrow: "←",
    leftrightarrow: "↔",
    mapsto: "↦",
    lor: "∨",
    vee: "∨",
    land: "∧",
    wedge: "∧",
    neg: "¬",
    lnot: "¬",
    bot: "⊥",
    top: "⊤",
    vdash: "⊢",
    dashv: "⊣",
    models: "⊨",
    triangleq: "≜",
    forall: "∀",
    exists: "∃",
    times: "×",
    cdot: "·",
    circ: "∘",
    oplus: "⊕",
    otimes: "⊗",
    pm: "±",
    mp: "∓",
    in: "∈",
    notin: "∉",
    ni: "∋",
    subseteq: "⊆",
    supseteq: "⊇",
    subset: "⊂",
    supset: "⊃",
    sqsubseteq: "⊑",
    sqsupseteq: "⊒",
    sqcap: "⊓",
    sqcup: "⊔",
    cap: "∩",
    cup: "∪",
    bigcap: "⋂",
    bigcup: "⋃",
    setminus: "∖",
    backslash: "\\",
    emptyset: "∅",
    varnothing: "∅",
    le: "≤",
    leq: "≤",
    ge: "≥",
    geq: "≥",
    neq: "≠",
    ne: "≠",
    sim: "∼",
    approx: "≈",
    cong: "≅",
    mid: "∣",
    parallel: "∥",
    dots: "…",
    ldots: "…",
    cdots: "⋯",
    vdots: "⋮",
    ddots: "⋱",
    langle: "⟨",
    rangle: "⟩",
    llbracket: "⟦",
    rrbracket: "⟧",
    lfloor: "⌊",
    rfloor: "⌋",
    lceil: "⌈",
    rceil: "⌉",
    vert: "|",
    Vert: "‖",
    Gamma: "Γ",
    Delta: "Δ",
    Theta: "Θ",
    Lambda: "Λ",
    Xi: "Ξ",
    Pi: "Π",
    Sigma: "Σ",
    Upsilon: "Υ",
    Phi: "Φ",
    Psi: "Ψ",
    Omega: "Ω",
    alpha: "α",
    beta: "β",
    gamma: "γ",
    delta: "δ",
    epsilon: "ϵ",
    varepsilon: "ε",
    zeta: "ζ",
    eta: "η",
    theta: "θ",
    vartheta: "ϑ",
    iota: "ι",
    kappa: "κ",
    lambda: "λ",
    mu: "μ",
    nu: "ν",
    xi: "ξ",
    pi: "π",
    rho: "ρ",
    sigma: "σ",
    tau: "τ",
    upsilon: "υ",
    phi: "ϕ",
    varphi: "φ",
    chi: "χ",
    psi: "ψ",
    omega: "ω",
    infty: "∞",
    partial: "∂",
    nabla: "∇",
    prime: "′",
    star: "⋆"
  };

  const IDENT_SYMBOLS = new Set([
    "bot", "top", "emptyset", "varnothing", "infty",
    "Gamma", "Delta", "Theta", "Lambda", "Xi", "Pi", "Sigma", "Upsilon", "Phi", "Psi", "Omega",
    "alpha", "beta", "gamma", "delta", "epsilon", "varepsilon", "zeta", "eta",
    "theta", "vartheta", "iota", "kappa", "lambda", "mu", "nu", "xi", "pi",
    "rho", "sigma", "tau", "upsilon", "phi", "varphi", "chi", "psi", "omega"
  ]);

  const NOT_COMBO = {
    equiv: "≢",
    "=": "≠",
    in: "∉",
    subseteq: "⊈",
    subset: "⊄",
    sqsubseteq: "⋢",
    sim: "≁",
    approx: "≉",
    vdash: "⊬",
    models: "⊭"
  };

  const TEX_SPACES = {
    qquad: "2em",
    quad: "1em",
    ";": "0.278em",
    ":": "0.222em",
    ",": "0.167em",
    "!": "-0.167em",
    " ": "0.25em"
  };

  const MATH_CAL = {
    A: "𝒜", B: "ℬ", C: "𝒞", D: "𝒟", E: "ℰ", F: "ℱ", G: "𝒢", H: "ℋ", I: "ℐ",
    J: "𝒥", K: "𝒦", L: "ℒ", M: "ℳ", N: "𝒩", O: "𝒪", P: "𝒫", Q: "𝒬", R: "ℛ",
    S: "𝒮", T: "𝒯", U: "𝒰", V: "𝒱", W: "𝒲", X: "𝒳", Y: "𝒴", Z: "𝒵"
  };

  const MATH_BB = {
    A: "𝔸", B: "𝔹", C: "ℂ", D: "𝔻", E: "𝔼", F: "𝔽", G: "𝔾", H: "ℍ", I: "𝕀",
    J: "𝕁", K: "𝕂", L: "𝕃", M: "𝕄", N: "ℕ", O: "𝕆", P: "ℙ", Q: "ℚ", R: "ℝ",
    S: "𝕊", T: "𝕋", U: "𝕌", V: "𝕍", W: "𝕎", X: "𝕏", Y: "𝕐", Z: "ℤ"
  };

  function mapAlphabet(text, table) {
    let out = "";
    for (const ch of text) {
      out += table[ch] || ch;
    }
    return out;
  }

  function preserveEdgeSpaces(s) {
    return s
      .replace(/^ +/, (m) => "\u00A0".repeat(m.length))
      .replace(/ +$/, (m) => "\u00A0".repeat(m.length));
  }

  function tokenizeTex(src) {
    const tokens = [];
    let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }
      if (ch === "{") {
        tokens.push({ type: "lbrace" });
        i++;
        continue;
      }
      if (ch === "}") {
        tokens.push({ type: "rbrace" });
        i++;
        continue;
      }
      if (ch === "^" || ch === "_") {
        tokens.push({ type: "script", val: ch });
        i++;
        continue;
      }
      if (ch === ":" && src[i + 1] === "=") {
        tokens.push({ type: "op", val: ":=" });
        i += 2;
        continue;
      }
      if (ch === "\\") {
        if (i + 1 >= src.length) {
          i++;
          continue;
        }
        const next = src[i + 1];
        if (next === "{" || next === "}") {
          tokens.push({ type: "op", val: next });
          i += 2;
          continue;
        }
        if (TEX_SPACES[next]) {
          tokens.push({ type: "space", width: TEX_SPACES[next] });
          i += 2;
          continue;
        }
        if (/[a-zA-Z]/.test(next)) {
          let j = i + 1;
          while (j < src.length && /[a-zA-Z]/.test(src[j])) j++;
          const cmd = src.slice(i + 1, j);
          i = j;

          if (TEX_SPACES[cmd]) {
            tokens.push({ type: "space", width: TEX_SPACES[cmd] });
            continue;
          }
          if (cmd === "left" || cmd === "right" || cmd === "big" || cmd === "Big" || cmd === "bigl" || cmd === "bigr") {
            continue;
          }
          if (cmd === "text" || cmd === "textrm" || cmd === "mathrm" || cmd === "mathcal" || cmd === "mathbb" || cmd === "mathbf") {
            while (i < src.length && /\s/.test(src[i])) i++;
            const grp = readBalanced(src, i, "{", "}");
            if (grp) {
              tokens.push({ type: cmd === "text" || cmd === "textrm" ? "text" : "font", cmd, val: grp.content });
              i = grp.end;
            } else {
              tokens.push({ type: "unknown", val: "\\" + cmd });
            }
            continue;
          }
          if (cmd === "not") {
            while (i < src.length && /\s/.test(src[i])) i++;
            if (src[i] === "\\") {
              let k = i + 1;
              while (k < src.length && /[a-zA-Z]/.test(src[k])) k++;
              const target = src.slice(i + 1, k);
              if (NOT_COMBO[target]) {
                tokens.push({ type: "op", val: NOT_COMBO[target] });
                i = k;
                continue;
              }
            } else if (NOT_COMBO[src[i]]) {
              tokens.push({ type: "op", val: NOT_COMBO[src[i]] });
              i++;
              continue;
            }
            tokens.push({ type: "op", val: "¬" });
            continue;
          }
          if (cmd === "frac" || cmd === "dfrac" || cmd === "vec" || cmd === "tilde" || cmd === "bar" || cmd === "overline" || cmd === "underline" || cmd === "hat") {
            tokens.push({ type: "macro", cmd });
            continue;
          }
          if (TEX_SYMBOLS[cmd]) {
            tokens.push({
              type: IDENT_SYMBOLS.has(cmd) ? "ident" : "op",
              val: TEX_SYMBOLS[cmd],
              upright: IDENT_SYMBOLS.has(cmd)
            });
            continue;
          }
          tokens.push({ type: "unknown", val: "\\" + cmd });
          continue;
        }
        tokens.push({ type: "op", val: next });
        i += 2;
        continue;
      }
      if (/[0-9]/.test(ch)) {
        let j = i;
        while (j < src.length && /[0-9]/.test(src[j])) j++;
        tokens.push({ type: "num", val: src.slice(i, j) });
        i = j;
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        tokens.push({ type: "ident", val: ch });
        i++;
        continue;
      }
      tokens.push({ type: "op", val: ch });
      i++;
    }
    return tokens;
  }

  function texToMathMLInner(tex) {
    const tokens = tokenizeTex(tex);
    let pos = 0;

    function parseSequence(stopOnRbrace) {
      const items = [];
      while (pos < tokens.length) {
        if (stopOnRbrace && tokens[pos].type === "rbrace") {
          pos++;
          break;
        }
        items.push(parseScripted());
      }
      return items.length === 1 ? items[0] : `<mrow>${items.join("")}</mrow>`;
    }

    function parseScripted() {
      let base = parseAtom();
      let sub = null;
      let sup = null;
      while (pos < tokens.length && tokens[pos].type === "script") {
        const kind = tokens[pos++].val;
        const arg = parseAtom();
        if (kind === "_") sub = arg;
        else sup = arg;
      }
      if (sub !== null && sup !== null) return `<msubsup>${base}${sub}${sup}</msubsup>`;
      if (sub !== null) return `<msub>${base}${sub}</msub>`;
      if (sup !== null) return `<msup>${base}${sup}</msup>`;
      return base;
    }

    function parseAtom() {
      if (pos >= tokens.length) return "<mrow></mrow>";
      const t = tokens[pos++];

      if (t.type === "lbrace") return parseSequence(true);
      if (t.type === "rbrace") return "";
      if (t.type === "space") return `<mspace width="${t.width}"/>`;
      if (t.type === "num") return `<mn>${escHtml(t.val)}</mn>`;
      if (t.type === "ident") {
        return t.upright
          ? `<mi mathvariant="normal">${escHtml(t.val)}</mi>`
          : `<mi>${escHtml(t.val)}</mi>`;
      }
      if (t.type === "op") {
        const extra = t.val === "." ? ' lspace="0.06em" rspace="0.06em"' : "";
        return `<mo${extra}>${escHtml(t.val)}</mo>`;
      }
      if (t.type === "text") {
        return `<mtext>${escHtml(preserveEdgeSpaces(t.val))}</mtext>`;
      }
      if (t.type === "font") {
        if (t.cmd === "mathcal") return `<mi mathvariant="normal">${escHtml(mapAlphabet(t.val, MATH_CAL))}</mi>`;
        if (t.cmd === "mathbb") return `<mi mathvariant="normal">${escHtml(mapAlphabet(t.val, MATH_BB))}</mi>`;
        if (t.cmd === "mathrm") return `<mi mathvariant="normal">${escHtml(t.val)}</mi>`;
        if (t.cmd === "mathbf") return `<mi style="font-weight:700" mathvariant="normal">${escHtml(t.val)}</mi>`;
        return `<mi>${escHtml(t.val)}</mi>`;
      }
      if (t.type === "macro") {
        if (t.cmd === "frac" || t.cmd === "dfrac") {
          const num = parseAtom();
          const den = parseAtom();
          if (t.cmd === "dfrac") {
            return `<mfrac><mrow displaystyle="true">${num}</mrow><mrow displaystyle="true">${den}</mrow></mfrac>`;
          }
          return `<mfrac>${num}${den}</mfrac>`;
        }
        if (t.cmd === "vec") return `<mover accent="true">${parseAtom()}<mo>→</mo></mover>`;
        if (t.cmd === "tilde") return `<mover accent="true">${parseAtom()}<mo>~</mo></mover>`;
        if (t.cmd === "bar" || t.cmd === "overline") return `<mover accent="true">${parseAtom()}<mo>¯</mo></mover>`;
        if (t.cmd === "hat") return `<mover accent="true">${parseAtom()}<mo>^</mo></mover>`;
        if (t.cmd === "underline") return `<munder accentunder="true">${parseAtom()}<mo>_</mo></munder>`;
      }
      return `<mtext class="mml-unknown">${escHtml(t.val || "")}</mtext>`;
    }

    return parseSequence(false);
  }

  function renderMath(tex, displayMode) {
    const inner = texToMathMLInner(tex.trim());
    const disp = displayMode ? ' display="block"' : "";
    return `<math xmlns="http://www.w3.org/1998/Math/MathML"${disp}>${inner}</math>`;
  }

  /* Dedicated \infer[label]{premise}{conclusion} Display Renderer */
  function parseInferBlocks(tex) {
    const rules = [];
    let i = 0;
    while (i < tex.length) {
      while (i < tex.length && /\s/.test(tex[i])) i++;
      if (i >= tex.length) break;
      const spMatch = tex.slice(i).match(/^\\(?:qquad|quad)(?![a-zA-Z])|^\\[;:, ]/);
      if (spMatch) {
        i += spMatch[0].length;
        continue;
      }
      if (tex.startsWith("\\infer", i) && !/[a-zA-Z]/.test(tex[i + 6] || "")) {
        i += 6;
        while (i < tex.length && /\s/.test(tex[i])) i++;
        let label = null;
        if (tex[i] === "[") {
          const opt = readBalanced(tex, i, "[", "]");
          if (!opt) return null;
          label = opt.content.trim();
          i = opt.end;
          while (i < tex.length && /\s/.test(tex[i])) i++;
        }
        const prem = readBalanced(tex, i, "{", "}");
        if (!prem) return null;
        i = prem.end;
        while (i < tex.length && /\s/.test(tex[i])) i++;
        const conc = readBalanced(tex, i, "{", "}");
        if (!conc) return null;
        i = conc.end;
        rules.push({ label, prem: prem.content.trim(), conc: conc.content.trim() });
        continue;
      }
      return null;
    }
    return rules.length > 0 ? rules : null;
  }

  function renderDisplayMath(tex) {
    const trimmed = tex.trim();
    if (trimmed.includes("\\infer")) {
      const rules = parseInferBlocks(trimmed);
      if (rules) {
        const html = rules.map((r) => {
          const labelHtml = r.label ? `<span class="infer-label">${escHtml(r.label)}</span>` : "";
          return `<span class="infer-wrap"><span class="infer-rule"><span class="infer-prem">${renderMath(r.prem, false)}</span><span class="infer-conc">${renderMath(r.conc, false)}</span></span>${labelHtml}</span>`;
        }).join("");
        return `<div class="infer-row">${html}</div>`;
      }
    }
    return `<div class="math-display">${renderMath(trimmed, true)}</div>`;
  }

  /* ------------------------------------------------------------------------
     4. DSL Block Parser
     ------------------------------------------------------------------------ */
  function parseAttrs(attrStr) {
    const res = { id: null, name: null, uses: [] };
    if (!attrStr) return res;
    const idM = attrStr.match(/#([A-Za-z0-9._-]+)/);
    if (idM) res.id = idM[1];
    const nameM = attrStr.match(/name="((?:\\"|[^"])*)"/);
    if (nameM) res.name = nameM[1].replace(/\\"/g, '"');
    const usesM = attrStr.match(/uses="([^"]*)"/);
    if (usesM) {
      res.uses = usesM[1].split(",").map((s) => s.trim()).filter(Boolean);
    }
    return res;
  }

  function parseCalcLines(raw) {
    const lines = raw.split(/\r?\n/);
    const steps = [];
    let currentHint = null;

    function flushHint() {
      if (currentHint) {
        steps.push(currentHint);
        currentHint = null;
      }
    }

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line.trim()) continue;

      const contM = line.match(/^\s*\|\s?(.*)$/);
      if (contM && currentHint) {
        currentHint.lines.push(contM[1].trim());
        continue;
      }

      const stepM = line.match(/^\s*(<=>|=>|<=|=|\\sqsubseteq|\\sqsupseteq|\\subseteq|\\supseteq|\\equiv)\s*\|\s?(.*)$/);
      if (stepM) {
        flushHint();
        currentHint = {
          type: "step",
          op: stepM[1],
          lines: [stepM[2].trim()]
        };
        continue;
      }

      flushHint();
      let expr = line.trim();
      let endnote = null;
      const dashIdx = expr.indexOf(" -- ");
      if (dashIdx !== -1) {
        endnote = expr.slice(dashIdx + 4).trim();
        expr = expr.slice(0, dashIdx).trim();
      }
      steps.push({ type: "expr", expr, endnote });
    }
    flushHint();
    return steps;
  }

  function parseBlocks(markdown, ctx) {
    const lines = markdown.split(/\r?\n/);
    const nodes = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) {
        i++;
        continue;
      }
      if (/^---+\s*$/.test(line)) {
        nodes.push({ type: "hr" });
        i++;
        continue;
      }
      const hM = line.match(/^(#{1,4})\s+(.*)$/);
      if (hM) {
        const level = hM[1].length;
        const text = hM[2].trim();
        if (level === 2) {
          const secM = text.match(/^(\d+\.\d+)/);
          if (secM && ctx) ctx.currentSec = secM[1];
        }
        nodes.push({ type: "heading", level, text });
        i++;
        continue;
      }
      const divM = line.match(/^:::(axiom|rule|def|sugar|derived|theorem|meta|proof)\s*(?:\{(.*)\})?\s*$/);
      if (divM) {
        const kind = divM[1];
        const attrs = parseAttrs(divM[2] || "");
        const bodyLines = [];
        i++;
        let depth = 1;
        while (i < lines.length) {
          if (/^:::(axiom|rule|def|sugar|derived|theorem|meta|proof)\b/.test(lines[i])) {
            depth++;
          } else if (/^:::\s*$/.test(lines[i])) {
            depth--;
            if (depth === 0) {
              i++;
              break;
            }
          }
          bodyLines.push(lines[i]);
          i++;
        }
        const rawBody = bodyLines.join("\n");
        const children = parseBlocks(rawBody, ctx);
        nodes.push({
          type: kind === "proof" ? "proof" : "decl",
          kind,
          id: attrs.id,
          name: attrs.name,
          uses: attrs.uses,
          sec: ctx ? ctx.currentSec : "",
          rawBody,
          children
        });
        continue;
      }
      const fenceM = line.match(/^```([A-Za-z0-9_-]*)\s*$/);
      if (fenceM) {
        const lang = fenceM[1].trim();
        const codeLines = [];
        i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) {
          codeLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) i++;
        const rawCode = codeLines.join("\n");
        if (lang === "calc") {
          nodes.push({ type: "calc", raw: rawCode, items: parseCalcLines(rawCode) });
        } else {
          nodes.push({ type: "code", lang, raw: rawCode });
        }
        continue;
      }
      if (/^\s*\$\$/.test(line)) {
        const trimmed = line.trim();
        if (trimmed.length > 4 && trimmed.endsWith("$$")) {
          nodes.push({ type: "math", tex: trimmed.slice(2, -2).trim() });
          i++;
          continue;
        }
        const mathLines = [trimmed.slice(2)];
        i++;
        while (i < lines.length) {
          const cur = lines[i].trim();
          if (cur.endsWith("$$")) {
            mathLines.push(cur.slice(0, -2));
            i++;
            break;
          }
          mathLines.push(lines[i]);
          i++;
        }
        nodes.push({ type: "math", tex: mathLines.join("\n").trim() });
        continue;
      }
      if (/^\s*>\s?/.test(line)) {
        const qLines = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          qLines.push(lines[i].replace(/^\s*>\s?/, ""));
          i++;
        }
        const rawQ = qLines.join("\n");
        nodes.push({ type: "blockquote", raw: rawQ, children: parseBlocks(rawQ, ctx) });
        continue;
      }
      if (line.trim().startsWith("|") && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
        const header = splitTableRow(line);
        const aligns = splitTableRow(lines[i + 1]).map((cell) => {
          const c = cell.trim();
          if (c.startsWith(":") && c.endsWith(":")) return "center";
          if (c.endsWith(":")) return "right";
          return "left";
        });
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          rows.push(splitTableRow(lines[i]));
          i++;
        }
        nodes.push({ type: "table", header, aligns, rows });
        continue;
      }
      if (/^(\s*)([-*]|\d+\.)\s+/.test(line)) {
        const listRes = parseList(lines, i);
        nodes.push(listRes.node);
        i = listRes.nextIndex;
        continue;
      }
      const pLines = [];
      while (i < lines.length) {
        const cur = lines[i];
        if (
          !cur.trim() ||
          /^---+\s*$/.test(cur) ||
          /^(#{1,4})\s+/.test(cur) ||
          /^:::(axiom|rule|def|sugar|derived|theorem|meta|proof)\b/.test(cur) ||
          /^:::\s*$/.test(cur) ||
          /^```/.test(cur) ||
          /^\s*\$\$/.test(cur) ||
          /^\s*>\s?/.test(cur) ||
          /^(\s*)([-*]|\d+\.)\s+/.test(cur) ||
          (cur.trim().startsWith("|") && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1]))
        ) {
          break;
        }
        pLines.push(cur.trim());
        i++;
      }
      if (pLines.length > 0) {
        nodes.push({ type: "para", text: pLines.join("\n") });
      }
    }
    return nodes;
  }

  function splitTableRow(line) {
    const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    const cells = [];
    let cur = "";
    let inMath = false;
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === "\\" && i + 1 < trimmed.length) {
        cur += ch + trimmed[i + 1];
        i++;
        continue;
      }
      if (ch === "$") {
        inMath = !inMath;
        cur += ch;
        continue;
      }
      if (ch === "|" && !inMath) {
        cells.push(cur.trim());
        cur = "";
        continue;
      }
      cur += ch;
    }
    cells.push(cur.trim());
    return cells;
  }

  function parseList(lines, startIdx) {
    const firstM = lines[startIdx].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
    const baseIndent = firstM[1].length;
    const ordered = /\d+\./.test(firstM[2]);
    const items = [];
    let i = startIdx;

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) break;
      const m = line.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
      if (!m) break;
      const indent = m[1].length;
      if (indent < baseIndent) break;
      if (indent > baseIndent) {
        if (items.length > 0) {
          const sub = parseList(lines, i);
          items[items.length - 1].sublists.push(sub.node);
          i = sub.nextIndex;
          continue;
        }
        break;
      }
      const itemOrdered = /\d+\./.test(m[2]);
      if (itemOrdered !== ordered) break;
      items.push({ text: m[3].trim(), sublists: [] });
      i++;
    }
    return { node: { type: "list", ordered, items }, nextIndex: i };
  }

  /* ------------------------------------------------------------------------
     5. Reference Scanner (@ID / @ref:ID with Balanced Brackets)
     ------------------------------------------------------------------------ */
  const REF_PREFIX_RE = /^@(ref:)?([A-Z][A-Za-z0-9]*\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)/;

  function scanRefsInText(text, onRef) {
    let i = 0;
    while (i < text.length) {
      if (text[i] === "$") {
        if (text[i + 1] === "$") {
          const end = text.indexOf("$$", i + 2);
          i = end === -1 ? text.length : end + 2;
        } else {
          let j = i + 1;
          while (j < text.length && text[j] !== "$") {
            if (text[j] === "\\") j++;
            j++;
          }
          i = j + 1;
        }
        continue;
      }
      if (text[i] === "`") {
        const end = text.indexOf("`", i + 1);
        i = end === -1 ? text.length : end + 1;
        continue;
      }
      if (text[i] === "@") {
        const m = text.slice(i).match(REF_PREFIX_RE);
        if (m) {
          const isNonDep = Boolean(m[1]);
          const id = m[2];
          let pos = i + m[0].length;
          let overrideLabel = null;
          let note = null;
          for (let pass = 0; pass < 2; pass++) {
            if (text[pos] === "{") {
              const b = readBalanced(text, pos, "{", "}");
              if (b) {
                overrideLabel = b.content;
                pos = b.end;
              }
            } else if (text[pos] === "[") {
              const b = readBalanced(text, pos, "[", "]");
              if (b) {
                note = b.content;
                pos = b.end;
              }
            }
          }
          onRef({ id, isNonDep, overrideLabel, note, start: i, end: pos });
          i = pos;
          continue;
        }
      }
      i++;
    }
  }

  /* ------------------------------------------------------------------------
     6. DAG Static Analyzer (Undefined, Forward, Self-Ref, 3-Color DFS Cycles)
     ------------------------------------------------------------------------ */
  function analyzeDAG(nodes, externalRegistry, langPack) {
    const registry = new Map();
    const order = [];
    const extMap = new Map();

    if (externalRegistry && typeof externalRegistry === "object") {
      for (const [id, info] of Object.entries(externalRegistry)) {
        extMap.set(id, { ...info, id, external: true, deps: info.deps || [], usedBy: [] });
      }
    }

    let lastDecl = null;
    for (const node of nodes) {
      if (node.type === "decl" && node.id) {
        const entry = {
          id: node.id,
          kind: node.kind,
          name: node.name || node.id,
          sec: node.sec || "",
          orderIndex: order.length,
          node,
          proofNode: null,
          deps: new Set(),
          usedBy: new Set(),
          external: false
        };
        registry.set(node.id, entry);
        order.push(entry);
        lastDecl = entry;
      } else if (node.type === "proof" && lastDecl) {
        lastDecl.proofNode = node;
        node.ownerId = lastDecl.id;
        lastDecl = null;
      } else {
        lastDecl = null;
      }
    }

    const undefinedRefs = [];
    const forwardRefs = [];
    const cycles = [];
    const previewRefs = [];
    const seenUndef = new Set();
    const seenForward = new Set();
    const seenSelfCycle = new Set();
    const seenPreview = new Set();

    function lookup(id) {
      return registry.get(id) || extMap.get(id) || null;
    }

    function recordDep(target, refId, sourceKind) {
      const targetInfo = lookup(refId);
      if (!targetInfo) {
        const key = `${target.id}|${sourceKind}|${refId}`;
        if (!seenUndef.has(key)) {
          seenUndef.add(key);
          undefinedRefs.push({ where: `${target.id} (${langPack.sourceKinds[sourceKind]})`, id: refId });
        }
        return;
      }
      if (refId === target.id) {
        if (sourceKind === "proof" && !seenSelfCycle.has(target.id)) {
          seenSelfCycle.add(target.id);
          cycles.push(langPack.dagSelfCycle(target.id));
        }
        return;
      }
      target.deps.add(refId);
      if (!targetInfo.external) {
        targetInfo.usedBy.add(target.id);
        if (targetInfo.orderIndex > target.orderIndex) {
          const fkey = `${target.id}|${refId}|${sourceKind}`;
          if (!seenForward.has(fkey)) {
            seenForward.add(fkey);
            forwardRefs.push({ from: target.id, to: refId, sourceKind });
          }
        }
      }
    }

    function recordNonDepRef(whereLabel, currentOrderCutoff, refId) {
      const targetInfo = lookup(refId);
      if (!targetInfo) {
        const key = `${whereLabel}|${refId}`;
        if (!seenUndef.has(key)) {
          seenUndef.add(key);
          undefinedRefs.push({ where: whereLabel, id: refId });
        }
        return;
      }
      if (!targetInfo.external && targetInfo.orderIndex >= currentOrderCutoff) {
        const pkey = `${whereLabel}|${refId}`;
        if (!seenPreview.has(pkey)) {
          seenPreview.add(pkey);
          previewRefs.push({ where: whereLabel, id: refId });
        }
      }
    }

    function walkStrings(nodeList, cb) {
      for (const n of nodeList) {
        if (n.type === "para" || n.type === "heading") cb(n.text);
        else if (n.type === "blockquote") walkStrings(n.children, cb);
        else if (n.type === "list") {
          const walkItems = (items) => {
            for (const it of items) {
              cb(it.text);
              if (it.sublists) it.sublists.forEach((sl) => walkItems(sl.items));
            }
          };
          walkItems(n.items);
        } else if (n.type === "table") {
          n.header.forEach(cb);
          n.rows.forEach((r) => r.forEach(cb));
        } else if (n.type === "calc") {
          for (const item of n.items) {
            if (item.type === "step") item.lines.forEach(cb);
            else if (item.type === "expr" && item.endnote) cb(item.endnote);
          }
        }
      }
    }

    let seenDeclCount = 0;
    let curSectionLabel = langPack.sourceKinds.body;

    for (const node of nodes) {
      if (node.type === "heading") {
        curSectionLabel = node.text.replace(/\$[^$]*\$/g, "").trim() || langPack.sourceKinds.body;
        scanRefsInText(node.text, (r) => recordNonDepRef(curSectionLabel, seenDeclCount, r.id));
        continue;
      }
      if (node.type === "decl" && node.id) {
        const entry = registry.get(node.id);
        seenDeclCount = entry.orderIndex + 1;
        for (const u of node.uses) recordDep(entry, u, "decl");
        walkStrings(node.children, (txt) => {
          scanRefsInText(txt, (r) => {
            if (r.isNonDep) recordNonDepRef(entry.id, seenDeclCount, r.id);
            else recordDep(entry, r.id, "decl");
          });
        });
        continue;
      }
      if (node.type === "proof" && node.ownerId) {
        const entry = registry.get(node.ownerId);
        for (const u of node.uses) recordDep(entry, u, "proof");
        walkStrings(node.children, (txt) => {
          scanRefsInText(txt, (r) => {
            if (r.isNonDep) recordNonDepRef(`${entry.id} (${langPack.sourceKinds.proof})`, seenDeclCount, r.id);
            else recordDep(entry, r.id, "proof");
          });
        });
        continue;
      }
      walkStrings([node], (txt) => {
        scanRefsInText(txt, (r) => recordNonDepRef(curSectionLabel, seenDeclCount, r.id));
      });
    }

    // Pass 3: 3-Color DFS for indirect cycles (runs ONLY when forwardRefs > 0 -> zero cost on valid DAG)
    if (forwardRefs.length > 0) {
      const color = new Map();
      const stack = [];
      const seenCycleKey = new Set();

      function dfs(uId) {
        color.set(uId, 1);
        stack.push(uId);
        const entry = registry.get(uId);
        if (entry) {
          for (const vId of entry.deps) {
            if (!registry.has(vId) || vId === uId) continue;
            const c = color.get(vId) || 0;
            if (c === 1) {
              const idx = stack.indexOf(vId);
              const cyclePath = stack.slice(idx).concat(vId);
              const minNode = cyclePath.slice(0, -1).reduce((a, b) => (a < b ? a : b));
              const normIdx = cyclePath.indexOf(minNode);
              const norm = cyclePath.slice(normIdx, -1).concat(cyclePath.slice(0, normIdx), minNode);
              const key = norm.join("->");
              if (!seenCycleKey.has(key)) {
                seenCycleKey.add(key);
                cycles.push(langPack.dagIndirectCycle(cyclePath));
              }
            } else if (c === 0) {
              dfs(vId);
            }
          }
        }
        stack.pop();
        color.set(uId, 2);
      }

      for (const entry of order) {
        if ((color.get(entry.id) || 0) === 0) dfs(entry.id);
      }
    }

    let edgeCount = 0;
    for (const e of order) edgeCount += e.deps.size;

    return {
      registry,
      extMap,
      order,
      edgeCount,
      undefinedRefs,
      forwardRefs,
      cycles,
      previewRefs,
      errorCount: undefinedRefs.length + forwardRefs.length + cycles.length
    };
  }

  /* ------------------------------------------------------------------------
     7. Rich Inline & Block Renderer
     ------------------------------------------------------------------------ */
  function createRenderer(dag, langPack) {
    function lookup(id) {
      return dag.registry.get(id) || dag.extMap.get(id) || null;
    }

    function findClosingEmphasis(str, startIdx, isDouble) {
      let j = startIdx;
      while (j < str.length) {
        // Skip inline math $...$ so asterisks inside math (e.g., $R^*$, $a^{**}$) never interfere
        if (str[j] === "$" && str[j + 1] !== "$") {
          let k = j + 1;
          while (k < str.length && str[k] !== "$") {
            if (str[k] === "\\") k++;
            k++;
          }
          if (k < str.length) {
            j = k + 1;
            continue;
          }
        }
        // Skip inline code `...`
        if (str[j] === "`") {
          const codeEnd = str.indexOf("`", j + 1);
          if (codeEnd !== -1) {
            j = codeEnd + 1;
            continue;
          }
        }
        if (isDouble) {
          if (str[j] === "*" && str[j + 1] === "*") {
            if (str[j + 2] === "*") {
              j++;
              continue;
            }
            if (j > startIdx) return j;
          }
        } else {
          if (str[j] === "*" && str[j + 1] === "*") {
            j += 2;
            continue;
          }
          if (str[j] === "*" && j > startIdx && str[j - 1] !== " ") {
            return j;
          }
        }
        j++;
      }
      return -1;
    }

    function renderInlineMathAndStyle(str) {
      let out = "";
      let i = 0;
      while (i < str.length) {
        if (str[i] === "$" && str[i + 1] !== "$") {
          let j = i + 1;
          while (j < str.length && str[j] !== "$") {
            if (str[j] === "\\") j++;
            j++;
          }
          if (j < str.length) {
            out += renderMath(str.slice(i + 1, j), false);
            i = j + 1;
            continue;
          }
        }
        if (str[i] === "`") {
          const end = str.indexOf("`", i + 1);
          if (end !== -1) {
            out += `<code>${escHtml(str.slice(i + 1, end))}</code>`;
            i = end + 1;
            continue;
          }
        }
        if (str[i] === "*" && str[i + 1] === "*") {
          const end = findClosingEmphasis(str, i + 2, true);
          if (end !== -1) {
            out += `<strong>${renderRich(str.slice(i + 2, end))}</strong>`;
            i = end + 2;
            continue;
          }
        }
        if (str[i] === "*" && str[i + 1] !== "*" && str[i + 1] !== " ") {
          const end = findClosingEmphasis(str, i + 1, false);
          if (end !== -1) {
            out += `<em>${renderRich(str.slice(i + 1, end))}</em>`;
            i = end + 1;
            continue;
          }
        }
        if (str[i] === "@") {
          const m = str.slice(i).match(REF_PREFIX_RE);
          if (m) {
            const id = m[2];
            let pos = i + m[0].length;
            let overrideLabel = null;
            let note = null;
            for (let pass = 0; pass < 2; pass++) {
              if (str[pos] === "{") {
                const b = readBalanced(str, pos, "{", "}");
                if (b) {
                  overrideLabel = b.content;
                  pos = b.end;
                }
              } else if (str[pos] === "[") {
                const b = readBalanced(str, pos, "[", "]");
                if (b) {
                  note = b.content;
                  pos = b.end;
                }
              }
            }
            const info = lookup(id);
            const labelSrc = overrideLabel !== null ? overrideLabel : (info ? info.name : id);
            const cls = info ? "ref-link" : "ref-link ref-missing";
            const noteHtml = note !== null ? `<span class="ref-note">${renderRich(langPack.formatNote(note))}</span>` : "";
            out += `<button type="button" class="${cls}" data-ref="${escHtml(id)}">${renderInlineMathAndStyle(labelSrc)}</button>${noteHtml}`;
            i = pos;
            continue;
          }
        }
        out += escHtml(str[i]);
        i++;
      }
      return out;
    }

    function renderRich(text) {
      return renderInlineMathAndStyle(text);
    }

    const OP_TO_TEX = {
      "<=>": "\\Leftrightarrow",
      "=>": "\\Rightarrow",
      "<=": "\\Leftarrow",
      "=": "=",
      "\\sqsubseteq": "\\sqsubseteq",
      "\\sqsupseteq": "\\sqsupseteq",
      "\\subseteq": "\\subseteq",
      "\\supseteq": "\\supseteq",
      "\\equiv": "\\equiv"
    };

    function renderCalcGrid(calcNode, stepState) {
      const cells = [];
      let isFirstExprInThisCalc = true;

      for (const item of calcNode.items) {
        if (item.type === "expr") {
          let stepAttr = "";
          if (stepState) {
            if (stepState.started && isFirstExprInThisCalc) {
              stepState.count++;
              stepAttr = ` data-step="${stepState.count}" data-role="expr"`;
            } else if (!stepState.started && isFirstExprInThisCalc) {
              stepState.started = true;
              stepAttr = ` data-step="0" data-role="expr"`;
            } else {
              stepAttr = ` data-step="${stepState.count}" data-role="expr"`;
            }
          }
          isFirstExprInThisCalc = false;
          const endHtml = item.endnote
            ? `<span class="calc-endnote"><span class="calc-endnote-dash">${escHtml(langPack.endnoteDash)}</span><span class="calc-endnote-box"><span class="calc-endnote-body">${renderRich(item.endnote)}</span><span class="calc-endnote-mask" aria-hidden="true">${escHtml(langPack.hintMaskedCue)}</span></span></span>`
            : "";
          cells.push(`<div class="calc-expr"${stepAttr}>${renderMath(item.expr, false)}${endHtml}</div>`);
        } else if (item.type === "step") {
          let opStepAttr = "";
          let hintStepAttr = "";
          if (stepState) {
            stepState.count++;
            opStepAttr = ` data-step="${stepState.count}" data-role="op"`;
            hintStepAttr = ` data-step="${stepState.count}" data-role="hint"`;
          }
          const opTex = OP_TO_TEX[item.op] || item.op;
          const hintLinesHtml = item.lines
            .map((l) => `<span class="calc-hint-line">${renderRich(l)}</span>`)
            .join("");
          cells.push(`<div class="calc-op"${opStepAttr}>${renderMath(opTex, false)}</div>`);
          cells.push(`<div class="calc-hint"${hintStepAttr}><span class="calc-hint-inner"><span class="calc-hint-body">${hintLinesHtml}</span><span class="calc-hint-mask" aria-hidden="true">${escHtml(langPack.hintMaskedCue)}</span></span></div>`);
        }
      }
      return `<div class="calc-block"><div class="calc-grid">${cells.join("")}</div></div>`;
    }

    function renderListNode(listNode) {
      const tag = listNode.ordered ? "ol" : "ul";
      const inner = listNode.items.map((it) => {
        const subs = (it.sublists || []).map(renderListNode).join("");
        return `<li>${renderRich(it.text)}${subs}</li>`;
      }).join("");
      return `<${tag}>${inner}</${tag}>`;
    }

    let headingCounter = 0;
    const tocEntries = [];

    function renderNodes(nodeList, stepState) {
      return nodeList.map((n) => renderNode(n, stepState)).join("\n");
    }

    function renderNode(n, stepState) {
      if (n.type === "hr") return "<hr>";
      if (n.type === "heading") {
        const hid = `sec-h-${headingCounter++}`;
        if (n.level === 2 || n.level === 3) {
          tocEntries.push({ id: hid, level: n.level, text: n.text });
        }
        return `<h${n.level} id="${hid}" data-anchor-key="${hid}">${renderRich(n.text)}</h${n.level}>`;
      }
      if (n.type === "para") {
        let extra = "";
        if (stepState && stepState.started) {
          stepState.count++;
          extra = ` data-step="${stepState.count}" data-role="prose"`;
        }
        return `<p${extra}>${renderRich(n.text)}</p>`;
      }
      if (n.type === "math") {
        let extra = "";
        if (stepState && stepState.started) {
          stepState.count++;
          extra = ` data-step="${stepState.count}" data-role="prose"`;
        }
        const html = renderDisplayMath(n.tex);
        return extra ? `<div${extra}>${html}</div>` : html;
      }
      if (n.type === "blockquote") {
        return `<blockquote>${renderNodes(n.children, null)}</blockquote>`;
      }
      if (n.type === "list") {
        return renderListNode(n);
      }
      if (n.type === "table") {
        const ths = n.header.map((c, idx) => `<th style="text-align:${n.aligns[idx] || "left"}">${renderRich(c)}</th>`).join("");
        const trs = n.rows.map((row) => {
          const tds = row.map((c, idx) => `<td style="text-align:${n.aligns[idx] || "left"}">${renderRich(c)}</td>`).join("");
          return `<tr>${tds}</tr>`;
        }).join("");
        return `<div class="table-wrap"><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
      }
      if (n.type === "code") {
        return `<pre><code>${escHtml(n.raw)}</code></pre>`;
      }
      if (n.type === "calc") {
        return renderCalcGrid(n, stepState);
      }
      if (n.type === "decl") {
        const badge = langPack.kinds[n.kind] || n.kind;
        const idHtml = n.id ? `<span class="stable-id">[${escHtml(n.id)}]</span>` : "";
        const bodyHtml = renderNodes(n.children, null);
        const anchorId = `decl-${n.id || ""}`;
        return `<section class="statement kind-${escHtml(n.kind)}" id="${escHtml(anchorId)}" data-anchor-key="${escHtml(anchorId)}" data-decl-id="${escHtml(n.id || "")}">
  <div class="statement-head">
    <span class="kind-badge">${escHtml(badge)}</span>
    <span class="statement-name">${renderRich(n.name || n.id || "")}</span>
    ${idHtml}
  </div>
  <div class="statement-body">${bodyHtml}</div>
</section>`;
      }
      if (n.type === "proof") {
        const hasCalc = n.children.some((c) => c.type === "calc");
        const localStepState = hasCalc ? { count: 0, started: false } : null;
        const bodyHtml = renderNodes(n.children, localStepState);
        const maxStep = localStepState ? localStepState.count : 0;
        const practiceBar = maxStep > 0
          ? `<div class="practice-bar" data-max-step="${maxStep}">
      <button type="button" class="pbtn" data-paction="toggle">${escHtml(langPack.practiceToggle)}</button>
      <button type="button" class="pbtn step-hidden" data-paction="hint">${escHtml(langPack.practiceHint)}</button>
      <button type="button" class="pbtn step-hidden" data-paction="next">${escHtml(langPack.practiceStep)}</button>
      <button type="button" class="pbtn step-hidden" data-paction="all">${escHtml(langPack.practiceAll)}</button>
      <button type="button" class="pbtn step-hidden" data-paction="reset">${escHtml(langPack.practiceReset)}</button>
      <span class="practice-status step-hidden"></span>
    </div>`
          : "";
        return `<div class="proof-block" data-proof-for="${escHtml(n.ownerId || "")}" data-max-step="${maxStep}">
  <div class="proof-head">
    <span class="proof-label">${escHtml(langPack.proofLabel)}</span>
    ${practiceBar}
  </div>
  <div class="proof-body">${bodyHtml}</div>
  <div class="proof-qed" aria-hidden="true">□</div>
</div>`;
      }
      return "";
    }

    return { renderNodes, renderRich, tocEntries };
  }

  /* ------------------------------------------------------------------------
     8. Step Practice Controller (Multi-calc Continuous Steps per Proof)
     ------------------------------------------------------------------------ */
  function attachPracticeControllers(root, langPack) {
    root.querySelectorAll(".proof-block").forEach((proofEl) => {
      const bar = proofEl.querySelector(".practice-bar");
      if (!bar) return;
      const maxStep = parseInt(bar.dataset.maxStep || "0", 10);
      if (maxStep <= 0) return;

      const btnToggle = bar.querySelector('[data-paction="toggle"]');
      const btnHint = bar.querySelector('[data-paction="hint"]');
      const btnNext = bar.querySelector('[data-paction="next"]');
      const btnAll = bar.querySelector('[data-paction="all"]');
      const btnReset = bar.querySelector('[data-paction="reset"]');
      const statusEl = bar.querySelector(".practice-status");

      let active = false;
      let curStep = 0;
      let hintRevealedForNext = false;

      function applyState() {
        const stepEls = proofEl.querySelectorAll("[data-step]");
        proofEl.classList.toggle("practice-active", active);
        if (!active) {
          stepEls.forEach((el) => {
            el.classList.remove("step-hidden");
            el.classList.remove("hint-masked");
          });
          btnToggle.textContent = langPack.practiceToggle;
          btnToggle.classList.remove("active");
          [btnHint, btnNext, btnAll, btnReset, statusEl].forEach((el) => el.classList.add("step-hidden"));
          return;
        }

        btnToggle.textContent = langPack.practiceExit;
        btnToggle.classList.add("active");
        [btnHint, btnNext, btnAll, btnReset, statusEl].forEach((el) => el.classList.remove("step-hidden"));

        const nextStep = curStep + 1;
        const nextHasHint = Boolean(proofEl.querySelector(`[data-step="${nextStep}"][data-role="hint"]`));

        stepEls.forEach((el) => {
          const s = parseInt(el.dataset.step, 10);
          const role = el.dataset.role;
          if (s <= curStep) {
            el.classList.remove("step-hidden", "hint-masked");
          } else if (s === nextStep && hintRevealedForNext && (role === "op" || role === "hint")) {
            el.classList.remove("step-hidden", "hint-masked");
          } else {
            el.classList.add("step-hidden");
            el.classList.remove("hint-masked");
          }
        });

        btnHint.disabled = curStep >= maxStep || !nextHasHint || hintRevealedForNext;
        btnNext.disabled = curStep >= maxStep;
        btnAll.disabled = curStep >= maxStep;
        btnReset.disabled = curStep === 0 && !hintRevealedForNext;
        statusEl.textContent = langPack.practiceCounter(curStep, maxStep);
      }

      btnToggle.addEventListener("click", () => {
        active = !active;
        curStep = 0;
        hintRevealedForNext = false;
        applyState();
      });
      btnHint.addEventListener("click", () => {
        if (!active || curStep >= maxStep) return;
        hintRevealedForNext = true;
        applyState();
      });
      btnNext.addEventListener("click", () => {
        if (!active || curStep >= maxStep) return;
        curStep++;
        hintRevealedForNext = false;
        applyState();
      });
      btnAll.addEventListener("click", () => {
        if (!active) return;
        curStep = maxStep;
        hintRevealedForNext = false;
        applyState();
      });
      btnReset.addEventListener("click", () => {
        if (!active) return;
        curStep = 0;
        hintRevealedForNext = false;
        applyState();
      });
    });
  }

  /* ------------------------------------------------------------------------
     9. Public Mount API (window.BookEngine.mount)
     ------------------------------------------------------------------------ */
  function collectSources(opts) {
    const sources = Object.create(null);

    // 1. From BookEngine.registerChapter(lang, md)
    for (const [k, v] of Object.entries(registeredChapters)) {
      if (v && v.trim()) sources[k] = v;
    }

    // 2. From global window.BOOK_CHAPTERS (optional alternative registration)
    if (global.BOOK_CHAPTERS && typeof global.BOOK_CHAPTERS === "object") {
      for (const [k, v] of Object.entries(global.BOOK_CHAPTERS)) {
        const code = normalizeLang(k);
        if (!sources[code] && v) {
          sources[code] = Array.isArray(v) ? v.join("\n") : String(v);
        }
      }
    }

    // 3. Fallback: embedded <script type="text/markdown" data-lang="..."> or #chapter-source
    document.querySelectorAll('script[type="text/markdown"][data-lang]').forEach((el) => {
      const code = normalizeLang(el.dataset.lang);
      if (!sources[code] && el.textContent && el.textContent.trim()) {
        sources[code] = el.textContent;
      }
    });
    const singleEl = document.getElementById(opts.sourceId || "chapter-source");
    if (singleEl && singleEl.textContent && singleEl.textContent.trim()) {
      const code = normalizeLang(singleEl.dataset.lang || opts.lang || document.documentElement.lang || "ja");
      if (!sources[code]) sources[code] = singleEl.textContent;
    }

    return sources;
  }

  function resolveExternalRegistry(opts, lang) {
    if (opts.externalRegistry) {
      if (opts.externalRegistry[lang] && typeof opts.externalRegistry[lang] === "object" && !opts.externalRegistry[lang].kind) {
        return opts.externalRegistry[lang];
      }
      return opts.externalRegistry;
    }
    if (registeredRegistries[lang]) return registeredRegistries[lang];
    if (global.BOOK_REGISTRY) {
      if (global.BOOK_REGISTRY[lang] && typeof global.BOOK_REGISTRY[lang] === "object" && !global.BOOK_REGISTRY[lang].kind) {
        return global.BOOK_REGISTRY[lang];
      }
      return global.BOOK_REGISTRY;
    }
    return null;
  }

  function mount(options) {
    const opts = options || {};
    const appEl = document.getElementById(opts.targetId || "app");
    if (!appEl) return null;

    const sources = collectSources(opts);
    const availableLangs = ["ja", "en"].filter((c) => Boolean(sources[c]));
    for (const k of Object.keys(sources)) {
      if (!availableLangs.includes(k)) availableLangs.push(k);
    }
    if (availableLangs.length === 0) return null;

    const THEME_KEY = "calc_math_theme";
    const LANG_KEY = "calc_math_lang";

    function pickInitialLang() {
      try {
        const params = new URLSearchParams(window.location.search);
        const qLang = params.get("lang");
        if (qLang && sources[normalizeLang(qLang)]) return normalizeLang(qLang);
      } catch (_) {}
      if (opts.lang && sources[normalizeLang(opts.lang)]) return normalizeLang(opts.lang);
      try {
        const saved = localStorage.getItem(LANG_KEY);
        if (saved && sources[normalizeLang(saved)]) return normalizeLang(saved);
      } catch (_) {}
      try {
        const navLang = (navigator.languages && navigator.languages[0]) || navigator.language || "";
        if (navLang) {
          const detected = navLang.toLowerCase().startsWith("ja") ? "ja" : "en";
          if (sources[detected]) return detected;
        }
      } catch (_) {}
      const htmlLang = normalizeLang(document.documentElement.lang || "ja");
      if (sources[htmlLang]) return htmlLang;
      return availableLangs[0];
    }

    let currentLang = pickInitialLang();
    let currentState = null;
    let historyStack = [];
    let drawerIsOpen = false;
    let showIdsOn = false;
    let hideHintsOn = false;

    function captureScrollAnchor() {
      const anchors = appEl.querySelectorAll("[data-anchor-key]");
      let best = null;
      const topLine = 84;
      for (const el of anchors) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= topLine + 24) {
          best = { key: el.dataset.anchorKey, offset: rect.top };
        } else {
          if (!best) best = { key: el.dataset.anchorKey, offset: rect.top };
          break;
        }
      }
      return best;
    }

    function restoreScrollAnchor(anchor) {
      if (!anchor) return;
      const el = appEl.querySelector(`[data-anchor-key="${CSS.escape ? CSS.escape(anchor.key) : anchor.key}"]`);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      window.scrollBy(0, rect.top - anchor.offset);
    }

    function renderChapter(lang, preserveContext) {
      const prevAnchor = preserveContext ? captureScrollAnchor() : null;
      const prevDrawerOpen = preserveContext ? drawerIsOpen : false;
      const prevHistory = preserveContext ? historyStack.slice() : [];

      currentLang = lang;
      const langPack = getLangPack(lang);
      document.documentElement.lang = langPack.langCode;
      try { localStorage.setItem(LANG_KEY, langPack.langCode); } catch (_) {}

      const rawMarkdown = sources[lang] || "";
      const parseCtx = { currentSec: "" };
      const ast = parseBlocks(rawMarkdown, parseCtx);
      const extReg = resolveExternalRegistry(opts, lang);
      const dag = analyzeDAG(ast, extReg, langPack);
      const renderer = createRenderer(dag, langPack);

      const h1 = ast.find((n) => n.type === "heading" && n.level === 1);
      const pageTitle = (opts.titles && opts.titles[lang]) || opts.title || (h1 ? h1.text : document.title);
      document.title = pageTitle;

      let dagBtnClass = "tool-btn dag-badge dag-ok";
      let dagBtnLabel = dag.previewRefs.length > 0
        ? langPack.dagOkWithPreview(dag.order.length, dag.previewRefs.length)
        : langPack.dagOk(dag.order.length);
      if (dag.errorCount > 0) {
        dagBtnClass = "tool-btn dag-badge dag-err";
        dagBtnLabel = langPack.dagErr(dag.errorCount);
      }

      const langSwitchHtml = availableLangs.length > 1
        ? `<div class="lang-group" role="group" aria-label="Language">${availableLangs.map((code) => {
            const lp = getLangPack(code);
            return `<button type="button" class="lang-btn" data-lang-set="${escHtml(code)}" aria-pressed="${String(code === lang)}">${escHtml(lp.langShort)}</button>`;
          }).join("")}</div>`
        : "";

      const mainHtml = renderer.renderNodes(ast, null);
      const tocEntries = renderer.tocEntries;
      const tocBtnHtml = tocEntries.length > 0
        ? `<button type="button" class="tool-btn" id="btn-open-toc">${escHtml(langPack.tocBtn)}</button>`
        : "";

      appEl.innerHTML = `
<header class="topbar">
  <div class="topbar-left">
    ${tocBtnHtml}
    <div class="topbar-title">${escHtml(pageTitle)}</div>
  </div>
  <div class="topbar-controls">
    ${langSwitchHtml}
    <div class="theme-group" role="group" aria-label="Theme">
      <button type="button" class="theme-btn" data-theme-set="paper">${escHtml(langPack.themes.paper)}</button>
      <button type="button" class="theme-btn" data-theme-set="sepia">${escHtml(langPack.themes.sepia)}</button>
      <button type="button" class="theme-btn" data-theme-set="ink">${escHtml(langPack.themes.ink)}</button>
    </div>
    <button type="button" class="tool-btn" id="btn-toggle-hints" aria-pressed="${String(hideHintsOn)}">${escHtml(langPack.hideHints)}</button>
    <button type="button" class="tool-btn" id="btn-toggle-ids" aria-pressed="${String(showIdsOn)}">${escHtml(langPack.showIds)}</button>
    <button type="button" class="${dagBtnClass}" id="btn-open-dag">${escHtml(dagBtnLabel)}</button>
  </div>
</header>
<main class="book-main" id="book-main">
  ${mainHtml}
</main>
<div class="drawer-backdrop" id="drawer-backdrop"></div>
<aside class="drawer" id="drawer" aria-hidden="true">
  <div class="drawer-head">
    <div class="drawer-head-left">
      <button type="button" class="pbtn step-hidden" id="drawer-back">${escHtml(langPack.drawerBack)}</button>
      <span class="drawer-title" id="drawer-title"></span>
    </div>
    <button type="button" class="pbtn" id="drawer-close">${escHtml(langPack.drawerClose)}</button>
  </div>
  <div class="drawer-body" id="drawer-body"></div>
</aside>`;

      // Restore Theme
      function setTheme(theme) {
        const valid = ["paper", "sepia", "ink"].includes(theme) ? theme : "paper";
        document.documentElement.setAttribute("data-theme", valid);
        try { localStorage.setItem(THEME_KEY, valid); } catch (_) {}
        appEl.querySelectorAll(".theme-btn").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.dataset.themeSet === valid));
        });
      }
      let savedTheme = "paper";
      try { savedTheme = localStorage.getItem(THEME_KEY) || "paper"; } catch (_) {}
      setTheme(savedTheme);
      appEl.querySelectorAll(".theme-btn").forEach((b) => {
        b.addEventListener("click", () => setTheme(b.dataset.themeSet));
      });

      // Language Switcher
      appEl.querySelectorAll(".lang-btn").forEach((b) => {
        b.addEventListener("click", () => {
          const nextLang = b.dataset.langSet;
          if (nextLang && nextLang !== currentLang && sources[nextLang]) {
            try {
              const url = new URL(window.location.href);
              if (url.searchParams.has("lang")) {
                url.searchParams.set("lang", nextLang);
                window.history.replaceState(null, "", url.toString());
              }
            } catch (_) {}
            renderChapter(nextLang, true);
          }
        });
      });

      // Global Hide Hints Toggle
      function syncHintA11y() {
        appEl.querySelectorAll(".calc-hint-inner, .calc-endnote").forEach((el) => {
          if (hideHintsOn) {
            el.setAttribute("tabindex", "0");
            el.setAttribute("role", "button");
            el.setAttribute("title", langPack.hintPeekTitle);
          } else {
            el.removeAttribute("tabindex");
            el.removeAttribute("role");
            el.removeAttribute("title");
          }
        });
      }
      document.body.classList.toggle("hide-hints", hideHintsOn);
      syncHintA11y();
      const btnHints = document.getElementById("btn-toggle-hints");
      btnHints.addEventListener("click", () => {
        hideHintsOn = document.body.classList.toggle("hide-hints");
        btnHints.setAttribute("aria-pressed", String(hideHintsOn));
        appEl.querySelectorAll(".is-peeked").forEach((el) => el.classList.remove("is-peeked"));
        syncHintA11y();
      });

      // Show IDs Toggle
      document.body.classList.toggle("show-ids", showIdsOn);
      const btnIds = document.getElementById("btn-toggle-ids");
      btnIds.addEventListener("click", () => {
        showIdsOn = document.body.classList.toggle("show-ids");
        btnIds.setAttribute("aria-pressed", String(showIdsOn));
      });

      // Drawer Elements
      const drawer = document.getElementById("drawer");
      const backdrop = document.getElementById("drawer-backdrop");
      const drawerTitle = document.getElementById("drawer-title");
      const drawerBody = document.getElementById("drawer-body");
      const drawerBack = document.getElementById("drawer-back");
      const drawerClose = document.getElementById("drawer-close");

      function openDrawer() {
        drawerIsOpen = true;
        drawer.classList.add("open");
        backdrop.classList.add("open");
        document.body.classList.add("drawer-open");
        drawer.setAttribute("aria-hidden", "false");
      }

      function closeDrawer() {
        drawerIsOpen = false;
        drawer.classList.remove("open");
        backdrop.classList.remove("open");
        document.body.classList.remove("drawer-open");
        drawer.setAttribute("aria-hidden", "true");
        historyStack = [];
      }

      function renderDrawerContent(view) {
        drawerBody.scrollTop = 0;
        drawerBack.classList.toggle("step-hidden", historyStack.length <= 1);

        if (view.type === "toc") {
          drawerTitle.textContent = langPack.drawerTitleToc;
          let activeHid = tocEntries.length > 0 ? tocEntries[0].id : null;
          for (const item of tocEntries) {
            const el = document.getElementById(item.id);
            if (el && el.getBoundingClientRect().top <= 110) {
              activeHid = item.id;
            }
          }
          const itemsHtml = tocEntries.map((item) => {
            const act = item.id === activeHid ? " active" : "";
            return `<li class="toc-item toc-h${item.level}"><button type="button" class="toc-link${act}" data-toc-id="${escHtml(item.id)}">${renderer.renderRich(item.text)}</button></li>`;
          }).join("");
          drawerBody.innerHTML = `<nav aria-label="${escHtml(langPack.drawerTitleToc)}"><ul class="toc-list">${itemsHtml}</ul></nav>`;
          return;
        }

        if (view.type === "dag") {
          drawerTitle.textContent = langPack.drawerTitleDag;
          const s = langPack.dagStats;
          const sec = langPack.dagSections;
          const listOrNone = (arr, fmt) =>
            arr.length === 0
              ? `<p class="drawer-empty">${escHtml(sec.none)}</p>`
              : `<ul class="dag-list">${arr.map((x) => `<li>${escHtml(fmt(x))}</li>`).join("")}</ul>`;

          drawerBody.innerHTML = `
<div class="dag-stat-grid">
  <div class="dag-stat"><div class="dag-stat-num">${dag.order.length}</div><div class="dag-stat-label">${escHtml(s.decls)}</div></div>
  <div class="dag-stat"><div class="dag-stat-num">${dag.edgeCount}</div><div class="dag-stat-label">${escHtml(s.edges)}</div></div>
  <div class="dag-stat"><div class="dag-stat-num">${dag.errorCount}</div><div class="dag-stat-label">${escHtml(s.errors)}</div></div>
  <div class="dag-stat"><div class="dag-stat-num">${dag.previewRefs.length}</div><div class="dag-stat-label">${escHtml(s.previews)}</div></div>
</div>
<div class="drawer-section-title">${escHtml(sec.undefined)}</div>
${listOrNone(dag.undefinedRefs, (x) => langPack.dagUndefItem(x.where, x.id))}
<div class="drawer-section-title">${escHtml(sec.forward)}</div>
${listOrNone(dag.forwardRefs, (x) => langPack.dagForwardItem(x.from, x.to, langPack.sourceKinds[x.sourceKind] || x.sourceKind))}
<div class="drawer-section-title">${escHtml(sec.cycles)}</div>
${listOrNone(dag.cycles, (x) => x)}
<div class="drawer-section-title">${escHtml(sec.previews)}</div>
${listOrNone(dag.previewRefs, (x) => langPack.dagPreviewItem(x.where, x.id))}`;
          return;
        }

        drawerTitle.textContent = langPack.drawerTitleRef;
        const info = dag.registry.get(view.id) || dag.extMap.get(view.id);
        if (!info) {
          drawerBody.innerHTML = `<p class="drawer-empty">${escHtml(langPack.drawerMissing(view.id))}</p>`;
          return;
        }

        const badge = langPack.kinds[info.kind] || info.kind;
        const metaText = langPack.drawerMeta(info.sec, info.id, info.external ? (info.chapter || "External") : null);
        const bodyHtml = info.external
          ? (info.html || renderer.renderRich(info.body || ""))
          : renderer.renderNodes(info.node.children, null);

        const depsArr = Array.from(info.deps || []);
        const usedByArr = Array.from(info.usedBy || []);

        const renderChips = (ids) =>
          `<div class="chip-list">${ids.map((cid) => {
            const ci = dag.registry.get(cid) || dag.extMap.get(cid);
            const cname = ci ? ci.name : cid;
            return `<button type="button" class="dep-chip" data-ref="${escHtml(cid)}">${renderer.renderRich(cname)}</button>`;
          }).join("")}</div>`;

        const depsHtml = depsArr.length > 0
          ? renderChips(depsArr)
          : `<p class="drawer-empty">${escHtml(langPack.emptyDeps[info.kind] || langPack.emptyDeps.theorem)}</p>`;

        const usedByHtml = usedByArr.length > 0
          ? renderChips(usedByArr)
          : `<p class="drawer-empty">${escHtml(langPack.drawerNoUsedBy)}</p>`;

        const jumpBtn = !info.external
          ? `<div style="margin-bottom:0.8rem"><button type="button" class="pbtn" data-jump-id="${escHtml(info.id)}">${escHtml(langPack.drawerJump)}</button></div>`
          : "";

        drawerBody.innerHTML = `
<div class="statement-head" style="margin-bottom:0.15rem">
  <span class="kind-badge">${escHtml(badge)}</span>
  <span class="statement-name">${renderer.renderRich(info.name)}</span>
</div>
<div class="drawer-meta">${escHtml(metaText)}</div>
${jumpBtn}
<div class="drawer-card">${bodyHtml}</div>
<div class="drawer-section-title">${escHtml(langPack.drawerDepsHeading)}</div>
${depsHtml}
<div class="drawer-section-title">${escHtml(langPack.drawerUsedByHeading)}</div>
${usedByHtml}`;
      }

      function pushView(view) {
        const top = historyStack[historyStack.length - 1];
        if (!top || top.type !== view.type || top.id !== view.id) {
          historyStack.push(view);
        }
        renderDrawerContent(view);
        openDrawer();
      }

      drawerBack.addEventListener("click", () => {
        if (historyStack.length > 1) {
          historyStack.pop();
          renderDrawerContent(historyStack[historyStack.length - 1]);
        }
      });
      drawerClose.addEventListener("click", closeDrawer);
      backdrop.addEventListener("click", closeDrawer);

      const btnToc = document.getElementById("btn-open-toc");
      if (btnToc) {
        btnToc.addEventListener("click", () => {
          historyStack = [];
          pushView({ type: "toc" });
        });
      }

      document.getElementById("btn-open-dag").addEventListener("click", () => {
        historyStack = [];
        pushView({ type: "dag" });
      });

      attachPracticeControllers(appEl, langPack);

      currentState = { lang, dag, ast, openDrawer, closeDrawer, pushView };

      if (prevDrawerOpen && prevHistory.length > 0) {
        historyStack = prevHistory;
        renderDrawerContent(historyStack[historyStack.length - 1]);
        openDrawer();
      } else {
        drawerIsOpen = false;
        historyStack = [];
      }

      if (prevAnchor) {
        requestAnimationFrame(() => restoreScrollAnchor(prevAnchor));
      }
    }

    // Delegated click handler on appEl (bound once across language switches)
    appEl.addEventListener("click", (e) => {
      if (!currentState) return;

      // Global Hide-Hints individual tap-to-peek (before [data-ref] so masked links never misfire)
      if (hideHintsOn) {
        const peekEl = e.target.closest(".calc-hint-inner, .calc-endnote");
        if (peekEl) {
          const proofBlock = peekEl.closest(".proof-block");
          if (!proofBlock || !proofBlock.classList.contains("practice-active")) {
            if (!peekEl.classList.contains("is-peeked")) {
              peekEl.classList.add("is-peeked");
              return;
            }
            // Already peeked: allow clicking inner [data-ref], otherwise toggle back to hidden
            if (!e.target.closest("[data-ref]")) {
              const sel = window.getSelection ? window.getSelection().toString() : "";
              if (sel.length === 0) {
                peekEl.classList.remove("is-peeked");
                return;
              }
            }
          }
        }
      }

      const tocBtn = e.target.closest("[data-toc-id]");
      if (tocBtn) {
        const target = document.getElementById(tocBtn.dataset.tocId);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          appEl.querySelectorAll(".toc-link.active").forEach((el) => el.classList.remove("active"));
          tocBtn.classList.add("active");
          if (window.innerWidth < 1200) currentState.closeDrawer();
        }
        return;
      }

      const refBtn = e.target.closest("[data-ref]");
      if (refBtn) {
        currentState.pushView({ type: "ref", id: refBtn.dataset.ref });
        return;
      }

      const jumpBtn = e.target.closest("[data-jump-id]");
      if (jumpBtn) {
        const target = document.getElementById("decl-" + jumpBtn.dataset.jumpId);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          target.classList.remove("flash-target");
          void target.offsetWidth;
          target.classList.add("flash-target");
          setTimeout(() => target.classList.remove("flash-target"), 1600);
          if (window.innerWidth < 1200) currentState.closeDrawer();
        }
        return;
      }

      // Close drawer when clicking outside drawer/topbar/interactive controls (desktop & Safari 14 safe)
      if (drawerIsOpen) {
        if (e.target.closest("#drawer") || e.target.closest(".topbar") || e.target.closest(".practice-bar") || e.target.closest("button, a")) {
          return;
        }
        const sel = window.getSelection ? window.getSelection().toString() : "";
        if (sel.length > 0) return;
        currentState.closeDrawer();
      }
    });

    // Keyboard support (Enter / Space) for tap-to-peek elements
    appEl.addEventListener("keydown", (e) => {
      if (!hideHintsOn || (e.key !== "Enter" && e.key !== " ")) return;
      const peekEl = e.target.closest(".calc-hint-inner, .calc-endnote");
      if (!peekEl || e.target !== peekEl) return;
      const proofBlock = peekEl.closest(".proof-block");
      if (proofBlock && proofBlock.classList.contains("practice-active")) return;
      e.preventDefault();
      peekEl.classList.toggle("is-peeked");
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawerIsOpen && currentState) {
        currentState.closeDrawer();
      }
    });

    renderChapter(currentLang, false);
    return {
      getState: () => currentState,
      setLang: (code) => {
        const c = normalizeLang(code);
        if (sources[c] && c !== currentLang) renderChapter(c, true);
      }
    };
  }

  global.BookEngine = {
    mount,
    registerChapter,
    registerRegistry,
    I18N,
    texToMathML: renderMath,
    renderDisplayMath,
    parseBlocks,
    analyzeDAG
  };
})(window);
