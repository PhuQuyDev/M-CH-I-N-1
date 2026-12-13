// ============================================================
//  SCRIPT CHÍNH - XỬ LÝ LOGIC TRANG WEB
//  Chỉnh sửa đáp án: vào các file data/chuongX.js
// ============================================================

const state = {
  chapters: [],        // mảng dữ liệu các chương được chọn
  questions: [],       // mảng câu hỏi đã trộn
  current: 0,
  answers: [],         // đáp án người dùng chọn: {qid, choice}
  timer: null,
  timeLeft: 15 * 60,   // 15 phút
};

// Gộp dữ liệu từ các file data theo chương
function getChapterData(chapNum) {
  const map = {
    1: window.CHUONG_1,
    2: window.CHUONG_2,
    3: window.CHUONG_3,
    4: window.CHUONG_4,
  };
  return map[chapNum] || [];
}

// ---------- TIỆN ÍCH ----------
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Trộn đáp án trong 1 câu, trả về mảng options mới + correctIndex mới
function shuffleOptions(q) {
  const opts = q.options.map((text, i) => ({
    text,
    isCorrect: i === q.answer
  }));
  const shuffled = shuffle(opts);
  const newCorrect = shuffled.findIndex(o => o.isCorrect);
  return {
    ...q,
    options: shuffled.map(o => o.text),
    answer: newCorrect,
    hasAnswer: q.answer !== -1 && q.answer !== undefined
  };
}

// Render công thức LaTeX trong text: $...$ hoặc \(...\)
function renderMath(text) {
  if (!text) return '';
  return text;
}

function typeMath() {
  if (window.MathJax && MathJax.typesetPromise) {
    MathJax.typesetPromise().catch(() => {});
  }
}

// ---------- CHUYỂN MÀN HÌNH ----------
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---------- BẮT ĐẦU LÀM BÀI ----------
document.getElementById('btn-start').addEventListener('click', () => {
  const checks = [...document.querySelectorAll('.chapter-checkbox:checked')];
  const errorEl = document.getElementById('home-error');

  if (checks.length === 0) {
    errorEl.textContent = '⚠ Vui lòng chọn ít nhất 1 chương!';
    return;
  }
  errorEl.textContent = '';

  // Thu thập câu hỏi từ các chương đã chọn
  let allQuestions = [];
  checks.forEach(cb => {
    const num = parseInt(cb.value);
    const data = getChapterData(num);
    allQuestions = allQuestions.concat(data);
  });

  if (allQuestions.length === 0) {
    errorEl.textContent = '⚠ Chương đã chọn chưa có dữ liệu câu hỏi!';
    return;
  }

  // Trộn câu hỏi + trộn đáp án từng câu
  state.questions = shuffle(allQuestions).map(shuffleOptions);
  state.current = 0;
  state.answers = new Array(state.questions.length).fill(null);
  state.timeLeft = 15 * 60;

  startTimer();
  renderQuestion();
  showScreen('screen-quiz');
});

// ---------- ĐỒNG HỒ ----------
function startTimer() {
  clearInterval(state.timer);
  updateTimerDisplay();
  state.timer = setInterval(() => {
    state.timeLeft--;
    updateTimerDisplay();
    if (state.timeLeft <= 0) {
      clearInterval(state.timer);
      autoSubmit();
    }
  }, 1000);
}

function updateTimerDisplay() {
  const m = Math.floor(state.timeLeft / 60);
  const s = state.timeLeft % 60;
  const el = document.getElementById('quiz-timer');
  el.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  el.classList.toggle('warning', state.timeLeft <= 60);
}

// ---------- RENDER CÂU HỎI ----------
function renderQuestion() {
  const q = state.questions[state.current];
  const total = state.questions.length;

  document.getElementById('quiz-progress').textContent = `Câu ${state.current + 1} / ${total}`;
  document.getElementById('progress-fill').style.width = `${((state.current + 1) / total) * 100}%`;

  const qText = document.getElementById('question-text');
  qText.innerHTML = `Câu ${state.current + 1}. ${renderMath(q.question)}`;

  // Cảnh báo nếu chương chưa có đáp án
  const warnEl = document.getElementById('question-warning');
  if (warnEl) warnEl.remove();

  const optionsArea = document.getElementById('options-area');
  optionsArea.innerHTML = '';

  const userChoice = state.answers[state.current];

  q.options.forEach((optText, idx) => {
    const letter = String.fromCharCode(65 + idx); // A, B, C, D
    const div = document.createElement('div');
    div.className = 'option' + (userChoice === idx ? ' selected' : '');
    div.innerHTML = `
      <span class="option-letter">${letter}.</span>
      <span class="option-text">${renderMath(optText)}</span>
    `;
    div.addEventListener('click', () => selectOption(idx));
    optionsArea.appendChild(div);
  });

  // Nếu câu này chưa có đáp án đúng (chương 4) -> hiện thông báo
  if (!q.hasAnswer) {
    const warn = document.createElement('div');
    warn.id = 'question-warning';
    warn.style.cssText = 'margin-top:12px;padding:10px 14px;background:#fef3c7;color:#92400e;border-radius:8px;font-size:.9rem;';
    warn.textContent = '⚠ Câu hỏi này thuộc chương chưa có đáp án (chưa học tới) — bạn vẫn có thể chọn nhưng sẽ không được tính điểm.';
    qText.insertAdjacentElement('afterend', warn);
  }

  // Nút điều hướng
  document.getElementById('btn-prev').disabled = state.current === 0;
  document.getElementById('btn-next').disabled = state.current === total - 1;
  document.getElementById('btn-submit').style.display = 'inline-block';

  typeMath();
}

function selectOption(idx) {
  state.answers[state.current] = idx;
  renderQuestion();
}

// ---------- ĐIỀU HƯỚNG ----------
document.getElementById('btn-prev').addEventListener('click', () => {
  if (state.current > 0) {
    state.current--;
    renderQuestion();
  }
});

document.getElementById('btn-next').addEventListener('click', () => {
  if (state.current < state.questions.length - 1) {
    state.current++;
    renderQuestion();
  }
});

document.getElementById('btn-submit').addEventListener('click', () => {
  const unanswered = state.answers.filter(a => a === null).length;
  if (unanswered > 0) {
    if (!confirm(`Bạn còn ${unanswered} câu chưa làm. Vẫn nộp bài?`)) return;
  }
  submitQuiz();
});

function autoSubmit() {
  alert('⏰ Hết giờ! Bài làm được nộp tự động.');
  submitQuiz();
}

// ---------- NỘP BÀI & CHẤM ĐIỂM ----------
function submitQuiz() {
  clearInterval(state.timer);

  let correct = 0, wrong = 0, unanswered = 0, gradable = 0;

  state.questions.forEach((q, i) => {
    const ans = state.answers[i];
    if (ans === null) {
      unanswered++;
    } else if (!q.hasAnswer) {
      // Câu chưa có đáp án -> không tính điểm
    } else if (ans === q.answer) {
      correct++;
      gradable++;
    } else {
      wrong++;
      gradable++;
    }
  });

  // Tính điểm trên thang 10, chỉ tính câu có đáp án
  const totalGradable = state.questions.filter(q => q.hasAnswer).length;
  const score = totalGradable > 0
    ? Math.round((correct / totalGradable) * 100) / 10
    : 0;

  // Cập nhật UI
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

    if (!q.hasAnswer) {
      status = 'unanswered';
      statusText = 'Chưa có đáp án';
    } else if (ans === null) {
      status = 'unanswered';
      statusText = 'Chưa làm';
    } else if (ans === q.answer) {
      status = 'correct';
      statusText = 'Đúng';
    } else {
      status = 'wrong';
      statusText = 'Sai';
    }

    const item = document.createElement('div');
    item.className = `review-item ${status}`;

    const correctLetter = q.hasAnswer ? String.fromCharCode(65 + q.answer) : '?';
    const correctText = q.hasAnswer ? q.options[q.answer] : '(chưa có đáp án)';

    let yourLine = '';
    if (ans !== null) {
      const yourLetter = String.fromCharCode(65 + ans);
      const isCorrect = q.hasAnswer && ans === q.answer;
      yourLine = `<div class="review-line your-ans ${isCorrect ? 'is-correct' : ''}">
        Bạn chọn: <strong>${yourLetter}. ${renderMath(q.options[ans])}</strong>
      </div>`;
    }

    item.innerHTML = `
      <span class="review-tag ${status}">${statusText}</span>
      <div class="review-q">Câu ${i + 1}. ${renderMath(q.question)}</div>
      ${yourLine}
      ${q.hasAnswer ? `<div class="review-line correct-ans">Đáp án đúng: ${correctLetter}. ${renderMath(correctText)}</div>` : ''}
    `;
    area.appendChild(item);
  });

  typeMath();
}

// ---------- VỀ TRANG CHỦ / LÀM LẠI ----------
document.getElementById('btn-retry').addEventListener('click', () => {
  document.getElementById('btn-start').click();
});

document.getElementById('btn-home').addEventListener('click', () => {
  clearInterval(state.timer);
  showScreen('screen-home');
});