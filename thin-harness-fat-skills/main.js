/**
 * CODEBASE-TO-COURSE — COMPLETE JS ENGINE
 * Copy this file verbatim into the course output directory.
 * Never regenerate it. It handles all interactivity generically.
 *
 * Engines included:
 *  - Navigation & progress bar
 *  - Scroll-triggered reveal animations
 *  - Keyboard navigation
 *  - Glossary tooltips
 *  - Quiz (multiple-choice & scenario)
 *  - Drag-and-drop matching
 *  - Group chat animation
 *  - Data flow / message flow animation
 *  - Architecture diagram
 *  - "Spot the bug" challenge
 *  - Layer toggle
 */
(function () {
  'use strict';

  /* ── HELPERS ──────────────────────────────────────────────── */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }

  /* ── NAVIGATION & PROGRESS BAR ────────────────────────────── */
  const progressBar = $('#progress-bar');
  const navDots     = $$('.nav-dot');
  const modules     = $$('.module');

  function updateProgress() {
    if (!progressBar) return;
    const scrollTop    = window.scrollY;
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct          = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
    progressBar.style.width = pct + '%';
    progressBar.setAttribute('aria-valuenow', Math.round(pct));
    updateNavDots();
  }

  function updateNavDots() {
    const scrollMid = window.scrollY + window.innerHeight / 2;
    modules.forEach((mod, i) => {
      const dot = navDots[i];
      if (!dot) return;
      const top    = mod.offsetTop;
      const bottom = top + mod.offsetHeight;
      if (scrollMid >= top && scrollMid < bottom) {
        dot.classList.add('active');
        dot.classList.remove('visited');
      } else if (window.scrollY + window.innerHeight > top) {
        dot.classList.remove('active');
        dot.classList.add('visited');
      } else {
        dot.classList.remove('active', 'visited');
      }
    });
  }

  window.addEventListener('scroll', () => requestAnimationFrame(updateProgress), { passive: true });
  updateProgress();

  // Nav dot click → scroll to module
  navDots.forEach(dot => {
    dot.addEventListener('click', () => {
      const target = $('#' + dot.dataset.target);
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  });

  /* ── KEYBOARD NAVIGATION ───────────────────────────────────── */
  function currentModuleIndex() {
    const scrollMid = window.scrollY + window.innerHeight / 2;
    for (let i = 0; i < modules.length; i++) {
      const top    = modules[i].offsetTop;
      const bottom = top + modules[i].offsetHeight;
      if (scrollMid >= top && scrollMid < bottom) return i;
    }
    return 0;
  }

  document.addEventListener('keydown', e => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      const next = modules[currentModuleIndex() + 1];
      if (next) { next.scrollIntoView({ behavior: 'smooth' }); e.preventDefault(); }
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      const prev = modules[currentModuleIndex() - 1];
      if (prev) { prev.scrollIntoView({ behavior: 'smooth' }); e.preventDefault(); }
    }
  });

  /* ── SCROLL-TRIGGERED REVEAL ───────────────────────────────── */
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  $$('.animate-in').forEach(el => revealObserver.observe(el));

  // Stagger children
  $$('.stagger-children').forEach(parent => {
    Array.from(parent.children).forEach((child, i) => {
      child.style.setProperty('--stagger-index', i);
    });
  });

  /* ── GLOSSARY TOOLTIPS ─────────────────────────────────────── */
  let activeTooltip = null;

  function positionTooltip(term, tip) {
    const rect     = term.getBoundingClientRect();
    const tipWidth = Math.min(320, Math.max(200, window.innerWidth * 0.8));
    let left = rect.left + rect.width / 2 - tipWidth / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - tipWidth - 8));
    tip.style.left  = left + 'px';
    tip.style.width = tipWidth + 'px';
    document.body.appendChild(tip);
    const tipHeight = tip.offsetHeight;
    if (rect.top - tipHeight - 12 < 0) {
      tip.style.top = (rect.bottom + 8) + 'px';
      tip.classList.add('flip');
    } else {
      tip.style.top = (rect.top - tipHeight - 8) + 'px';
      tip.classList.remove('flip');
    }
  }

  function showTooltip(term, tip) {
    if (activeTooltip && activeTooltip !== tip) {
      activeTooltip.classList.remove('visible');
      activeTooltip.remove();
    }
    positionTooltip(term, tip);
    requestAnimationFrame(() => tip.classList.add('visible'));
    activeTooltip = tip;
  }

  function hideTooltip(tip) {
    tip.classList.remove('visible');
    setTimeout(() => { if (!tip.classList.contains('visible')) tip.remove(); }, 150);
    if (activeTooltip === tip) activeTooltip = null;
  }

  $$('.term').forEach(term => {
    const tip = document.createElement('span');
    tip.className = 'term-tooltip';
    tip.textContent = term.dataset.definition;

    term.addEventListener('mouseenter', () => showTooltip(term, tip));
    term.addEventListener('mouseleave', () => hideTooltip(tip));
    term.addEventListener('click', e => {
      e.stopPropagation();
      tip.classList.contains('visible') ? hideTooltip(tip) : showTooltip(term, tip);
    });
  });

  document.addEventListener('click', () => {
    if (activeTooltip) { activeTooltip.classList.remove('visible'); activeTooltip.remove(); activeTooltip = null; }
  });

  /* ── QUIZ ENGINE ───────────────────────────────────────────── */
  window.selectOption = function (btn) {
    const block = btn.closest('.quiz-question-block');
    $$('.quiz-option', block).forEach(o => o.classList.remove('selected'));
    btn.classList.add('selected');
  };

  window.checkQuiz = function (containerId) {
    const container = $('#' + containerId);
    if (!container) return;
    $$('.quiz-question-block', container).forEach(q => {
      const selected  = $('.quiz-option.selected', q);
      const feedback  = $('.quiz-feedback', q);
      const correct   = q.dataset.correct;
      const rightExp  = q.dataset.explanationRight  || '';
      const wrongExp  = q.dataset.explanationWrong  || '';

      if (!selected) {
        feedback.textContent = 'Pick an answer first!';
        feedback.className = 'quiz-feedback show warning';
        return;
      }
      $$('.quiz-option', q).forEach(o => o.disabled = true);

      if (selected.dataset.value === correct) {
        selected.classList.add('correct');
        feedback.innerHTML = '<strong>Exactly!</strong> ' + rightExp;
        feedback.className = 'quiz-feedback show success';
      } else {
        selected.classList.add('incorrect');
        const correctBtn = $(`.quiz-option[data-value="${correct}"]`, q);
        if (correctBtn) correctBtn.classList.add('correct');
        feedback.innerHTML = '<strong>Not quite.</strong> ' + wrongExp;
        feedback.className = 'quiz-feedback show error';
      }
    });
  };

  window.resetQuiz = function (containerId) {
    const container = $('#' + containerId);
    if (!container) return;
    $$('.quiz-option', container).forEach(o => {
      o.classList.remove('selected', 'correct', 'incorrect');
      o.disabled = false;
    });
    $$('.quiz-feedback', container).forEach(f => { f.className = 'quiz-feedback'; f.textContent = ''; });
  };

  /* ── DRAG-AND-DROP ENGINE ──────────────────────────────────── */
  function initDnD(containerEl) {
    if (!containerEl) return;
    const chips = $$('.dnd-chip', containerEl);
    const zones = $$('.dnd-zone', containerEl);

    // Mouse (HTML5 Drag API)
    chips.forEach(chip => {
      chip.addEventListener('dragstart', e => {
        e.dataTransfer.setData('text/plain', chip.dataset.answer);
        chip.classList.add('dragging');
      });
      chip.addEventListener('dragend', () => chip.classList.remove('dragging'));
    });

    zones.forEach(zone => {
      const target = $('.dnd-zone-target', zone);
      if (!target) return;
      target.addEventListener('dragover',  e => { e.preventDefault(); target.classList.add('drag-over'); });
      target.addEventListener('dragleave', ()  => target.classList.remove('drag-over'));
      target.addEventListener('drop', e => {
        e.preventDefault();
        target.classList.remove('drag-over');
        const answer = e.dataTransfer.getData('text/plain');
        const chip   = $(`.dnd-chip[data-answer="${answer}"]`, containerEl);
        if (!chip) return;
        target.textContent    = chip.textContent;
        target.dataset.placed = answer;
        chip.classList.add('placed');
      });
    });

    // Touch
    chips.forEach(chip => {
      chip.addEventListener('touchstart', e => {
        e.preventDefault();
        const touch = e.touches[0];
        const ghost = chip.cloneNode(true);
        ghost.classList.add('touch-ghost');
        ghost.style.cssText = `position:fixed;z-index:9999;pointer-events:none;left:${touch.clientX - 40}px;top:${touch.clientY - 20}px;`;
        document.body.appendChild(ghost);
        chip._ghost  = ghost;
        chip._answer = chip.dataset.answer;
      }, { passive: false });

      chip.addEventListener('touchmove', e => {
        e.preventDefault();
        const touch = e.touches[0];
        if (chip._ghost) {
          chip._ghost.style.left = (touch.clientX - 40) + 'px';
          chip._ghost.style.top  = (touch.clientY - 20) + 'px';
        }
        zones.forEach(z => { const t = $('.dnd-zone-target', z); if (t) t.classList.remove('drag-over'); });
        const el = document.elementFromPoint(touch.clientX, touch.clientY);
        const zt = el && el.closest('.dnd-zone-target');
        if (zt) zt.classList.add('drag-over');
      }, { passive: false });

      chip.addEventListener('touchend', e => {
        if (chip._ghost) { chip._ghost.remove(); chip._ghost = null; }
        const touch = e.changedTouches[0];
        const el    = document.elementFromPoint(touch.clientX, touch.clientY);
        const zt    = el && el.closest('.dnd-zone-target');
        if (zt) {
          zt.textContent    = chip.textContent;
          zt.dataset.placed = chip._answer;
          chip.classList.add('placed');
        }
        zones.forEach(z => { const t = $('.dnd-zone-target', z); if (t) t.classList.remove('drag-over'); });
      });
    });
  }

  window.checkDnD = function (containerId) {
    const container = $('#' + containerId);
    if (!container) return;
    $$('.dnd-zone', container).forEach(zone => {
      const target  = $('.dnd-zone-target', zone);
      if (!target || !target.dataset.placed) return;
      if (target.dataset.placed === zone.dataset.correct) {
        target.classList.add('correct-placed');
      } else {
        target.classList.add('incorrect-placed');
      }
    });
  };

  window.resetDnD = function (containerId) {
    const container = $('#' + containerId);
    if (!container) return;
    $$('.dnd-zone-target', container).forEach(t => {
      t.textContent = 'Drop here';
      delete t.dataset.placed;
      t.classList.remove('correct-placed', 'incorrect-placed');
    });
    $$('.dnd-chip', container).forEach(c => c.classList.remove('placed', 'dragging'));
  };

  // Auto-init all dnd containers
  $$('.dnd-container').forEach(el => initDnD(el));

  /* ── GROUP CHAT ENGINE ─────────────────────────────────────── */
  function initChat(containerEl) {
    if (!containerEl) return;
    const messages    = $$('.chat-message', containerEl);
    const typingEl    = $('.chat-typing', containerEl);
    const typingAvEl  = $('#' + containerEl.id + '-typing-avatar') || $('.chat-avatar', typingEl);
    const progressEl  = $('.chat-progress', containerEl);
    let index = 0;

    // Build actor map from messages
    const actors = {};
    messages.forEach(msg => {
      const sender = msg.dataset.sender;
      const avatar = $('.chat-avatar', msg);
      if (avatar && !actors[sender]) {
        actors[sender] = { initial: avatar.textContent.trim(), style: avatar.style.background };
      }
    });

    function updateProgress() {
      if (progressEl) progressEl.textContent = index + ' / ' + messages.length + ' messages';
    }

    function showNext() {
      if (index >= messages.length) return;
      const msg    = messages[index];
      const sender = msg.dataset.sender;

      if (typingEl && actors[sender]) {
        if (typingAvEl) {
          typingAvEl.textContent       = actors[sender].initial;
          typingAvEl.style.background  = actors[sender].style;
        }
        typingEl.style.display = 'flex';
      }

      setTimeout(() => {
        if (typingEl) typingEl.style.display = 'none';
        msg.style.display = 'flex';
        msg.style.animation = 'fadeSlideUp 0.3s var(--ease-out)';
        index++;
        updateProgress();
      }, 800);
    }

    function showAll() {
      const iv = setInterval(() => {
        if (index >= messages.length) { clearInterval(iv); return; }
        showNext();
      }, 1200);
    }

    function reset() {
      index = 0;
      messages.forEach(m => { m.style.display = 'none'; m.style.animation = ''; });
      if (typingEl) typingEl.style.display = 'none';
      updateProgress();
    }

    // Bind controls
    const nextBtn  = $('.chat-next-btn',  containerEl);
    const allBtn   = $('.chat-all-btn',   containerEl);
    const resetBtn = $('.chat-reset-btn', containerEl);
    if (nextBtn)  nextBtn.addEventListener('click',  showNext);
    if (allBtn)   allBtn.addEventListener('click',   showAll);
    if (resetBtn) resetBtn.addEventListener('click', reset);

    updateProgress();
  }

  $$('.chat-window').forEach(el => initChat(el));

  /* ── FLOW ANIMATION ENGINE ─────────────────────────────────── */
  function initFlow(containerEl) {
    if (!containerEl) return;
    const stepsData  = JSON.parse(containerEl.dataset.steps || '[]');
    const labelEl    = $('.flow-step-label', containerEl);
    const progressEl = $('.flow-progress',   containerEl);
    const packet     = $('.flow-packet',     containerEl);
    let step = 0;

    function updateProgress() {
      if (progressEl) progressEl.textContent = 'Step ' + step + ' / ' + stepsData.length;
    }

    function animatePacket(fromId, toId) {
      if (!packet) return;
      const fromEl = $('#' + fromId);
      const toEl   = $('#' + toId);
      if (!fromEl || !toEl) return;
      const fromR = fromEl.getBoundingClientRect();
      const toR   = toEl.getBoundingClientRect();
      const contR = containerEl.getBoundingClientRect();
      const fx = fromR.left + fromR.width / 2  - contR.left;
      const fy = fromR.top  + fromR.height / 2 - contR.top;
      const tx = toR.left   + toR.width / 2    - contR.left;
      const ty = toR.top    + toR.height / 2   - contR.top;
      packet.style.setProperty('--packet-from-x', fx + 'px');
      packet.style.setProperty('--packet-from-y', fy + 'px');
      packet.style.setProperty('--packet-to-x',   tx + 'px');
      packet.style.setProperty('--packet-to-y',   ty + 'px');
      packet.style.display    = 'block';
      packet.style.animation  = 'none';
      packet.offsetHeight; // reflow
      packet.style.animation  = 'packetMove 0.8s var(--ease-in-out) forwards';
      setTimeout(() => { packet.style.display = 'none'; }, 850);
    }

    function next() {
      if (step >= stepsData.length) return;
      const s = stepsData[step];
      $$('.flow-actor', containerEl).forEach(a => a.classList.remove('active'));
      if (s.highlight) {
        const hEl = $('#' + s.highlight, containerEl) || $('#flow-' + s.highlight);
        if (hEl) hEl.classList.add('active');
      }
      if (s.packet && s.from && s.to) animatePacket('flow-' + s.from, 'flow-' + s.to);
      if (labelEl) labelEl.textContent = s.label || '';
      step++;
      updateProgress();
    }

    function reset() {
      step = 0;
      $$('.flow-actor', containerEl).forEach(a => a.classList.remove('active'));
      if (labelEl) labelEl.textContent = 'Click "Next Step" to begin';
      if (packet)  packet.style.display = 'none';
      updateProgress();
    }

    const nextBtn  = $('.flow-next-btn',  containerEl);
    const resetBtn = $('.flow-reset-btn', containerEl);
    if (nextBtn)  nextBtn.addEventListener('click',  next);
    if (resetBtn) resetBtn.addEventListener('click', reset);

    updateProgress();
  }

  $$('.flow-animation').forEach(el => initFlow(el));

  /* ── ARCHITECTURE DIAGRAM ──────────────────────────────────── */
  $$('.arch-component').forEach(comp => {
    comp.addEventListener('click', function () {
      const diagram = this.closest('.arch-diagram');
      $$('.arch-component', diagram).forEach(c => c.classList.remove('active'));
      this.classList.add('active');
      const descEl = $('.arch-description', diagram);
      if (descEl) descEl.textContent = this.dataset.desc || '';
    });
  });

  /* ── BUG CHALLENGE ─────────────────────────────────────────── */
  window.checkBugLine = function (el, isCorrect) {
    const challenge = el.closest('.bug-challenge');
    const feedback  = $('.bug-feedback', challenge);
    if (isCorrect) {
      el.classList.add('correct');
      feedback.innerHTML  = '<strong>Found it!</strong> ' + (el.dataset.explanation || '');
      feedback.className  = 'bug-feedback show success';
      $$('.bug-line', challenge).forEach(l => l.style.pointerEvents = 'none');
    } else {
      el.classList.add('incorrect');
      feedback.innerHTML  = (el.dataset.hint || 'Not this line — keep looking...');
      feedback.className  = 'bug-feedback show error';
      setTimeout(() => {
        el.classList.remove('incorrect');
        feedback.className = 'bug-feedback';
      }, 1800);
    }
  };

  /* ── LAYER TOGGLE ──────────────────────────────────────────── */
  window.showLayer = function (layerId, btn) {
    const demo = btn ? btn.closest('.layer-demo') : null;
    if (!demo) return;
    $$('.layer', demo).forEach(l => l.style.display = 'none');
    $$('.layer-tab', demo).forEach(t => t.classList.remove('active'));
    const layer = $('#' + layerId);
    if (layer) layer.style.display = 'block';
    btn.classList.add('active');
  };

})();

/* ═══════════════════════════════════════════════════════════════
   READING-ASSISTANT: BIONIC READING ENGINE
   Ported from old reading-assistant template.html
   ═══════════════════════════════════════════════════════════════ */
(function() {
  'use strict';

  // Detect alphabetic language (English, French, German, etc.)
  function isAlphaLang(text) {
    return /[a-zA-Z]{3}/.test(text);
  }

  // Bionic-process a single word: bold head (45%) + fading tail
  function bionicWord(word) {
    if (word.length <= 1) return word;
    var n    = Math.max(1, Math.ceil(word.length * 0.45));
    var head = word.slice(0, n);
    var tail = word.slice(n);
    if (!tail)            return '<b class="bio-b">' + head + '</b>';
    if (tail.length <= 2) return '<b class="bio-b">' + head + '</b><span class="bio-t1">' + tail + '</span>';
    var mid = Math.ceil(tail.length / 2);
    return '<b class="bio-b">' + head + '</b><span class="bio-t1">' + tail.slice(0, mid) + '</span><span class="bio-t2">' + tail.slice(mid) + '</span>';
  }

  // Process HTML string: only touch text nodes, preserve tags
  function bionicText(html) {
    return html.replace(/(?<=>|^)([^<]+)(?=<|$)/g, function(match) {
      if (!isAlphaLang(match)) return match;
      return match.replace(/\b(\w+)\b/g, bionicWord);
    });
  }

  function applyBionic() {
    document.querySelectorAll('.bionic-target').forEach(function(el) {
      if (!el.dataset.origHtml) el.dataset.origHtml = el.innerHTML;
      el.innerHTML = bionicText(el.dataset.origHtml);
    });
  }

  function removeBionic() {
    document.querySelectorAll('.bionic-target').forEach(function(el) {
      if (el.dataset.origHtml) el.innerHTML = el.dataset.origHtml;
    });
  }

  // Global toggle function
  window.toggleBionic = function() {
    var body = document.body;
    var btn  = document.getElementById('bionic-toggle');
    body.classList.toggle('bionic-active');
    var isActive = body.classList.contains('bionic-active');
    if (btn) btn.classList.toggle('active', isActive);
    if (isActive) {
      applyBionic();
    } else {
      removeBionic();
    }
    // Persist state
    try { localStorage.setItem('bionic_mode', isActive ? '1' : '0'); } catch(e) {}
  };

  // Auto-restore bionic state on load
  document.addEventListener('DOMContentLoaded', function() {
    try {
      if (localStorage.getItem('bionic_mode') === '1') {
        document.body.classList.add('bionic-active');
        var btn = document.getElementById('bionic-toggle');
        if (btn) btn.classList.add('active');
        applyBionic();
      }
    } catch(e) {}
  });
})();

/* ── NOTE SYSTEM (inline section notes → unified sidebar) ──── */
(function() {
  'use strict';
  var STORAGE_KEY = 'reading_notes_' + location.pathname;

  function getSectionNotes() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch(e) { return {}; }
  }
  function saveSectionNotes(notes) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(notes)); } catch(e) {}
  }

  // Debounce helper for syncing to sidebar
  var syncTimer = null;
  function syncToSidebar(sectionId, val) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function() {
      if (typeof window._syncSectionNote === 'function') {
        window._syncSectionNote(sectionId, val);
      }
    }, 500);
  }

  document.addEventListener('DOMContentLoaded', function() {
    var triggers = document.querySelectorAll('.note-trigger');
    var notes = getSectionNotes();

    triggers.forEach(function(trigger) {
      var sectionId = trigger.dataset.section;
      var area = document.getElementById('note-area-' + sectionId);
      if (!area) return;
      var textarea = area.querySelector('textarea');

      // Restore saved note
      if (notes[sectionId]) {
        textarea.value = notes[sectionId];
        trigger.classList.add('has-note');
      }

      trigger.addEventListener('click', function() {
        area.classList.toggle('open');
        if (area.classList.contains('open')) textarea.focus();
      });

      textarea.addEventListener('input', function() {
        var val = textarea.value.trim();
        notes[sectionId] = val;
        saveSectionNotes(notes);
        trigger.classList.toggle('has-note', val.length > 0);
        syncToSidebar(sectionId, val);
      });
    });

    // Initial sync: push existing section notes to sidebar
    setTimeout(function() {
      var sn = getSectionNotes();
      Object.keys(sn).forEach(function(sid) {
        if (sn[sid] && sn[sid].trim() && typeof window._syncSectionNote === 'function') {
          window._syncSectionNote(sid, sn[sid]);
        }
      });
    }, 300);
  });

  // Global export (combines section notes + highlights)
  window.exportNotes = function() {
    var notes = getSectionNotes();
    var title = document.querySelector('.hero-title');
    var titleText = title ? title.textContent.trim() : 'Reading Notes';
    var md = '# ' + titleText + ' — 学习笔记\n\n';
    md += '> 导出时间：' + new Date().toLocaleString('zh-CN') + '\n\n---\n\n';

    var sections = document.querySelectorAll('.module');
    sections.forEach(function(sec) {
      var header = sec.querySelector('.module-title');
      if (!header) return;
      var id = sec.id;
      var sectionTitle = header.textContent.trim();
      var number = sec.querySelector('.module-number');
      var numText = number ? number.textContent.trim() + '. ' : '';

      md += '## ' + numText + sectionTitle + '\n\n';

      var originals = sec.querySelectorAll('.translation-original p');
      if (originals.length) {
        originals.forEach(function(p) {
          var text = p.textContent.trim();
          if (text) md += '> ' + text + '\n\n';
        });
      }

      var plains = sec.querySelectorAll('.translation-plain p');
      if (plains.length) {
        plains.forEach(function(p) {
          var text = p.textContent.trim();
          if (text) md += text + '\n\n';
        });
      }

      if (notes[id] && notes[id].trim()) {
        md += '### 📝 我的笔记\n\n' + notes[id].trim() + '\n\n';
      }

      md += '---\n\n';
    });

    var blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = titleText.replace(/[^a-zA-Z0-9\u4e00-\u9fff]/g, '_') + '_notes.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
})();

/* ── HIGHLIGHT & UNIFIED NOTES PANEL ──────────────────────── */
(function() {
  'use strict';
  var NOTES_KEY = 'hl_notes_' + location.pathname;
  var hlNotes = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]');
  var pendingSel = null;

  var HL_COLOR = { y:'hl-y', g:'hl-g', b:'hl-b', p:'hl-p' };
  var HL_BG    = { y:'#fef08a', g:'#bbf7d0', b:'#bfdbfe', p:'#fecdd3' };

  // Show popup near text selection
  document.addEventListener('mouseup', function() {
    setTimeout(function() {
      var sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.toString().trim().length < 2) {
        hideHLPopup(); return;
      }
      // Don't show popup if selecting inside notes panel or note areas
      var anchor = sel.anchorNode && sel.anchorNode.parentElement;
      if (anchor && (anchor.closest('#notes-panel') || anchor.closest('.note-area') || anchor.closest('#hl-popup'))) return;

      pendingSel = { text: sel.toString().trim(), range: sel.getRangeAt(0).cloneRange() };
      var rect = sel.getRangeAt(0).getBoundingClientRect();
      var pop = document.getElementById('hl-popup');
      if (!pop) return;
      pop.style.left = Math.max(8, rect.left + rect.width / 2 - 80) + 'px';
      pop.style.top  = (rect.top + window.scrollY - 50) + 'px';
      pop.style.position = 'absolute';
      pop.classList.add('show');
    }, 10);
  });

  document.addEventListener('mousedown', function(e) {
    if (!e.target.closest('#hl-popup')) hideHLPopup();
  });

  function hideHLPopup() {
    var pop = document.getElementById('hl-popup');
    if (pop) pop.classList.remove('show');
  }

  // Highlight selected text with color
  window.doHL = function(color) {
    if (!pendingSel) return;
    var selText = pendingSel.text;
    try {
      var range = pendingSel.range;
      var mark = document.createElement('mark');
      mark.className = HL_COLOR[color];
      mark.appendChild(range.extractContents());
      range.insertNode(mark);
      window.getSelection().removeAllRanges();
    } catch(e) { console.warn('highlight err:', e); }

    hlNotes.push({
      id:      Date.now(),
      type:    'highlight',
      text:    selText.slice(0, 200),
      comment: '',
      color:   color,
      date:    new Date().toLocaleDateString('zh-CN')
    });
    localStorage.setItem(NOTES_KEY, JSON.stringify(hlNotes));
    renderAllNotes();
    updateNoteCount();
    hideHLPopup();
    pendingSel = null;
  };

  // Sync section note into sidebar (called from note system)
  window._syncSectionNote = function(sectionId, val) {
    // Find section title
    var sec = document.getElementById(sectionId);
    var titleEl = sec && sec.querySelector('.module-title');
    var sectionTitle = titleEl ? titleEl.textContent.trim() : sectionId;

    // Remove existing section note entry for this section
    hlNotes = hlNotes.filter(function(n) { return !(n.type === 'section' && n.sectionId === sectionId); });

    // Add new entry if non-empty
    if (val && val.trim()) {
      hlNotes.push({
        id:        Date.now(),
        type:      'section',
        sectionId: sectionId,
        section:   sectionTitle,
        text:      val.trim().slice(0, 300),
        comment:   '',
        color:     'note',
        date:      new Date().toLocaleDateString('zh-CN')
      });
    }
    localStorage.setItem(NOTES_KEY, JSON.stringify(hlNotes));
    renderAllNotes();
    updateNoteCount();
  };

  // Toggle notes panel
  window.toggleNotesPanel = function() {
    var panel = document.getElementById('notes-panel');
    var btn = document.getElementById('nav-notes-btn');
    if (panel) panel.classList.toggle('open');
    if (btn) btn.classList.toggle('active', panel && panel.classList.contains('open'));
  };

  // Update note count badge
  function updateNoteCount() {
    var btn = document.getElementById('nav-notes-btn');
    if (!btn) return;
    var count = hlNotes.length;
    var badge = btn.querySelector('.note-count');
    if (count > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'note-count';
        btn.appendChild(badge);
      }
      badge.textContent = count;
    } else if (badge) {
      badge.remove();
    }
  }

  // Render all notes (highlights + section notes) in panel
  function renderAllNotes() {
    var list = document.getElementById('notes-list');
    if (!list) return;
    if (!hlNotes.length) {
      list.innerHTML = '<div id="notes-empty">选中文字，点击颜色高亮<br>或在下方各章节记笔记</div>';
      return;
    }
    list.innerHTML = hlNotes.map(function(n) {
      var isSection = (n.type === 'section');
      var bgColor = isSection ? '#e0e7ff' : (HL_BG[n.color] || '#fef08a');
      var icon = isSection ? '📝' : '';
      var deleteBtn = isSection
        ? '' // section notes are managed via inline textarea
        : '<button class="note-del" onclick="delHLNote(' + n.id + ')">✕</button>';

      return '<div class="note-item">' +
        deleteBtn +
        (isSection ? '<div style="font-size:11px;color:var(--color-accent,#2A7B9B);font-weight:600;margin-bottom:4px">' + icon + ' ' + (n.section || '') + '</div>' : '') +
        '<div class="note-quote">' +
          '<span style="display:inline-block;width:9px;height:9px;border-radius:50%;' +
          'background:' + bgColor + ';margin-right:5px;vertical-align:middle;' +
          'border:1px solid rgba(0,0,0,.08);flex-shrink:0"></span>' +
          (isSection ? n.text.slice(0, 150) + (n.text.length > 150 ? '…' : '') : '"' + n.text.slice(0, 100) + (n.text.length > 100 ? '…' : '') + '"') +
        '</div>' +
        (n.comment ? '<div class="note-comment">💬 ' + n.comment + '</div>' : '') +
        '<div class="note-date">' + n.date + '</div>' +
      '</div>';
    }).join('');
  }

  window.delHLNote = function(id) {
    hlNotes = hlNotes.filter(function(n) { return n.id !== id; });
    localStorage.setItem(NOTES_KEY, JSON.stringify(hlNotes));
    renderAllNotes();
    updateNoteCount();
  };

  // Export all notes as markdown
  window.exportHLNotes = function() {
    var title = document.querySelector('.hero-title');
    var titleText = title ? title.textContent.trim() : 'Reading Notes';
    var header = '# ' + titleText + ' — 我的笔记\n\n';
    header += '> 导出时间：' + new Date().toLocaleString('zh-CN') + '\n\n---\n\n';
    var body = hlNotes.map(function(n) {
      var prefix = n.type === 'section' ? '**📝 ' + (n.section || '') + '**\n\n' : '';
      return prefix + '> ' + n.text + '\n\n' +
        (n.comment ? '**备注：** ' + n.comment + '\n\n' : '') +
        '*' + n.date + '*\n\n---\n\n';
    }).join('');
    var md = header + (body || '（暂无笔记）\n');
    var blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = titleText.replace(/[^a-zA-Z0-9\u4e00-\u9fff]/g, '_') + '_notes.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Copy all notes as markdown
  window.copyHLMd = function() {
    var title = document.querySelector('.hero-title');
    var titleText = title ? title.textContent.trim() : 'Reading Notes';
    var header = '# ' + titleText + ' — 我的笔记\n\n';
    var body = hlNotes.map(function(n) {
      var prefix = n.type === 'section' ? '**📝 ' + (n.section || '') + '**\n\n' : '';
      return prefix + '> ' + n.text + '\n\n' +
        (n.comment ? '**备注：** ' + n.comment + '\n\n' : '') +
        '*' + n.date + '*\n\n---\n\n';
    }).join('');
    navigator.clipboard.writeText(header + (body || '（暂无笔记）\n'))
      .then(function() { alert('已复制到剪贴板！'); });
  };

  // Init on load
  document.addEventListener('DOMContentLoaded', function() {
    renderAllNotes();
    updateNoteCount();
  });
})();

/* ── BLOOM TAXONOMY ────────────────────────────────────────── */
(function() {
  'use strict';
  document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.bloom-container').forEach(function(container) {
      var badges = container.querySelectorAll('.bloom-badge');
      var questions = container.querySelectorAll('.bloom-question');

      badges.forEach(function(badge) {
        badge.addEventListener('click', function() {
          var level = badge.dataset.level;
          // Toggle active state
          badges.forEach(function(b) { b.classList.toggle('active', b.dataset.level === level); });
          questions.forEach(function(q) { q.classList.toggle('active', q.dataset.level === level); });
        });
      });

      // Activate first level by default
      if (badges.length > 0) {
        badges[0].classList.add('active');
        var firstLevel = badges[0].dataset.level;
        questions.forEach(function(q) { q.classList.toggle('active', q.dataset.level === firstLevel); });
      }
    });
  });
})();

/* ── TAB SWITCHING & ORIGINAL TEXT ─────────────────────────── */
(function() {
  'use strict';

  window.switchTab = function(tab) {
    var main = document.getElementById('main');
    var original = document.getElementById('original-text');
    if (!main || !original) return;

    document.querySelectorAll('.nav-tab').forEach(function(b) {
      b.classList.toggle('active', b.dataset.tab === tab);
    });

    var guideToolbar = document.getElementById('guide-toolbar');
    var originalToolbarNav = document.getElementById('original-toolbar-nav');
    var sideDots = document.getElementById('side-dots');

    if (tab === 'guide') {
      main.style.display = '';
      original.style.display = 'none';
      if (guideToolbar) guideToolbar.style.display = 'flex';
      if (originalToolbarNav) originalToolbarNav.style.display = 'none';
      if (sideDots) sideDots.style.display = 'flex';
    } else {
      main.style.display = 'none';
      original.style.display = '';
      if (guideToolbar) guideToolbar.style.display = 'none';
      if (originalToolbarNav) originalToolbarNav.style.display = 'flex';
      if (sideDots) sideDots.style.display = 'none';
    }
    window.scrollTo(0, 0);
  };

  window.switchLang = function(lang) {
    var el = document.getElementById('original-text');
    if (!el) return;
    el.classList.remove('lang-en', 'lang-zh', 'lang-bilingual');
    if (lang !== 'bilingual') el.classList.add('lang-' + lang);
    document.querySelectorAll('.lang-toggle').forEach(function(b) {
      b.classList.toggle('active', b.dataset.lang === lang);
    });
  };

  window.copyOriginalMd = function() {
    var sections = document.querySelectorAll('.original-section');
    var md = '';

    sections.forEach(function(sec) {
      var title = sec.querySelector('.original-title');
      if (title) {
        md += '# ' + title.textContent.trim() + '\n\n';
        var meta = sec.querySelector('.original-meta');
        if (meta) md += '*' + meta.textContent.trim() + '*\n\n---\n\n';
        return;
      }

      var h2 = sec.querySelector('h2.original-heading');
      var h3 = sec.querySelector('h3.original-heading');
      var heading = h2 || h3;
      if (heading) {
        var level = h2 ? '## ' : '### ';
        var enText = heading.childNodes[0].textContent.trim();
        var zhSpan = heading.querySelector('.original-heading-zh');
        var zhText = zhSpan ? zhSpan.textContent.trim() : '';
        md += level + enText + (zhText ? ' / ' + zhText : '') + '\n\n';
      }

      var block = sec.querySelector('.bilingual-block');
      if (block) {
        var enDiv = block.querySelector('.bilingual-en');
        var zhDiv = block.querySelector('.bilingual-zh');

        if (enDiv) {
          md += '**English:**\n\n';
          enDiv.querySelectorAll('p, pre, blockquote').forEach(function(el) {
            if (el.tagName === 'PRE') {
              md += '```\n' + el.textContent.trim() + '\n```\n\n';
            } else if (el.tagName === 'BLOCKQUOTE') {
              md += '> ' + el.textContent.trim() + '\n\n';
            } else {
              md += el.textContent.trim() + '\n\n';
            }
          });
        }

        if (zhDiv) {
          md += '**中文:**\n\n';
          zhDiv.querySelectorAll('p, pre, blockquote').forEach(function(el) {
            if (el.tagName === 'PRE') {
              md += '```\n' + el.textContent.trim() + '\n```\n\n';
            } else if (el.tagName === 'BLOCKQUOTE') {
              md += '> ' + el.textContent.trim() + '\n\n';
            } else {
              md += el.textContent.trim() + '\n\n';
            }
          });
        }

        md += '---\n\n';
      }
    });

    navigator.clipboard.writeText(md).then(function() {
      var btn = document.querySelector('.original-toolbar .export-btn');
      if (btn) {
        var orig = btn.innerHTML;
        btn.innerHTML = '✅ 已复制';
        setTimeout(function() { btn.innerHTML = orig; }, 2000);
      }
    });
  };

  window.copyGuideMd = function() {
    var md = '';
    var modules = document.querySelectorAll('#main .module');
    modules.forEach(function(mod) {
      var title = mod.querySelector('.hero-title');
      if (title) {
        md += '# ' + title.textContent.trim() + '\n\n';
        var sub = mod.querySelector('.hero-subtitle');
        if (sub) md += '*' + sub.textContent.trim() + '*\n\n';
        var author = mod.querySelector('.hero-author');
        if (author) md += author.textContent.trim() + '\n\n---\n\n';
        return;
      }
      var mTitle = mod.querySelector('.module-title');
      if (mTitle) {
        md += '## ' + mTitle.textContent.trim() + '\n\n';
        var mSub = mod.querySelector('.module-subtitle');
        if (mSub) md += '*' + mSub.textContent.trim() + '*\n\n';
      }
      mod.querySelectorAll('.translation-block').forEach(function(tb) {
        var orig = tb.querySelector('.translation-original p');
        var plain = tb.querySelector('.translation-plain p');
        if (orig) md += '> ' + orig.textContent.trim() + '\n\n';
        if (plain) md += plain.textContent.trim() + '\n\n';
      });
      mod.querySelectorAll('.screen').forEach(function(sc) {
        var h = sc.querySelector('.screen-heading');
        if (h) md += '### ' + h.textContent.trim() + '\n\n';
      });
      mod.querySelectorAll('.quiz-question').forEach(function(q) {
        md += '**Q: ' + q.textContent.trim() + '**\n\n';
      });
      mod.querySelectorAll('.quiz-option').forEach(function(o) {
        md += '- ' + o.textContent.trim() + '\n';
      });
      if (mod.querySelector('.quiz-option')) md += '\n';
      mod.querySelectorAll('.discussion-card').forEach(function(dc) {
        var handle = dc.querySelector('.discussion-handle');
        var text = dc.querySelector('.discussion-text');
        if (handle && text) {
          md += '> **' + handle.textContent.trim() + ':** ' + text.textContent.trim() + '\n\n';
        }
      });
      md += '---\n\n';
    });
    navigator.clipboard.writeText(md).then(function() {
      var btn = document.querySelector('.export-md-btn');
      if (btn) {
        var orig = btn.innerHTML;
        btn.innerHTML = '✅';
        setTimeout(function() { btn.innerHTML = orig; }, 2000);
      }
    });
  };
})();
