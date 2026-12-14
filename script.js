// ============================================================
//  SCRIPT CHÍNH - HỖ TRỢ HÌNH ẢNH
//  Tự render công thức LaTeX đơn giản bằng HTML + CSS
// ============================================================

const state = {
  questions: [],
  current: 0,
  answers: [],
  timer: null,
  timeLeft: 15 * 60,
};

function getChapterData(n) {
  const map = { 1: window.CHUONG_1, 2: window.CHUONG_2, 3: window.CHUONG_3, 4: window.CHUONG_4 };
  return map[n] || [];
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function shuffleOptions(q) {
  // options có thể là string hoặc object { text, image }
  const opts = q.options.map((opt, i) => {
    const isObj = typeof opt === 'object' && opt !== null;
    return {
      text: isObj ? opt.text : opt,
      image: isObj ? (opt.image || null) : null,
      isCorrect: i === q.answer
    };
  });
  const shuffled = shuffle(opts);
  return {
    ...q,
    options: shuffled.map(o => ({ text: o.text, image: o.image })),
    answer: shuffled.findIndex(o => o.isCorrect),
    hasAnswer: q.answer !== -1 && q.answer !== undefined && q.answer !== null
  };
}

// ============================================================
//  HÀM RENDER CÔNG THỨC
// ============================================================

const SYMBOLS = {
  '\\alpha':'α','\\beta':'β','\\gamma':'γ','\\delta':'δ','\\epsilon':'ε',
  '\\varepsilon':'ε','\\zeta':'ζ','\\eta':'η','\\theta':'θ','\\iota':'ι',
  '\\kappa':'κ','\\lambda':'λ','\\mu':'μ','\\nu':'ν','\\xi':'ξ',
  '\\pi':'π','\\rho':'ρ','\\sigma':'σ','\\tau':'τ','\\upsilon':'υ',
  '\\phi':'φ','\\varphi':'φ','\\chi':'χ','\\psi':'ψ','\\omega':'ω',
  '\\Omega':'Ω','\\Delta':'Δ','\\Sigma':'Σ','\\Phi':'Φ','\\Psi':'Ψ',
  '\\pm':'±','\\mp':'∓','\\times':'×','\\div':'÷','\\cdot':'·',
  '\\dots':'…','\\ldots':'…','\\cdots':'⋯',
  '\\le':'≤','\\leq':'≤','\\ge':'≥','\\geq':'≥','\\ne':'≠','\\neq':'≠',
  '\\approx':'≈','\\infty':'∞','\\sum':'Σ','\\int':'∫',
  '\\Rightarrow':'⇒','\\rightarrow':'→','\\leftarrow':'←',
  '\\angle':'∠','\\degree':'°','\\circ':'°',
  '\\sin':'sin','\\cos':'cos','\\tan':'tan','\\cot':'cot',
  '\\arcsin':'arcsin','\\arccos':'arccos','\\arctan':'arctan',
  '\\log':'log','\\ln':'ln','\\exp':'exp',
  '\\max':'max','\\min':'min',
  '\\quad':' ','\\,':' ','\\;':' ','\\!':'','\\ ':' ',
};

function readGroup(s, i) {
  if (s[i] !== '{') return { content: s[i], end: i + 1 };
  let depth = 0, start = i + 1;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') depth++;
    else if (s[j] === '}') {
      depth--;
      if (depth === 0) return { content: s.slice(start, j), end: j + 1 };
    }
  }
  return { content: s.slice(start), end: s.length };
}

function renderLatex(src) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') {
      let j = i + 1;
      if (j >= src.length) { i++; continue; }
      if (!/[a-zA-Z]/.test(src[j])) {
        const key = '\\' + src[j];
        out += SYMBOLS[key] !== undefined ? SYMBOLS[key] : src[j];
        i = j + 1;
        continue;
      }
      while (j < src.length && /[a-zA-Z]/.test(src[j])) j++;
      const cmd = src.slice(i, j);

      if (cmd === '\\frac') {
        const g1 = readGroup(src, j);
        const g2 = readGroup(src, g1.end);
        out += `<span class="frac"><span class="num">${renderLatex(g1.content)}</span><span class="den">${renderLatex(g2.content)}</span></span>`;
        i = g2.end;
        continue;
      }
      if (cmd === '\\sqrt') {
        const g = readGroup(src, j);
        out += `<span class="sqrt"><span class="radical">√</span><span class="radicand">${renderLatex(g.content)}</span></span>`;
        i = g.end;
        continue;
      }
      if (cmd === '\\text' || cmd === '\\mathrm') {
        const g = readGroup(src, j);
        out += `<span class="mathop">${escapeHtml(g.content)}</span>`;
        i = g.end;
        continue;
      }
      if (SYMBOLS[cmd] !== undefined) {
        const val = SYMBOLS[cmd];
        if (/^\\(sin|cos|tan|cot|arcsin|arccos|arctan|log|ln|exp|max|min)$/.test(cmd)) {
          out += `<span class="mathop">${val}</span>`;
        } else {
          out += `<span class="greek">${val}</span>`;
        }
        i = j;
        continue;
      }
      out += escapeHtml(cmd);
      i = j;
      continue;
    }
    if (c === '_') {
      const g = readGroup(src, i + 1);
      out += `<span class="sub">${renderLatex(g.content)}</span>`;
      i = g.end;
      continue;
    }
    if (c === '^') {
      const g = readGroup(src, i + 1);
      out += `<span class="sup">${renderLatex(g.content)}</span>`;
      i = g.end;
      continue;
    }
    if (c === '{' || c === '}') { i++; continue; }
    out += escapeHtml(c);
    i++;
  }
  return out;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderFormula(text) {
  if (!text) return '';
  let out = '';
  let i = 0;
  while (i < text.length) {
    const start = text.indexOf('$', i);
    if (start === -1) { out += escapeHtml(text.slice(i)); break; }
    out += escapeHtml(text.slice(i, start));
    const end = text.indexOf('$', start + 1);
    if (end === -1) { out += escapeHtml(text.slice(start)); break; }
    const latex = text.slice(start + 1, end);
    out += `<span class="formula">${renderLatex(latex)}</span>`;
    i = end + 1;
  }
  return out;
}

// ============================================================
//  LIGHTBOX
// ============================================================

function openLightbox(src) {
  const lb = document.getElementById('lightbox');
  const img = document.getElementById('lightbox-img');
  img.src = src;
  lb.classList.add('active');
}

function initLightbox() {
  const lb = document.getElementById('lightbox');
  const closeBtn = document.getElementById('lightbox-close');
  if (!lb) return;
  lb.addEventListener('click', (e) => {
    if (e.target === lb || e.target === closeBtn) lb.classList.remove('active');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') lb.classList.remove('active');
  });
}

// ============================================================
//  GIAO DIỆN
// ============================================================

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.getElementById('btn-start').addEventListener('click', () => {
  const checks = [...document.querySelectorAll('.chapter-checkbox:checked')];
  const errorEl = document.getElementById('home-error');
  if (checks.length === 0) {
    errorEl.textContent = '⚠ Vui lòng chọn ít nhất 1 chương!';
    return;
  }
  errorEl.textContent = '';

  let all = [];
  checks.forEach(cb => { all = all.concat(getChapterData(parseInt(cb.value))); });
  if (all.length === 0) {
    errorEl.textContent = '⚠ Chương đã chọn chưa có dữ liệu câu hỏi!';
    return;
  }

  state.questions = shuffle(all).map(shuffleOptions);
  state.current = 0;
  state.answers = new Array(state.questions.length).fill(null);
  state.timeLeft = 15 * 60;

  startTimer();
  renderQuestion();
  showScreen('screen-quiz');
});

function startTimer() {
  clearInterval(state.timer);
  updateTimerDisplay();
  state.timer = setInterval(() => {
    state.timeLeft--;
    updateTimerDisplay();
    if (state.timeLeft <= 0) { clearInterval(state.timer); autoSubmit(); }
  }, 1000);
}

function updateTimerDisplay() {
  const m = Math.floor(state.timeLeft / 60);
  const s = state.timeLeft % 60;
  const el = document.getElementById('quiz-timer');
  el.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  el.classList.toggle('warning', state.timeLeft <= 60);
}

// Render 1 ảnh (có thể click để phóng to)
function renderImageHtml(src, cssClass) {
  if (!src) return '';
  const cls = cssClass || 'question-image';
  return `<img src="${src}" class="${cls}" alt="Hình minh hoạ" onclick="openLightbox('${src.replace(/'/g, "\\'")}')" onerror="this.style.display='none'; this.insertAdjacentHTML('afterend', '<div style=\\'color:#dc2626;font-size:.85rem;padding:8px;\\'>⚠ Không tải được ảnh: ${src}</div>');">`;
}

function renderQuestion() {
  const q = state.questions[state.current];
  const total = state.questions.length;

  document.getElementById('quiz-progress').textContent = `Câu ${state.current + 1} / ${total}`;
  document.getElementById('progress-fill').style.width = `${((state.current + 1) / total) * 100}%`;

  const qText = document.getElementById('question-text');
  // Xử lý câu hỏi + ảnh câu hỏi
  let qHtml = `Câu ${state.current + 1}. ${renderFormula(q.question)}`;

  if (q.image) {
    qHtml += `<div class="question-image-wrap">${renderImageHtml(q.image, 'question-image')}</div>`;
  }
  qText.innerHTML = qHtml;

  const optionsArea = document.getElementById('options-area');
  optionsArea.innerHTML = '';

  const oldWarn = document.getElementById('question-warning');
  if (oldWarn) oldWarn.remove();

  const userChoice = state.answers[state.current];

  q.options.forEach((opt, idx) => {
    const letter = String.fromCharCode(65 + idx);
    const optText = opt.text;
    const optImage = opt.image;

    const div = document.createElement('div');
    const hasImage = !!optImage;
    div.className = 'option' + (userChoice === idx ? ' selected' : '') + (hasImage ? ' has-image' : '');

    if (hasImage) {
      div.innerHTML = `
        <div class="option-header">
          <span class="option-letter">${letter}.</span>
          <span class="option-text">${renderFormula(optText || '')}</span>
        </div>
        ${renderImageHtml(optImage, 'option-image')}
      `;
    } else {
      div.innerHTML = `
        <span class="option-letter">${letter}.</span>
        <span class="option-text">${renderFormula(optText)}</span>
      `;
    }
    div.addEventListener('click', () => selectOption(idx));
    optionsArea.appendChild(div);
  });

  if (!q.hasAnswer) {
    const warn = document.createElement('div');
    warn.id = 'question-warning';
    warn.style.cssText = 'margin-top:12px;padding:10px 14px;background:#fef3c7;color:#92400e;border-radius:8px;font-size:.9rem;';
    warn.textContent = '⚠ Câu hỏi này thuộc chương chưa có đáp án — vẫn chọn được nhưng không tính điểm.';
    optionsArea.insertAdjacentElement('afterend', warn);
  }

  document.getElementById('btn-prev').disabled = state.current === 0;
  document.getElementById('btn-next').disabled = state.current === total - 1;
}

function selectOption(idx) {
  state.answers[state.current] = idx;
  renderQuestion();
}

document.getElementById('btn-prev').addEventListener('click', () => {
  if (state.current > 0) { state.current--; renderQuestion(); }
});
document.getElementById('btn-next').addEventListener('click', () => {
  if (state.current < state.questions.length - 1) { state.current++; renderQuestion(); }
});
document.getElementById('btn-submit').addEventListener('click', () => {
  const un = state.answers.filter(a => a === null).length;
  if (un > 0 && !confirm(`Bạn còn ${un} câu chưa làm. Vẫn nộp bài?`)) return;
  submitQuiz();
});

function autoSubmit() {
  alert('⏰ Hết giờ! Bài làm được nộp tự động.');
  submitQuiz();
}

function submitQuiz() {
  clearInterval(state.timer);
  let correct = 0, wrong = 0, unanswered = 0;
  state.questions.forEach((q, i) => {
    const ans = state.answers[i];
    if (ans === null) unanswered++;
    else if (q.hasAnswer && ans === q.answer) correct++;
    else if (q.hasAnswer) wrong++;
  });

  const totalGradable = state.questions.filter(q => q.hasAnswer).length;
  const score = totalGradable > 0 ? Math.round((correct / totalGradable) * 100) / 10 : 0;

  document.getElementById('result-score').textContent = score.toFixed(1).replace(/\.0$/, '');
  document.getElementById('correct-count').textContent = correct;
  document.getElementById('wrong-count').textContent = wrong;
  document.getElementById('unanswered-count').textContent = unanswered;
  document.getElementById('total-count').textContent = state.questions.length;

  renderReview();
  showScreen('screen-result');
}

function renderReview() {
  const area = document.getElementById('review-area');
  area.innerHTML = '';

  state.questions.forEach((q, i) => {
    const ans = state.answers[i];
    let status, statusText;
    if (!q.hasAnswer) { status = 'unanswered'; statusText = 'Chưa có đáp án'; }
    else if (ans === null) { status = 'unanswered'; statusText = 'Chưa làm'; }
    else if (ans === q.answer) { status = 'correct'; statusText = 'Đúng'; }
    else { status = 'wrong'; statusText = 'Sai'; }

    const item = document.createElement('div');
    item.className = `review-item ${status}`;

    const correctLetter = q.hasAnswer ? String.fromCharCode(65 + q.answer) : '?';
    const correctOpt = q.hasAnswer ? q.options[q.answer] : null;
    const correctText = correctOpt ? (correctOpt.text || '') : '(chưa có đáp án)';
    const correctImg = correctOpt && correctOpt.image ? renderImageHtml(correctOpt.image, 'review-image') : '';

    let qImg = q.image ? renderImageHtml(q.image, 'review-image') : '';

    let yourLine = '';
    if (ans !== null) {
      const yourLetter = String.fromCharCode(65 + ans);
      const yourOpt = q.options[ans];
      const isCorrect = q.hasAnswer && ans === q.answer;
      const yourImg = yourOpt && yourOpt.image ? renderImageHtml(yourOpt.image, 'review-image') : '';
      yourLine = `<div class="review-line your-ans ${isCorrect ? 'is-correct' : ''}">
        Bạn chọn: <strong>${yourLetter}. ${renderFormula(yourOpt ? yourOpt.text : '')}</strong>
        ${yourImg}
      </div>`;
    }

    item.innerHTML = `
      <span class="review-tag ${status}">${statusText}</span>
      <div class="review-q">Câu ${i + 1}. ${renderFormula(q.question)}</div>
      ${qImg}
      ${yourLine}
      ${q.hasAnswer ? `<div class="review-line correct-ans">Đáp án đúng: ${correctLetter}. ${renderFormula(correctText)}${correctImg}</div>` : ''}
    `;
    area.appendChild(item);
  });
}

document.getElementById('btn-retry').addEventListener('click', () => {
  document.getElementById('btn-start').click();
});
document.getElementById('btn-home').addEventListener('click', () => {
  clearInterval(state.timer);
  showScreen('screen-home');
});

// Khởi tạo lightbox khi load
window.addEventListener('load', initLightbox);

// ============================================================
//  FORM BÁO LỖI (Web3Forms)
// ============================================================

function initReportForm() {
  const fab = document.getElementById('btn-report');
  const modal = document.getElementById('report-modal');
  const closeBtn = document.getElementById('report-close');
  const cancelBtn = document.getElementById('report-cancel');
  const form = document.getElementById('report-form');
  const statusEl = document.getElementById('report-status');
  const submitBtn = document.getElementById('report-submit');

  if (!fab || !modal || !form) return;

  function openModal() {
    modal.classList.add('active');
    statusEl.textContent = '';
    statusEl.className = 'report-status';
    setTimeout(() => document.getElementById('report-name').focus(), 100);
  }

  function closeModal() {
    modal.classList.remove('active');
  }

  fab.addEventListener('click', openModal);
  closeBtn.addEventListener('click', closeModal);
  cancelBtn.addEventListener('click', closeModal);

  // Click ra ngoài modal để đóng
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  // ESC để đóng
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('active')) closeModal();
  });

  // Xử lý gửi form
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('report-name').value.trim();
    const message = document.getElementById('report-message').value.trim();

    if (!name || !message) {
      statusEl.textContent = '⚠ Vui lòng điền đầy đủ tên và nội dung báo lỗi.';
      statusEl.className = 'report-status error';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Đang gửi...';
    statusEl.textContent = '';
    statusEl.className = 'report-status';

    try {
      const formData = new FormData(form);
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(Object.fromEntries(formData))
      });

      const result = await response.json();

      if (result.success) {
        statusEl.textContent = '✅ Đã gửi báo lỗi! Cảm ơn bạn.';
        statusEl.className = 'report-status success';
        form.reset();
        setTimeout(closeModal, 1800);
      } else {
        statusEl.textContent = '❌ ' + (result.message || 'Gửi thất bại, thử lại sau.');
        statusEl.className = 'report-status error';
      }
    } catch (err) {
      console.error('Report form error:', err);
      statusEl.textContent = '❌ Không kết nối được. Kiểm tra mạng rồi thử lại.';
      statusEl.className = 'report-status error';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Gửi báo lỗi';
    }
  });
}

// Gọi khi load trang
window.addEventListener('load', initReportForm);