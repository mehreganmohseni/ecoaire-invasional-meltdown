/* EcoAIRE screening task: invasional meltdown in three freshwater studies.
   All content is loaded from data/studies.json, data/interpretation.json
   and data/diagrams.json.
   Text from the data is inserted with textContent only. */
(function () {
  'use strict';

  // Fixed interface wording. The grouping of studies into readings is the
  // author's interpretation and is labelled as such in the page.
  var READING_LABELS = {
    'kobak-2014': 'One-way help between invaders',
    'beggel-2016': 'Combined harm to a native species',
    'wundrow-2012': 'Mutual help between invaders'
  };

  var FRAMEWORK_HELP = {
    H: 'How the hypothesis is defined and which claim is tested.',
    O: 'What was varied and what was measured.',
    C: 'Where, with which organisms and for how long.',
    E: 'What was found and what the authors concluded.'
  };

  var TERMS = [
    ['Amphipod or gammarid', 'a small shrimp-like crustacean.'],
    ['Substratum', 'the material on the bottom, such as sand, stones or mussels.'],
    ['Facilitation', 'one species helps another.']
  ];

  // Notes added under specific chart rows (interface text written by the author, with a source).
  var CHART_NOTES = {
    'wundrow-2012': [{
      match: function (r) { return r.effect_on === 'alligatorweed' && r.condition === 'establishment'; },
      text: 'The authors report that establishment did not depend on the floating plants.',
      source: 'W7'
    }]
  };

  var CODING_LABELS = {
    coded_evidence: 'Coded evidence',
    type_of_interaction: 'Type of interaction',
    effect_description: 'Effect description',
    ecological_level: 'Ecological level',
    outcome_of_interaction: 'Outcome of interaction',
    habitat: 'Habitat',
    evidence_type: 'Evidence type',
    study_design: 'Study design',
    realism: 'Realism'
  };

  var S = null;          // studies.json
  var I = null;          // interpretation.json
  var D = null;          // diagrams.json
  var PASSAGES = {};     // passage id -> { study, passage }
  var STUDY = {};        // study id -> study
  var lastTrigger = null;

  /* ---------- small DOM helpers ---------- */

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'hidden') node.hidden = true;
        else node.setAttribute(k, v === true ? '' : v);
      });
    }
    for (var i = 2; i < arguments.length; i++) append(node, arguments[i]);
    return node;
  }

  // append(node, child1, child2, ...): accepts nodes, strings, arrays and empty values.
  function append(node) {
    for (var i = 1; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined || child === false) continue;
      if (Array.isArray(child)) { child.forEach(function (c) { append(node, c); }); continue; }
      if (typeof child === 'string' || typeof child === 'number') {
        node.appendChild(document.createTextNode(String(child)));
      } else {
        node.appendChild(child);
      }
    }
  }

  function $(id) { return document.getElementById(id); }

  function lastName(study) { return study.short.split(' ')[0]; }

  /* ---------- formatting ---------- */

  function pageText(pages, long) {
    if (!pages || !pages.length) return '';
    if (pages.length === 1) return (long ? 'page ' : 'p. ') + pages[0];
    return (long ? 'pages ' : 'pp. ') + pages[0] + '–' + pages[pages.length - 1];
  }

  function fmtPct(r) {
    return r.value + '%';
  }

  function fmtD(v) {
    var abs = Math.abs(v).toFixed(2);
    if (v < 0) return '−' + abs;
    if (v > 0) return '+' + abs;
    return abs;
  }

  function isPct(r) { return r.unit === '%'; }

  function resultLabel(r) {
    // Returns [line1 nodes, line2 text]
    if (isPct(r)) {
      return [[el('i', { text: r.species })], r.condition];
    }
    return [['Effect of ' + r.effect_of + ' on ' + r.effect_on], r.condition];
  }

  function resultValueText(r) {
    if (isPct(r)) {
      return fmtPct(r) + ' ' + r.measure.toLowerCase() + (r.sd !== undefined ? ' (SD ' + r.sd + ')' : '');
    }
    return 'd = ' + fmtD(r.value);
  }

  /* ---------- source buttons ---------- */

  // opts.value: a result number; the source panel highlights it in the quote.
  function srcButton(id, withStudy, opts) {
    var hit = PASSAGES[id];
    if (!hit) {
      return el('span', { class: 'src-missing', text: '[source ' + id + ' not found]' });
    }
    var p = hit.passage;
    var label = (withStudy ? lastName(hit.study) + ' ' : '') + pageText(p.pages);
    var aria = 'Source: ' + hit.study.short + ', ' + p.section + ', ' + pageText(p.pages, true);
    var b = el('button', {
      type: 'button',
      class: 'src-btn',
      'data-src': id,
      'data-value': opts && opts.value !== undefined ? String(opts.value) : null,
      'aria-label': aria,
      'aria-haspopup': 'dialog',
      title: hit.study.short + ', ' + p.section
    }, label);
    return b;
  }

  function srcButtons(ids, withStudy, opts) {
    var list = Array.isArray(ids) ? ids : [ids];
    var span = el('span', { class: 'src-group' });
    list.forEach(function (id) { span.appendChild(srcButton(id, withStudy, opts)); });
    return span;
  }

  function statement(text, sources, tag) {
    return el(tag || 'p', { class: 'stmt' }, text, ' ', srcButtons(sources));
  }

  /* ---------- source panel ---------- */

  /* ---------- number highlight in quotes ---------- */

  // A number token: an optional sign (+, minus sign U+2212 or hyphen) and digits.
  // Tokens glued to other digits or a decimal point are skipped (checked by hand,
  // without regex lookbehind, so older browsers can parse this file).
  var NUMBER_RE = /([+\u2212-]?)(\d+(?:\.\d+)?)/g;

  // Returns [start, end] of the single token in text whose value equals target,
  // or null if there is no match or more than one.
  function findNumber(text, target) {
    var t = Number(target);
    if (target === null || target === '' || !isFinite(t)) return null;
    var hits = [];
    var m;
    NUMBER_RE.lastIndex = 0;
    while ((m = NUMBER_RE.exec(text)) !== null) {
      var before = m.index > 0 ? text.charAt(m.index - 1) : '';
      var end = m.index + m[0].length;
      var after = text.slice(end, end + 2);
      if (/[\d.,]/.test(before)) continue;                 // part of a larger number
      if (/^\d/.test(after) || /^[.,]\d/.test(after)) continue;
      var sign = m[1];
      // A hyphen right after a letter is a word hyphen, not a sign.
      var wordHyphen = sign === '-' && /[A-Za-z]/.test(before);
      var neg = (sign === '\u2212' || sign === '-') && !wordHyphen;
      var v = Number(m[2]) * (neg ? -1 : 1);
      if (Math.abs(v - t) < 1e-9) {
        hits.push([wordHyphen ? m.index + 1 : m.index, end]);
      }
    }
    return hits.length === 1 ? hits[0] : null;
  }

  function quoteParagraph(text, value) {
    var para = el('p');
    var span = value !== undefined && value !== null ? findNumber(text, value) : null;
    if (!span) { para.textContent = text; return { node: para, marked: false }; }
    append(para,
      text.slice(0, span[0]),
      el('mark', { class: 'hl' }, text.slice(span[0], span[1])),
      text.slice(span[1])
    );
    return { node: para, marked: true };
  }

  function openSource(id, trigger) {
    var hit = PASSAGES[id];
    if (!hit) return;
    var st = hit.study;
    var p = hit.passage;
    var dlg = $('source-panel');
    var box = $('source-content');
    lastTrigger = trigger || null;

    $('source-title').textContent = st.short;
    box.textContent = '';

    append(box, el('p', { class: 'panel-sub', text: st.title }));

    var meta = el('dl', { class: 'panel-meta' },
      el('dt', { text: 'Section' }), el('dd', { text: p.section }),
      el('dt', { text: 'Journal page' }), el('dd', { text: p.pages.join(', ') }),
      p.pdf_pages ? [el('dt', { text: 'PDF page' }), el('dd', { text: p.pdf_pages.join(', ') })] : null,
      el('dt', { text: 'Part' }), el('dd', { text: p.part + ': ' + (S.framework[p.part] || '') })
    );
    append(box, meta);

    if (p.quote) {
      var value = trigger && trigger.getAttribute ? trigger.getAttribute('data-value') : null;
      var q = quoteParagraph(p.quote, value);
      if (q.marked) {
        append(box, el('p', { class: 'panel-hl-note' },
          el('mark', { class: 'hl', 'aria-hidden': 'true', text: 'Highlighted' }),
          ' the value you opened this passage from.'));
      }
      append(box, el('blockquote', { class: 'panel-quote' }, q.node));
    } else if (p.table) {
      var tbody = el('tbody');
      Object.keys(p.table).forEach(function (effect) {
        var row = p.table[effect];
        tbody.appendChild(el('tr', null,
          el('th', { scope: 'row', text: effect }),
          el('td', { text: String(row.F) }),
          el('td', { text: String(row.P) })
        ));
      });
      append(box, el('div', { class: 'panel-table-wrap' },
        el('p', { class: 'panel-table-note', text: 'This source is a table in the paper, not a quote. Values as given in ' + p.section + '.' }),
        el('table', { class: 'panel-table' },
          el('caption', { text: p.section + ', ' + st.short }),
          el('thead', null, el('tr', null,
            el('th', { scope: 'col', text: 'Effect' }),
            el('th', { scope: 'col', text: 'F' }),
            el('th', { scope: 'col', text: 'P' }))),
          tbody)
      ));
    }

    if (p.see_also && p.see_also.length) {
      append(box, el('p', { class: 'panel-see' }, 'See also in the paper: ' + p.see_also.join(', ')));
    }

    append(box, el('p', { class: 'panel-doi' },
      'DOI: ',
      el('a', { href: st.url, target: '_blank', rel: 'noopener noreferrer' }, st.doi),
      el('span', { class: 'sr-only', text: ' (opens in a new tab)' })
    ));

    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
    $('source-close').focus();
  }

  function closeSource() {
    var dlg = $('source-panel');
    if (typeof dlg.close === 'function') { if (dlg.open) dlg.close(); }
    else { dlg.removeAttribute('open'); restoreFocus(); }
  }

  function restoreFocus() {
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
    lastTrigger = null;
  }

  function setupPanel() {
    var dlg = $('source-panel');
    $('source-close').addEventListener('click', closeSource);
    dlg.addEventListener('close', restoreFocus);
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) closeSource(); // click on the backdrop
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.src-btn') : null;
      if (b) openSource(b.getAttribute('data-src'), b);
    });
  }

  /* ---------- 1. intro ---------- */

  function renderIntro() {
    var h = S.hypothesis;
    var body = $('intro-body');

    append(body, el('p', { class: 'question', text: 'Three studies use the same hypothesis name, but do they test the same thing?' }));

    append(body, el('aside', { class: 'short-answer', 'aria-label': 'Short answer' },
      el('span', { class: 'badge badge-interp', text: 'My interpretation' }),
      el('p', { text: I.main_message.text }),
      el('a', { href: '#message' }, 'Read the main message in section 6')
    ));

    append(body, el('figure', { class: 'definition' },
      el('p', { class: 'definition-name' }, h.name, ' ', el('span', { class: 'code-chip', text: h.code })),
      el('blockquote', null, el('p', { text: h.definition })),
      el('figcaption', null,
        'Definition from ',
        el('a', { href: h.source.url, target: '_blank', rel: 'noopener noreferrer' }, h.source.name),
        ' (',
        el('a', { href: h.source.spreadsheet, target: '_blank', rel: 'noopener noreferrer' }, 'spreadsheet for this hypothesis, .xlsx'),
        ')'
      )
    ));

    var studies = el('ul', { class: 'study-list' });
    S.studies.forEach(function (st) {
      studies.appendChild(el('li', { class: 'study-chip study-' + st.id },
        el('span', { class: 'study-chip-name', text: st.short }),
        el('span', { class: 'study-chip-title', text: st.title }),
        el('span', { class: 'study-chip-journal', text: st.journal })
      ));
    });
    append(body, el('h3', { text: 'The three studies' }), studies);

    var fw = el('dl', { class: 'framework' });
    Object.keys(S.framework).forEach(function (k) {
      fw.appendChild(el('div', { class: 'framework-item' },
        el('dt', null, el('span', { class: 'fw-letter', text: k }), ' ', S.framework[k]),
        el('dd', { text: FRAMEWORK_HELP[k] || '' })
      ));
    });
    append(body, el('h3', { text: 'How the studies are compared' }), fw);

    var demo = el('span', { class: 'src-btn src-btn-demo', 'aria-hidden': 'true', text: 'p. 402' });
    append(body, el('div', { class: 'howto' },
      el('h3', { text: 'How to read this page' }),
      el('ul', null,
        el('li', null, 'A page button such as ', demo, ' next to a statement or number opens the original passage, with its section, page and DOI link.'),
        el('li', null, 'Content from the papers is shown on white or light grey backgrounds.'),
        el('li', null, 'My own interpretation is shown in ', el('span', { class: 'interp-sample', text: 'amber boxes with a dashed border' }), ' and is marked with a badge.')
      ),
      el('h4', { text: 'Terms' }),
      el('dl', { class: 'terms' },
        TERMS.map(function (t) { return el('div', { class: 'term' }, el('dt', { text: t[0] }), el('dd', { text: t[1] })); })
      )
    ));
  }

  /* ---------- 2. readings ---------- */

  function renderReadings() {
    var body = $('readings-body');
    var tablist = el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Three readings of the hypothesis' });
    var panels = [];
    var tabs = [];

    S.studies.forEach(function (st, i) {
      var tab = el('button', {
        type: 'button',
        role: 'tab',
        id: 'tab-' + st.id,
        class: 'tab study-' + st.id,
        'aria-controls': 'panel-' + st.id,
        'aria-selected': i === 0 ? 'true' : 'false',
        tabindex: i === 0 ? '0' : '-1'
      },
        el('span', { class: 'tab-label', text: READING_LABELS[st.id] || st.short }),
        el('span', { class: 'tab-study', text: st.short })
      );
      tabs.push(tab);
      tablist.appendChild(tab);
      panels.push(readingPanel(st, i !== 0));
    });

    function select(idx, focus) {
      tabs.forEach(function (t, j) {
        var on = j === idx;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        panels[j].hidden = !on;
      });
      if (focus) tabs[idx].focus();
    }

    tabs.forEach(function (t, idx) {
      t.addEventListener('click', function () { select(idx, false); });
      t.addEventListener('keydown', function (e) {
        var n = tabs.length, next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % n;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + n) % n;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = n - 1;
        if (next !== null) { e.preventDefault(); select(next, true); }
      });
    });

    append(body, tablist, panels);
  }

  function readingPanel(st, hidden) {
    var panel = el('div', {
      role: 'tabpanel',
      id: 'panel-' + st.id,
      class: 'tabpanel study-' + st.id,
      'aria-labelledby': 'tab-' + st.id,
      tabindex: '0',
      hidden: hidden
    });

    append(panel, el('div', { class: 'panel-header' },
      el('h3', null, st.short),
      el('p', { class: 'paper-title', text: st.title }),
      el('p', { class: 'paper-journal', text: st.journal + ' ' + st.volume + ': ' + st.pages })
    ));

    var diagram = diagramFor(st);
    if (diagram) append(panel, diagram);

    var species = el('ul', { class: 'species' });
    st.species.forEach(function (sp) {
      species.appendChild(el('li', { class: 'species-item origin-' + sp.origin.replace(/[^a-z]/gi, '') },
        el('i', { text: sp.name }),
        sp.common ? ' (' + sp.common + ')' : '',
        el('span', { class: 'species-tags', text: sp.origin + ', ' + sp.role })
      ));
    });

    var results = el('ul', { class: 'result-list' });
    st.E.results.forEach(function (r) {
      var lab = resultLabel(r);
      results.appendChild(el('li', null,
        lab[0], ', ', lab[1], ': ',
        el('strong', { text: resultValueText(r) }), ' ',
        srcButtons(r.source, false, { value: r.value })
      ));
    });

    var findings = el('ul', { class: 'finding-list' });
    st.E.findings.forEach(function (f) { findings.appendChild(statement(f.text, f.sources, 'li')); });

    var grid = el('div', { class: 'reading-grid' },
      el('div', { class: 'reading-block' },
        el('h4', { text: 'What was tested' }),
        statement(st.H.tested.text, st.H.tested.sources),
        el('h4', { text: 'Species' }),
        species
      ),
      el('div', { class: 'reading-block' },
        el('h4', { text: 'Main results' }),
        results,
        findings
      ),
      el('div', { class: 'reading-block' },
        el('h4', { text: "Authors' conclusion" }),
        el('blockquote', { class: 'conclusion' },
          el('p', { text: st.E.authors_conclusion.quote }),
          el('footer', null, srcButtons(st.E.authors_conclusion.source))
        )
      ),
      codingBlock(st)
    );
    append(panel, grid);
    return panel;
  }

  /* ---------- who-affects-whom diagrams ---------- */

  // Plain-text name with origin, used in the text alternative.
  function nodeText(n) {
    var name = n.label ? n.label + (n.latin ? ' (' + n.latin + ')' : '') : n.latin;
    if (n.detail) name += ' (' + n.detail + ')';
    return name + ', ' + n.origin;
  }

  function joinAnd(list) {
    if (list.length < 2) return list.join('');
    return list.slice(0, -1).join('; ') + ' and ' + list[list.length - 1];
  }

  function nodeBox(n) {
    return el('span', { class: 'dg-node kind-' + n.kind + ' origin-' + n.origin.replace(/[^a-z]/gi, '') },
      n.label ? el('span', { class: 'dg-name', text: n.label }) : el('i', { class: 'dg-name', text: n.latin }),
      n.label && n.latin ? el('i', { class: 'dg-latin', text: n.latin }) : null,
      n.detail ? el('span', { class: 'dg-latin', text: n.detail }) : null,
      el('span', { class: 'dg-origin', text: n.origin })
    );
  }

  function diagramFor(st) {
    var d = D && D.diagrams ? D.diagrams[st.id] : null;
    if (!d) return null;
    var list = el('ol', { class: 'dg-relations' });
    d.relations.forEach(function (r) {
      var from = r.from.map(function (id) { return d.nodes[id]; });
      var to = r.to.map(function (id) { return d.nodes[id]; });
      var sentence = joinAnd(from.map(nodeText)) + ': ' + r.label + ': ' + joinAnd(to.map(nodeText)) +
        (r.condition ? ' (' + r.condition + ')' : '') + '.';
      list.appendChild(el('li', { class: 'dg-rel' },
        el('span', { class: 'sr-only', text: sentence }),
        el('span', { class: 'dg-side dg-from', 'aria-hidden': 'true' }, from.map(nodeBox)),
        el('span', { class: 'dg-arrow', 'aria-hidden': 'true' },
          el('span', { class: 'dg-label', text: r.label }),
          el('span', { class: 'dg-line' }),
          r.condition ? el('span', { class: 'dg-cond', text: r.condition }) : null
        ),
        el('span', { class: 'dg-side dg-to', 'aria-hidden': 'true' }, to.map(nodeBox)),
        el('span', { class: 'dg-src' }, srcButtons(r.sources))
      ));
    });
    return el('figure', { class: 'diagram', 'aria-label': 'Who affects whom in ' + st.short },
      el('h4', { text: 'Who affects whom' }),
      list,
      el('figcaption', { class: 'small', text: D.note })
    );
  }

  function codingBlock(st) {
    var c = st.hi_knowledge_coding;
    var dl = el('dl', { class: 'coding' });
    Object.keys(CODING_LABELS).forEach(function (k) {
      if (c[k] === undefined) return;
      dl.appendChild(el('div', { class: 'coding-row' + (k === 'coded_evidence' ? ' coding-key' : '') },
        el('dt', { text: CODING_LABELS[k] }),
        el('dd', { text: String(c[k]) })
      ));
    });
    return el('div', { class: 'reading-block coding-block' },
      el('h4', { text: 'Hi Knowledge coding' }),
      el('p', { class: 'small' },
        'As coded in row ' + c.sheet_row + ' of the ',
        el('a', { href: S.hypothesis.source.spreadsheet, target: '_blank', rel: 'noopener noreferrer' }, 'Hi Knowledge spreadsheet'),
        '. Values are shown as written there.'
      ),
      dl
    );
  }

  /* ---------- 3. comparison table ---------- */

  var TABLE_ROWS = [
    { group: 'H', rows: [
      { label: 'Stated definition', get: function (s) { return [s.H.definition]; } },
      { label: 'Tested claim', get: function (s) { return [s.H.tested]; } }
    ] },
    { group: 'O', rows: [
      { label: 'Predictors', get: function (s) { return s.O.predictors; } },
      { label: 'Response', get: function (s) { return [s.O.response]; } },
      { label: 'Design', get: function (s) { return [s.O.design]; } }
    ] },
    { group: 'C', rows: [
      { label: 'Setting', get: function (s) { return [s.C.setting]; } },
      { label: 'Organisms', get: function (s) { return [s.C.organisms]; } },
      { label: 'Duration', get: function (s) { return [s.C.duration]; } }
    ] },
    { group: 'E', rows: [
      { label: 'Findings', get: function (s) { return s.E.findings; } },
      { label: "Authors' conclusion", get: function (s) {
        return [{ text: s.E.authors_conclusion.quote, sources: [s.E.authors_conclusion.source], quote: true }];
      } }
    ] }
  ];

  function renderCompare() {
    var body = $('compare-body');
    var nStudies = S.studies.length;

    function checkbox(name, value, text, cls) {
      var id = 'f-' + name + '-' + value;
      return el('label', { class: 'check ' + (cls || ''), for: id },
        el('input', { type: 'checkbox', id: id, name: name, value: value, checked: true }),
        el('span', { text: text })
      );
    }

    var rowFilter = el('fieldset', { class: 'filter' }, el('legend', { text: 'Show rows' }));
    Object.keys(S.framework).forEach(function (k) {
      rowFilter.appendChild(checkbox('row', k, k + ': ' + S.framework[k]));
    });
    var studyFilter = el('fieldset', { class: 'filter' }, el('legend', { text: 'Show studies' }));
    S.studies.forEach(function (st) {
      studyFilter.appendChild(checkbox('study', st.id, st.short, 'study-' + st.id));
    });
    var status = el('p', { class: 'filter-status', role: 'status', 'aria-live': 'polite' });

    var table = el('table', { class: 'compare-table' },
      el('caption', { class: 'sr-only', text: 'Comparison of the three studies by Hypothesis, Operationalization, Context and Evidence' })
    );
    var headRow = el('tr', null, el('th', { scope: 'col', class: 'aspect-col', text: 'Aspect' }));
    S.studies.forEach(function (st) {
      headRow.appendChild(el('th', { scope: 'col', class: 'study-col study-' + st.id, 'data-study': st.id, text: st.short }));
    });
    table.appendChild(el('thead', null, headRow));

    TABLE_ROWS.forEach(function (g) {
      var tb = el('tbody', { 'data-group': g.group });
      tb.appendChild(el('tr', { class: 'group-row' },
        el('th', { scope: 'colgroup', colspan: String(nStudies + 1), class: 'group-head' },
          el('span', { class: 'fw-letter', text: g.group }), ' ', S.framework[g.group])
      ));
      g.rows.forEach(function (r) {
        var tr = el('tr', null, el('th', { scope: 'row', class: 'row-head', text: r.label }));
        S.studies.forEach(function (st) {
          var items = r.get(st);
          var td = el('td', { 'data-study': st.id, 'data-label': st.short, class: 'study-' + st.id });
          var content;
          if (items.length > 1) {
            content = el('ul', { class: 'cell-list' });
            items.forEach(function (it) { content.appendChild(statement(it.text, it.sources, 'li')); });
          } else {
            var it = items[0];
            content = it.quote
              ? el('blockquote', { class: 'cell-quote' }, el('p', null, it.text, ' ', srcButtons(it.sources)))
              : statement(it.text, it.sources);
          }
          td.appendChild(el('span', { class: 'cell-study', 'aria-hidden': 'true', text: st.short }));
          td.appendChild(content);
          tr.appendChild(td);
        });
        tb.appendChild(tr);
      });
      table.appendChild(tb);
    });

    var empty = el('p', { class: 'empty-state', hidden: true, text: 'Select at least one row and one study to see the table.' });

    function apply() {
      var rows = Array.prototype.map.call(rowFilter.querySelectorAll('input:checked'), function (i) { return i.value; });
      var studies = Array.prototype.map.call(studyFilter.querySelectorAll('input:checked'), function (i) { return i.value; });
      table.querySelectorAll('tbody').forEach(function (tb) {
        tb.hidden = rows.indexOf(tb.getAttribute('data-group')) === -1;
      });
      table.querySelectorAll('[data-study]').forEach(function (c) {
        c.hidden = studies.indexOf(c.getAttribute('data-study')) === -1;
      });
      table.querySelectorAll('.group-head').forEach(function (th) {
        th.setAttribute('colspan', String(studies.length + 1));
      });
      var none = !rows.length || !studies.length;
      table.hidden = none;
      empty.hidden = !none;
      status.textContent = none
        ? 'Nothing selected.'
        : 'Showing ' + rows.length + ' of 4 parts for ' + studies.length + ' of ' + nStudies + ' studies.';
    }

    rowFilter.addEventListener('change', apply);
    studyFilter.addEventListener('change', apply);

    append(body,
      el('div', { class: 'filters' }, rowFilter, studyFilter),
      status,
      el('div', { class: 'table-wrap' }, table, empty)
    );
    apply();
  }

  /* ---------- 4. results charts ---------- */

  function renderResults() {
    var body = $('results-body');
    S.studies.forEach(function (st) { body.appendChild(chartFor(st)); });
  }

  function chartFor(st) {
    var res = st.E.results;
    var pct = res.every(isPct);
    var hasSd = res.some(function (r) { return r.sd !== undefined; });
    var titleId = 'chart-title-' + st.id;

    var fig = el('figure', {
      class: 'chart-card study-' + st.id + (pct ? ' chart-pct' : ' chart-d') + (hasSd ? ' chart-sd' : ''),
      'aria-labelledby': titleId
    });

    var unitText = pct ? (res[0].measure + ' (' + res[0].unit + ')') : (res[0].measure + ' (' + res[0].unit + ')');
    append(fig, el('figcaption', null,
      el('h3', { id: titleId, text: st.short }),
      el('p', { class: 'chart-unit' }, 'Scale: ', el('strong', { text: unitText })),
      el('p', { class: 'chart-measured' }, 'Measured: ' + st.O.response.text + ' ', srcButtons(st.O.response.sources))
    ));

    var max, min, ticks;
    if (pct) {
      min = 0; max = 100; ticks = [0, 50, 100];
    } else {
      var m = Math.max.apply(null, res.map(function (r) { return Math.abs(r.value); }));
      max = Math.ceil(m / 2) * 2; min = -max;
      ticks = [min, min / 2, 0, max / 2, max];
    }
    function pos(v) { return (v - min) / (max - min) * 100; }

    var rows = el('ul', { class: 'chart-rows' });
    res.forEach(function (r, i) {
      if (pct && i > 0 && res[i - 1].condition === 'all substrata' && r.condition !== 'all substrata') {
        rows.appendChild(el('li', { class: 'chart-sep', 'aria-hidden': 'true' }));
      }
      var lab = resultLabel(r);
      var bar;
      if (pct) {
        bar = el('span', { class: 'bar', style: 'width:' + pos(r.value) + '%' });
      } else {
        var zero = pos(0), p = pos(r.value);
        var left = Math.min(zero, p), width = Math.abs(p - zero);
        bar = el('span', {
          class: 'bar ' + (r.value < 0 ? 'bar-neg' : 'bar-pos'),
          style: 'left:' + left + '%;width:' + width + '%'
        });
      }
      var value;
      if (pct) {
        value = el('span', { class: 'chart-val' },
          el('span', { class: 'val-main', text: fmtPct(r) }),
          r.sd !== undefined ? el('span', { class: 'val-sd', text: '(SD ' + r.sd + ')' }) : null
        );
      } else {
        value = el('span', { class: 'chart-val' },
          el('span', { class: 'val-main', text: 'd = ' + fmtD(r.value) }),
          el('span', { class: 'sr-only', text: r.value < 0 ? ' (negative direction)' : ' (positive direction)' })
        );
      }
      var notes = (CHART_NOTES[st.id] || []).filter(function (n) { return n.match(r); });
      rows.appendChild(el('li', { class: 'chart-row' },
        el('span', { class: 'chart-label' },
          el('span', { class: 'chart-label-main' }, lab[0]),
          el('span', { class: 'chart-label-cond', text: lab[1] })
        ),
        el('span', { class: 'track' + (pct ? '' : ' track-d'), 'aria-hidden': 'true' }, bar),
        value,
        el('span', { class: 'chart-src' }, srcButtons(r.source, false, { value: r.value })),
        notes.map(function (n) {
          return el('span', { class: 'chart-note' }, n.text, ' ', srcButtons(n.source));
        })
      ));
    });

    var axis = el('div', { class: 'chart-axis', 'aria-hidden': 'true' });
    var tickBox = el('span', { class: 'axis-ticks' });
    ticks.forEach(function (t) {
      tickBox.appendChild(el('span', { class: 'tick' + (t === 0 && !pct ? ' tick-zero' : ''), style: 'left:' + pos(t) + '%' },
        pct ? t + '%' : (t === 0 ? '0' : fmtD(t).replace('.00', ''))));
    });
    axis.appendChild(tickBox);

    append(fig, rows, axis);

    if (!pct) {
      append(fig, el('p', { class: 'axis-legend' },
        el('span', { class: 'legend-neg' }, el('span', { class: 'swatch swatch-neg', 'aria-hidden': 'true' }), 'Below 0: negative direction'),
        el('span', { class: 'legend-pos' }, el('span', { class: 'swatch swatch-pos', 'aria-hidden': 'true' }), 'Above 0: positive direction')
      ));
    }

    var findings = el('ul', { class: 'finding-list' });
    st.E.findings.forEach(function (f) { findings.appendChild(statement(f.text, f.sources, 'li')); });
    append(fig, el('div', { class: 'chart-findings' },
      el('h4', { text: 'Findings from the paper' }),
      findings
    ));
    return fig;
  }

  /* ---------- 5. interpretation ---------- */

  function renderInterpretation() {
    var body = $('interp-body');
    var types = Object.keys(I.types);

    append(body, el('div', { class: 'interp-intro' },
      el('span', { class: 'badge badge-interp', text: 'Interpretation, not from the papers' }),
      el('p', { text: I.note })
    ));

    if (I.claims && I.claims.length) append(body, claimsTable());

    var legend = el('dl', { class: 'type-legend' });
    types.forEach(function (t) {
      legend.appendChild(el('div', { class: 'type-item type-' + t },
        el('dt', { text: cap(t) }),
        el('dd', { text: I.types[t] })
      ));
    });
    append(body, legend);

    var filter = el('div', { class: 'type-filter', role: 'group', 'aria-label': 'Filter differences by type' });
    var opts = ['all'].concat(types);
    var buttons = opts.map(function (t) {
      var count = t === 'all' ? I.differences.length : I.differences.filter(function (d) { return d.type === t; }).length;
      var b = el('button', { type: 'button', class: 'chip', 'aria-pressed': t === 'all' ? 'true' : 'false', 'data-type': t },
        (t === 'all' ? 'All' : cap(t)) + ' (' + count + ')');
      filter.appendChild(b);
      return b;
    });
    var status = el('p', { class: 'filter-status', role: 'status', 'aria-live': 'polite' });

    var list = el('div', { class: 'interp-list' });
    I.differences.forEach(function (d) {
      list.appendChild(el('article', { class: 'interp-card type-' + d.type, 'data-type': d.type, 'aria-labelledby': 'd-' + d.id },
        el('div', { class: 'card-top' },
          el('span', { class: 'type-tag type-' + d.type, text: cap(d.type) }),
          el('span', { class: 'card-id', text: d.id })
        ),
        el('h3', { id: 'd-' + d.id, text: d.title }),
        el('p', { class: 'card-studies' }, 'Studies: ' + d.studies.map(function (id) { return STUDY[id] ? STUDY[id].short : id; }).join(', ')),
        el('dl', { class: 'card-body' },
          el('dt', { text: 'Difference' }), el('dd', { text: d.difference }),
          el('dt', { text: 'Reason' }), el('dd', { text: d.reason })
        ),
        el('p', { class: 'card-sources' }, el('span', { class: 'small', text: 'Based on: ' }), srcButtons(d.sources, true))
      ));
    });

    function apply(t) {
      buttons.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-type') === t ? 'true' : 'false'); });
      var shown = 0;
      list.querySelectorAll('.interp-card').forEach(function (c) {
        var on = t === 'all' || c.getAttribute('data-type') === t;
        c.hidden = !on;
        if (on) shown++;
      });
      status.textContent = 'Showing ' + shown + ' of ' + I.differences.length + ' differences' + (t === 'all' ? '.' : ' (' + t + ').');
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () { apply(b.getAttribute('data-type')); });
    });

    append(body, filter, status, list);
    apply('all');
  }

  var STATUS_MARK = { 'tested': '\u2713', 'not-tested': '\u2715', 'not-the-main-question': '\u2013' };

  function statusKey(status) { return String(status).toLowerCase().replace(/[^a-z]+/g, '-'); }

  // 3 x 3 table: claims (rows) by studies (columns). Each cell is a disclosure
  // that shows the status in words and opens to the text and source buttons.
  function claimsTable() {
    var table = el('table', { class: 'claims-table' },
      el('caption', { class: 'sr-only', text: 'Which study tested which claim? Open a cell to see the reason and its sources.' })
    );
    var head = el('tr', null, el('th', { scope: 'col', class: 'claim-col', text: 'Claim' }));
    S.studies.forEach(function (st) {
      head.appendChild(el('th', { scope: 'col', class: 'study-' + st.id, text: st.short }));
    });
    table.appendChild(el('thead', null, head));

    var tbody = el('tbody');
    I.claims.forEach(function (c) {
      var tr = el('tr', null, el('th', { scope: 'row', class: 'claim-head' },
        el('span', { class: 'card-id', text: c.id }), ' ', c.claim));
      S.studies.forEach(function (st) {
        var cell = c.studies[st.id];
        var td = el('td', { class: 'study-' + st.id });
        if (cell) {
          var key = statusKey(cell.status);
          td.appendChild(el('details', { class: 'claim-cell status-' + key },
            el('summary', null,
              el('span', { class: 'cell-study', 'aria-hidden': 'true', text: st.short }),
              el('span', { class: 'status-pill' },
                el('span', { class: 'status-mark', 'aria-hidden': 'true', text: STATUS_MARK[key] || '' }),
                cell.status),
              el('span', { class: 'sr-only', text: ': ' + st.short + ', ' + c.claim })
            ),
            el('div', { class: 'claim-body' },
              el('p', { text: cell.text }),
              srcButtons(cell.sources)
            )
          ));
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    return el('div', { class: 'claims' },
      el('h3', { id: 'claims-title', text: 'Which study tested which claim?' }),
      el('p', { class: 'small', text: 'Open a cell to see the reason and the passages behind it.' }),
      el('div', { class: 'claims-wrap' }, table)
    );
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ---------- 6. main message and references ---------- */

  function renderMessage() {
    var body = $('message-body');
    var m = I.main_message;

    append(body, el('article', { class: 'interp-card message-card', 'aria-labelledby': 'm-title' },
      el('div', { class: 'card-top' },
        el('span', { class: 'badge badge-interp', text: 'My interpretation' }),
        el('span', { class: 'card-id', text: m.id })
      ),
      el('h3', { id: 'm-title', text: m.title }),
      el('p', { class: 'message-text', text: m.text }),
      el('p', { class: 'message-example' }, el('strong', { text: 'Example. ' }), m.example),
      el('p', { class: 'card-studies' }, 'Studies: ' + m.studies.map(function (id) { return STUDY[id] ? STUDY[id].short : id; }).join(', ')),
      el('p', { class: 'card-sources' }, el('span', { class: 'small', text: 'Based on: ' }), srcButtons(m.sources, true))
    ));

    var refs = el('ol', { class: 'refs' });
    S.studies.slice().sort(function (a, b) { return a.short.localeCompare(b.short); }).forEach(function (st) {
      refs.appendChild(el('li', null,
        st.authors.join(', ') + ' (' + st.year + '). ' + st.title + '. ',
        el('i', { text: st.journal }),
        ' ' + st.volume + ': ' + st.pages + '. ',
        el('a', { href: st.url, target: '_blank', rel: 'noopener noreferrer' }, 'doi:' + st.doi)
      ));
    });
    var h = S.hypothesis;
    refs.appendChild(el('li', null,
      h.source.name + '. ',
      el('a', { href: h.source.url, target: '_blank', rel: 'noopener noreferrer' }, h.source.url),
      '. Spreadsheet: ',
      el('a', { href: h.source.spreadsheet, target: '_blank', rel: 'noopener noreferrer' }, 'Hi-K_Invasional_meltdown.xlsx'),
      '.'
    ));

    append(body,
      el('h3', { class: 'refs-title', text: 'References' }),
      refs,
      el('p', { class: 'small data-note' },
        'All content on this page is loaded from ',
        el('a', { href: 'data/studies.json' }, 'data/studies.json'),
        ' (taken from the papers), ',
        el('a', { href: 'data/diagrams.json' }, 'data/diagrams.json'),
        ' (relations taken from the papers) and ',
        el('a', { href: 'data/interpretation.json' }, 'data/interpretation.json'),
        ' (my interpretation).'
      )
    );
  }

  /* ---------- sticky section menu ---------- */

  function setupNav() {
    var nav = $('section-nav');
    if (!nav) return;
    var list = nav.querySelector('.nav-list');
    var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
    var sections = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var current = null;

    function navHeight() { return nav.getBoundingClientRect().height; }

    // Keep the scroll offset equal to the menu height, so headings are never covered.
    function setOffset() {
      document.documentElement.style.setProperty('--nav-h', Math.ceil(navHeight()) + 'px');
    }

    function mark() {
      var line = navHeight() + 24;
      var idx = 0;
      sections.forEach(function (s, i) {
        if (s && !s.hidden && s.getBoundingClientRect().top <= line) idx = i;
      });
      // At the very bottom of the page, the last section is the current one.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) idx = sections.length - 1;
      if (idx === current) return;
      current = idx;
      links.forEach(function (a, i) {
        if (i === idx) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
      // On phones the menu is one scrollable row: keep the current link in view
      // without moving the page.
      var a = links[idx];
      if (list.scrollWidth > list.clientWidth) {
        var left = a.offsetLeft - (list.clientWidth - a.offsetWidth) / 2;
        list.scrollLeft = Math.max(0, left);
      }
    }

    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () { ticking = false; mark(); });
    }, { passive: true });
    window.addEventListener('resize', function () { setOffset(); mark(); });

    // Move keyboard focus to the target section, so Tab continues from there.
    links.forEach(function (a) {
      a.addEventListener('click', function () {
        var target = document.getElementById(a.getAttribute('href').slice(1));
        if (!target) return;
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      });
    });

    setOffset();
    mark();
  }

  /* ---------- boot ---------- */

  function getJSON(path) {
    return fetch(path).then(function (r) {
      if (!r.ok) throw new Error(path + ': HTTP ' + r.status);
      return r.json();
    });
  }

  function indexPassages() {
    S.studies.forEach(function (st) {
      STUDY[st.id] = st;
      st.passages.forEach(function (p) { PASSAGES[p.id] = { study: st, passage: p }; });
    });
  }

  function showError(err) {
    var box = $('load-status');
    box.className = 'wrap load-status load-error';
    box.setAttribute('role', 'alert');
    box.textContent = '';
    append(box,
      el('strong', { text: 'The study data could not be loaded. ' }),
      location.protocol === 'file:'
        ? 'This page reads its content from JSON files, which browsers block when a page is opened directly from disk. Please open it through a web server, for example GitHub Pages or a local server.'
        : 'Please reload the page. (' + (err && err.message ? err.message : 'unknown error') + ')'
    );
  }

  function boot() {
    setupPanel();
    Promise.all([getJSON('data/studies.json'), getJSON('data/interpretation.json'), getJSON('data/diagrams.json')])
      .then(function (data) {
        S = data[0];
        I = data[1];
        D = data[2];
        indexPassages();
        renderIntro();
        renderReadings();
        renderCompare();
        renderResults();
        renderInterpretation();
        renderMessage();
        $('load-status').remove();
        document.querySelectorAll('main > .section').forEach(function (s) { s.hidden = false; });
        setupNav();
        if (location.hash) {
          var target = document.getElementById(location.hash.slice(1));
          if (target) target.scrollIntoView();
        }
      })
      .catch(showError);
  }

  // Read-only hook for automated checks.
  window.EcoAIRE = Object.freeze({ findNumber: findNumber });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
