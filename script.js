// ============================================================
//  SCRIPT CHÍNH - KHÔNG PHỤ THUỘC THƯ VIỆN NGOÀI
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
  const opts = q.options.map((text, i) => ({ text, isCorrect: i === q.answer }));
  const shuffled = shuffle(opts);
  return {
    ...q,
    options: shuffled.map(o => o.text),
    answer: shuffled.findIndex(o => o.isCorrect),
    hasAnswer: q.answer !== -1 && q.answer !== undefined && q.answer !== null
  };
}

// ============================================================
//  HÀM RENDER CÔNG THỨC (thay thế MathJax/KaTeX)
// ============================================================

// Bảng ký hiệu Hy Lạp và toán tử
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

// Đọc 1 nhóm {...} bắt đầu từ vị trí i (i trỏ tới '{')
// Trả về { content, end } với end là vị trí sau '}'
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

// Render 1 đoạn LaTeX -> HTML
function renderLatex(src) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];

    // ----- Lệnh bắt đầu bằng backslash -----
    if (c === '\\') {
      // Đọc tên lệnh
      let j = i + 1;
      if (j >= src.length) { i++; continue; }
      // Lệnh 1 ký tự (\, \; \! \ )
      if (!/[a-zA-Z]/.test(src[j])) {
        const key = '\\' + src[j];
        out += SYMBOLS[key] !== undefined ? SYMBOLS[key] : src[j];
        i = j + 1;
        continue;
      }
      // Lệnh nhiều ký tự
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

      // Ký hiệu đã biết
      if (SYMBOLS[cmd] !== undefined) {
        const val = SYMBOLS[cmd];
        // Nếu là hàm (sin, cos...) -> chữ đứng
        if (/^\\(sin|cos|tan|cot|arcsin|arccos|arctan|log|ln|exp|max|min)$/.test(cmd)) {
          out += `<span class="mathop">${val}</span>`;
        } else {
          out += `<span class="greek">${val}</span>`;
        }
        i = j;
        continue;
      }

      // Lệnh lạ -> in nguyên văn
      out += escapeHtml(cmd);
      i = j;
      continue;
    }

    // ----- Chỉ số dưới _{...} -----
    if (c === '_') {
      const g = readGroup(src, i + 1);
      out += `<span class="sub">${renderLatex(g.content)}</span>`;
      i = g.end;
      continue;
    }

    // ----- Chỉ số trên ^{...} -----
    if (c === '^') {
      const g = readGroup(src, i + 1);
      out += `<span class="sup">${renderLatex(g.content)}</span>`;
      i = g.end;
      continue;
    }

    // ----- Ký tự thường -----
    if (c === '{' || c === '}') { i++; continue; } // bỏ ngoặc nhóm
    out += escapeHtml(c);
    i++;
  }
  return out;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Hàm chính: biến chuỗi có $...$ thành HTML (escape phần text thường)
function renderFormula(text) {
  if (!text) return '';
  let out = '';
  let i = 0;
  while (i < text.length) {
    const start = text.indexOf('$', i);
    if (start === -1) {
      out += escapeHtml(text.slice(i));
      break;
    }
    out += escapeHtml(text.slice(i, start));
    const end = text.indexOf('$', start + 1);
    if (end === -1) {
      out += escapeHtml(text.slice(start));
      break;
    }
    const latex = text.slice(start + 1, end);
    out += `<span class="formula">${renderLatex(latex)}</span>`;
    i = end + 1;
  }
  return out;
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

function renderQuestion() {
  const q = state.questions[state.current];
  const total = state.questions.length;

  document.getElementById('quiz-progress').textContent = `Câu ${state.current + 1} / ${total}`;
  document.getElementById('progress-fill').style.width = `${((state.current + 1) / total) * 100}%`;

  const qText = document.getElementById('question-text');
  qText.innerHTML = `Câu ${state.current + 1}. ${renderFormula(q.question)}`;

  const optionsArea = document.getElementById('options-area');
  optionsArea.innerHTML = '';

  const oldWarn = document.getElementById('question-warning');
  if (oldWarn) oldWarn.remove();

  const userChoice = state.answers[state.current];

  q.options.forEach((optText, idx) => {
    const letter = String.fromCharCode(65 + idx);
    const div = document.createElement('div');
    div.className = 'option' + (userChoice === idx ? ' selected' : '');
    div.innerHTML = `
      <span class="option-letter">${letter}.</span>
      <span class="option-text">${renderFormula(optText)}</span>
    `;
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
    const correctText = q.hasAnswer ? renderFormula(q.options[q.answer]) : '(chưa có đáp án)';

    let yourLine = '';
    if (ans !== null) {
      const yourLetter = String.fromCharCode(65 + ans);
      const isCorrect = q.hasAnswer && ans === q.answer;
      yourLine = `<div class="review-line your-ans ${isCorrect ? 'is-correct' : ''}">
        Bạn chọn: <strong>${yourLetter}. ${renderFormula(q.options[ans])}</strong>
      </div>`;
    }

    item.innerHTML = `
      <span class="review-tag ${status}">${statusText}</span>
      <div class="review-q">Câu ${i + 1}. ${renderFormula(q.question)}</div>
      ${yourLine}
      ${q.hasAnswer ? `<div class="review-line correct-ans">Đáp án đúng: ${correctLetter}. ${correctText}</div>` : ''}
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