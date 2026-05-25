/**
 * EduPro - Application Logic
 */

// ── State ──────────────────────────────────────────────────────────────
let currentUser = null;
let currentQuiz = null;
let quizTimer   = null;
let quizAnswers = {};

// ── Utilities ──────────────────────────────────────────────────────────
function showPage(id) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(id).classList.add('active');
}

function showTab(tabId, pageEl) {
    const root = pageEl || document;
    root.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    root.querySelectorAll('.nav-link[data-tab]').forEach(l => l.classList.remove('active'));
    const tab  = root.querySelector('#' + tabId);
    const link = root.querySelector(`.nav-link[data-tab="${tabId}"]`);
    if (tab)  tab.classList.add('active');
    if (link) link.classList.add('active');
}

function showModal(id)  { document.getElementById(id).classList.add('show'); }
function hideModal(id)  { document.getElementById(id).classList.remove('show'); }

function showAlert(elId, msg, type = 'error') {
    const el = document.getElementById(elId);
    if (!el) return;
    el.textContent = msg;
    el.className   = `alert alert-${type} show`;
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 4000);
}

function formatDate(str) {
    if (!str) return '—';
    return new Date(str).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function levelBadge(level) {
    const map = {
        beginner:     '<span class="badge badge-beginner">Beginner</span>',
        intermediate: '<span class="badge badge-intermediate">Intermediate</span>',
        advanced:     '<span class="badge badge-advanced">Advanced</span>'
    };
    return map[level] || '';
}

function gradeClass(score) {
    if (score >= 90) return 'grade-excellent';
    if (score >= 70) return 'grade-good';
    if (score >= 60) return 'grade-warning';
    return '';
}

function gradeLabel(score) {
    if (score >= 90) return '★★★ Excellent';
    if (score >= 80) return '⭐ Very Good';
    if (score >= 70) return '✓ Good';
    if (score >= 60) return '✓ Satisfactory';
    return '✗ Needs Improvement';
}

function toEmbedUrl(url) {
    if (!url) return '';
    const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/);
    return m ? `https://www.youtube.com/embed/${m[1]}` : url;
}

// ── Auth ───────────────────────────────────────────────────────────────
function login() {
    const email    = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    if (!email || !password) { showAlert('login-alert', 'Please fill in all fields.'); return; }

    const user = DB.getUserByEmail(email);
    if (!user || user.password !== password) { showAlert('login-alert', 'Invalid email or password.'); return; }

    currentUser = user;
    sessionStorage.setItem('edupro_session', JSON.stringify(user));

    if (user.role === 'teacher') { loadTeacherDashboard(); showPage('teacher-page'); }
    else                         { loadStudentDashboard(); showPage('student-page'); }
}

function register() {
    const name     = document.getElementById('reg-name').value.trim();
    const email    = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const role     = document.getElementById('reg-role').value;
    const dept     = document.getElementById('reg-department').value.trim();

    if (!name || !email || !password || !role) { showAlert('register-alert', 'Please fill in all required fields.'); return; }
    if (password.length < 6)                   { showAlert('register-alert', 'Password must be at least 6 characters.'); return; }
    if (DB.getUserByEmail(email))              { showAlert('register-alert', 'An account with this email already exists.'); return; }

    const extra = role === 'student'
        ? { studentId: 'BUC' + Date.now().toString().slice(-6), level: document.getElementById('reg-level').value || '1' }
        : {};

    DB.createUser({ name, email, password, role, department: dept || 'General', ...extra });
    showAlert('register-alert', 'Account created! Please log in.', 'success');
    setTimeout(() => toggleAuth('login'), 1800);
}

function logout() {
    clearInterval(quizTimer);
    currentUser = null;
    currentQuiz = null;
    sessionStorage.removeItem('edupro_session');
    showPage('auth-page');
}

function toggleAuth(view) {
    document.getElementById('login-form').style.display    = view === 'login'    ? 'block' : 'none';
    document.getElementById('register-form').style.display = view === 'register' ? 'block' : 'none';
}

// ── Student Dashboard ──────────────────────────────────────────────────
function loadStudentDashboard() {
    const page = document.getElementById('student-page');
    refreshStudentSidebar();
    renderAvailableCourses();
    renderMyCourses();
    renderProgress();
    renderGrades();
    renderCertificates();
    renderStudentProfile();
    showTab('student-courses', page);
}

function refreshStudentSidebar() {
    document.getElementById('student-name').textContent = currentUser.name;
    const enrs   = DB.getEnrollmentsByStudent(currentUser.id);
    const grades = DB.getGradesByStudent(currentUser.id);
    const certs  = DB.getCertificatesByStudent(currentUser.id);
    const avg    = grades.length ? Math.round(grades.reduce((s,g) => s + g.score, 0) / grades.length) : null;

    document.getElementById('s-stat-enrolled').textContent = enrs.length;
    document.getElementById('s-stat-avg').textContent      = avg !== null ? avg + '%' : '—';
    document.getElementById('s-stat-certs').textContent    = certs.length;
}

function renderAvailableCourses() {
    const enrIds    = DB.getEnrollmentsByStudent(currentUser.id).map(e => e.courseId);
    const container = document.getElementById('available-courses');
    const courses   = DB.getCourses();

    if (!courses.length) {
        container.innerHTML = noData('📚', 'No courses available yet.');
        return;
    }
    container.innerHTML = courses.map(c => {
        const enrolled   = enrIds.includes(c.id);
        const enr        = DB.getEnrollment(currentUser.id, c.id);
        const lectures   = DB.getLecturesByCourse(c.id);
        const quizzes    = DB.getQuizzesByCourse(c.id);
        const progress   = enr ? enr.progress || 0 : 0;
        return `
        <div class="course-card" onclick="openCourseModal('${c.id}')">
            <div class="course-header">
                <div class="course-icon">${c.icon || '📖'}</div>
                <h3>${c.title}</h3>
            </div>
            <div class="course-body">
                <p style="color:#666;font-size:.9rem;margin-bottom:10px">${c.description.slice(0,100)}…</p>
                <div class="course-meta">
                    <span>👨‍🏫 ${c.teacherName}</span>
                    <span>📚 ${lectures.length} lectures</span>
                    <span>📝 ${quizzes.length} quizzes</span>
                </div>
                ${levelBadge(c.level)}
                ${enrolled ? `<div class="course-progress"><small>Progress: ${progress}%</small>
                    <div class="progress-bar"><div class="progress-fill" style="width:${progress}%"></div></div></div>` : ''}
                <div class="course-actions">
                    ${enrolled
                        ? `<button class="btn btn-success btn-small" onclick="event.stopPropagation();openCourseModal('${c.id}')">📖 Continue</button>`
                        : `<button class="btn btn-primary btn-small" onclick="event.stopPropagation();enrollCourse('${c.id}')">✅ Enroll</button>`}
                    <button class="btn btn-secondary btn-small" onclick="event.stopPropagation();openCourseModal('${c.id}')">ℹ Details</button>
                </div>
            </div>
        </div>`;
    }).join('');
}

function renderMyCourses() {
    const enrs      = DB.getEnrollmentsByStudent(currentUser.id);
    const container = document.getElementById('my-courses-list');
    if (!enrs.length) { container.innerHTML = noData('📭', 'You are not enrolled in any courses yet.'); return; }
    container.innerHTML = enrs.map(enr => {
        const c        = DB.getCourseById(enr.courseId);
        if (!c) return '';
        const lectures = DB.getLecturesByCourse(c.id);
        const quizzes  = DB.getQuizzesByCourse(c.id);
        const progress = enr.progress || 0;
        return `
        <div class="course-card" onclick="openCourseModal('${c.id}')">
            <div class="course-header">
                <div class="course-icon">${c.icon || '📖'}</div>
                <h3>${c.title}</h3>
            </div>
            <div class="course-body">
                <div class="course-meta">
                    <span>📚 ${lectures.length} lectures</span>
                    <span>📝 ${quizzes.length} quizzes</span>
                </div>
                <div class="course-progress"><small>Progress: ${progress}%</small>
                    <div class="progress-bar"><div class="progress-fill" style="width:${progress}%"></div></div>
                </div>
                <div class="course-actions">
                    <button class="btn btn-primary btn-small" onclick="event.stopPropagation();openCourseModal('${c.id}')">📖 Open Course</button>
                </div>
            </div>
        </div>`;
    }).join('');
}

function renderProgress() {
    const enrs      = DB.getEnrollmentsByStudent(currentUser.id);
    const container = document.getElementById('progress-list');
    if (!enrs.length) { container.innerHTML = noData('📊', 'Enroll in a course to track your progress.'); return; }
    container.innerHTML = enrs.map(enr => {
        const c      = DB.getCourseById(enr.courseId);
        if (!c) return '';
        const lects  = DB.getLecturesByCourse(c.id);
        const qzs    = DB.getQuizzesByCourse(c.id);
        const grades = DB.getGradesByStudentAndCourse(currentUser.id, c.id);
        const avg    = grades.length ? Math.round(grades.reduce((s,g) => s+g.score,0)/grades.length) : null;
        const done   = enr.completedLectures?.length || 0;
        const prog   = enr.progress || 0;
        return `
        <div class="progress-item">
            <h3>${c.icon || '📖'} ${c.title}</h3>
            <div class="progress-details">
                <div class="progress-stat"><div class="progress-stat-value">${done}/${lects.length}</div><div class="progress-stat-label">Lectures Done</div></div>
                <div class="progress-stat"><div class="progress-stat-value">${grades.length}/${qzs.length}</div><div class="progress-stat-label">Quizzes Taken</div></div>
                <div class="progress-stat"><div class="progress-stat-value">${prog}%</div><div class="progress-stat-label">Progress</div></div>
                <div class="progress-stat"><div class="progress-stat-value">${avg !== null ? avg+'%' : '—'}</div><div class="progress-stat-label">Avg Grade</div></div>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${prog}%"></div></div>
            <p style="margin-top:8px;font-size:.9rem;color:#666">Enrolled: ${formatDate(enr.enrolledAt)}</p>
        </div>`;
    }).join('');
}

function renderGrades() {
    const grades    = DB.getGradesByStudent(currentUser.id);
    const wrap      = document.getElementById('grades-table-wrap');
    if (!grades.length) { wrap.innerHTML = noData('📋', 'No grades yet — take a quiz!'); return; }
    wrap.innerHTML = `
    <table class="grades-table">
        <thead><tr><th>Course</th><th>Quiz</th><th>Score</th><th>Correct</th><th>Rating</th><th>Date</th></tr></thead>
        <tbody>${grades.map(g => `
            <tr>
                <td>${g.courseTitle || '—'}</td>
                <td>${g.quizTitle  || '—'}</td>
                <td><span class="grade-value">${g.score}%</span></td>
                <td>${g.correctAnswers}/${g.totalQuestions}</td>
                <td class="${gradeClass(g.score)}">${gradeLabel(g.score)}</td>
                <td>${formatDate(g.submittedAt)}</td>
            </tr>`).join('')}
        </tbody>
    </table>`;
}

function renderCertificates() {
    const certs     = DB.getCertificatesByStudent(currentUser.id);
    const container = document.getElementById('certificates-grid');
    if (!certs.length) { container.innerHTML = noData('🏆', 'Complete a course to earn your first certificate!'); return; }
    container.innerHTML = certs.map(cert => {
        const c = DB.getCourseById(cert.courseId);
        return `
        <div class="certificate-card">
            <div class="certificate-icon">🏆</div>
            <h3>${c?.title || 'Course Completion'}</h3>
            <p class="certificate-date">Issued: ${formatDate(cert.issuedAt)}</p>
            <div class="certificate-actions">
                <button class="btn btn-secondary btn-small" onclick="downloadCert('${cert.id}')">⬇ Download</button>
            </div>
        </div>`;
    }).join('');
}

function renderStudentProfile() {
    const u = currentUser;
    document.getElementById('sp-name').textContent    = u.name;
    document.getElementById('sp-email').textContent   = u.email;
    document.getElementById('sp-dept').textContent    = u.department || '—';
    document.getElementById('sp-id').textContent      = u.studentId  || '—';
    document.getElementById('sp-level').textContent   = u.level ? 'Level ' + u.level : '—';
    document.getElementById('sp-phone').textContent   = u.phone || '—';
    document.getElementById('sp-joined').textContent  = formatDate(u.createdAt);
}

function studentNav(tabId) {
    showTab(tabId, document.getElementById('student-page'));
}

function enrollCourse(courseId) {
    if (DB.getEnrollment(currentUser.id, courseId)) { showAlert('student-alert', 'Already enrolled!', 'warning'); return; }
    DB.createEnrollment(currentUser.id, courseId);
    showAlert('student-alert', 'Successfully enrolled!', 'success');
    renderAvailableCourses(); renderMyCourses(); refreshStudentSidebar();
}

// ── Course Modal ───────────────────────────────────────────────────────
function openCourseModal(courseId) {
    const c       = DB.getCourseById(courseId);
    if (!c) return;
    const lects   = DB.getLecturesByCourse(courseId);
    const qzs     = DB.getQuizzesByCourse(courseId);
    const enr     = currentUser.role === 'student' ? DB.getEnrollment(currentUser.id, courseId) : null;
    const enrolled = !!enr;

    document.getElementById('modal-course-title').textContent       = c.title;
    document.getElementById('modal-course-desc').textContent        = c.description;
    document.getElementById('modal-course-teacher').textContent     = c.teacherName;
    document.getElementById('modal-course-level').innerHTML         = levelBadge(c.level);
    document.getElementById('modal-course-category').textContent    = c.category;
    document.getElementById('modal-course-req').textContent         = c.requirements || 'None';
    document.getElementById('modal-course-students').textContent    = c.enrolledCount || 0;

    // Lectures list
    document.getElementById('modal-lectures').innerHTML = !lects.length
        ? '<p class="text-muted">No lectures added yet.</p>'
        : lects.map(l => {
            const done = enr?.completedLectures?.includes(l.id);
            return `
            <div class="lecture-item">
                <div style="display:flex;align-items:center;gap:10px">
                    <span class="lecture-icon">${done ? '✅' : '📹'}</span>
                    <div class="lecture-info"><h4>${l.title}</h4><p>${l.description} · ${l.duration}</p></div>
                </div>
                ${enrolled
                    ? `<button class="btn btn-primary btn-small" onclick="openLecture('${l.id}','${courseId}')">Watch</button>`
                    : `<span class="text-muted">Enroll to access</span>`}
            </div>`;
        }).join('');

    // Quizzes list
    document.getElementById('modal-quizzes').innerHTML = !qzs.length
        ? '<p class="text-muted">No quizzes added yet.</p>'
        : qzs.map(q => {
            const grade = enrolled ? DB.getGradeByQuiz(currentUser.id, q.id) : null;
            return `
            <div class="quiz-item">
                <div class="quiz-info">
                    <h4>📝 ${q.title}</h4>
                    <p>${q.questions?.length || 0} questions · ${q.duration} min${grade ? ' · Score: ' + grade.score + '%' : ''}</p>
                </div>
                ${enrolled
                    ? `<button class="btn btn-primary btn-small" onclick="startQuiz('${q.id}','${courseId}')">${grade ? 'Retake' : 'Take Quiz'}</button>`
                    : `<span class="text-muted">Enroll to access</span>`}
            </div>`;
        }).join('');

    showModal('course-modal');
}

// ── Lecture Viewer ─────────────────────────────────────────────────────
function openLecture(lectureId, courseId) {
    const l = DB.getLectureById(lectureId);
    if (!l) return;

    document.getElementById('lv-title').textContent       = l.title;
    document.getElementById('lv-description').textContent = l.description;
    document.getElementById('lv-video').src               = l.videoUrl || '';

    const pdfBtn = document.getElementById('lv-pdf');
    if (l.pdfUrl) {
        pdfBtn.style.display = 'inline-flex';
        pdfBtn.onclick = () => window.open(l.pdfUrl, '_blank');
    } else {
        pdfBtn.style.display = 'none';
    }

    document.getElementById('lv-done').onclick = () => {
        markLectureDone(lectureId, courseId);
        hideModal('lecture-modal');
    };

    hideModal('course-modal');
    showModal('lecture-modal');
}

function markLectureDone(lectureId, courseId) {
    const enr = DB.getEnrollment(currentUser.id, courseId);
    if (!enr) return;
    const done = enr.completedLectures || [];
    if (done.includes(lectureId)) { showAlert('student-alert', 'Already marked complete.', 'info'); return; }
    done.push(lectureId);
    const lects    = DB.getLecturesByCourse(courseId);
    const progress = Math.round((done.length / lects.length) * 100);
    DB.updateEnrollment(enr.id, { completedLectures: done, progress });
    checkCertEligibility(courseId, progress);
    renderProgress(); renderMyCourses(); renderAvailableCourses(); refreshStudentSidebar();
    showAlert('student-alert', 'Lecture marked as complete!', 'success');
}

function checkCertEligibility(courseId, progress) {
    if (progress < 100) return;
    const qzs    = DB.getQuizzesByCourse(courseId);
    const grades = DB.getGradesByStudentAndCourse(currentUser.id, courseId);
    if (qzs.length && !qzs.every(q => { const g = grades.find(g => g.quizId === q.id); return g && g.score >= 60; })) return;
    if (!DB.getCertificate(currentUser.id, courseId)) {
        DB.createCertificate(currentUser.id, courseId);
        renderCertificates(); refreshStudentSidebar();
        setTimeout(() => showAlert('student-alert', '🏆 Certificate earned! Check your Certificates tab.', 'success'), 400);
    }
}

function downloadCert(certId) {
    alert('Certificate PDF download — coming soon!');
}

// ── Quiz System ────────────────────────────────────────────────────────
function startQuiz(quizId, courseId) {
    const quiz = DB.getQuizById(quizId);
    if (!quiz) return;
    currentQuiz = { ...quiz, courseId };
    quizAnswers = {};

    hideModal('course-modal');

    document.getElementById('quiz-inner').innerHTML = `
        <div class="quiz-header">
            <h2>📝 ${quiz.title}</h2>
            <div class="quiz-info">
                <span>Questions: ${quiz.questions.length}</span>
                <span class="quiz-timer" id="quiz-timer">⏱ ${String(quiz.duration).padStart(2,'0')}:00</span>
            </div>
        </div>
        <div id="quiz-questions">
            ${quiz.questions.map((q, i) => buildQuestion(q, i)).join('')}
        </div>
        <div class="quiz-actions">
            <button class="btn btn-primary" onclick="submitQuiz()">Submit Quiz</button>
            <button class="btn btn-secondary" onclick="cancelQuiz()">Cancel</button>
        </div>`;

    showModal('quiz-modal');
    startTimer(quiz.duration * 60);
}

function buildQuestion(q, idx) {
    if (q.type === 'mcq') {
        return `
        <div class="question-container">
            <div class="question-number">Question ${idx + 1}</div>
            <div class="question-text">${q.text}</div>
            <div class="options">
                ${q.options.map((opt, i) => `
                <label class="option" onclick="pickOption(this,'${q.id}',${i})">
                    <input type="radio" name="q_${q.id}" value="${i}"> ${opt}
                </label>`).join('')}
            </div>
        </div>`;
    }
    if (q.type === 'truefalse') {
        return `
        <div class="question-container">
            <div class="question-number">Question ${idx + 1}</div>
            <div class="question-text">${q.text}</div>
            <div class="options">
                <label class="option" onclick="pickOption(this,'${q.id}','true')"><input type="radio" name="q_${q.id}" value="true"> True ✓</label>
                <label class="option" onclick="pickOption(this,'${q.id}','false')"><input type="radio" name="q_${q.id}" value="false"> False ✗</label>
            </div>
        </div>`;
    }
    return '';
}

function pickOption(el, qId, val) {
    el.closest('.options').querySelectorAll('.option').forEach(o => o.classList.remove('selected'));
    el.classList.add('selected');
    quizAnswers[qId] = val;
}

function startTimer(seconds) {
    clearInterval(quizTimer);
    let remaining = seconds;
    quizTimer = setInterval(() => {
        remaining--;
        const el = document.getElementById('quiz-timer');
        if (el) el.textContent = `⏱ ${String(Math.floor(remaining/60)).padStart(2,'0')}:${String(remaining%60).padStart(2,'0')}`;
        if (remaining <= 0) { clearInterval(quizTimer); submitQuiz(); }
    }, 1000);
}

function submitQuiz() {
    clearInterval(quizTimer);
    if (!currentQuiz) return;

    let correct = 0;
    currentQuiz.questions.forEach(q => {
        const a = quizAnswers[q.id];
        if (q.type === 'mcq'      && parseInt(a) === q.answer)        correct++;
        if (q.type === 'truefalse' && (a === 'true') === q.answer)    correct++;
    });

    const score  = Math.round((correct / currentQuiz.questions.length) * 100);
    const course = DB.getCourseById(currentQuiz.courseId);

    DB.saveGrade({
        studentId: currentUser.id, courseId: currentQuiz.courseId,
        quizId: currentQuiz.id, quizTitle: currentQuiz.title,
        courseTitle: course?.title || '—', score,
        totalQuestions: currentQuiz.questions.length, correctAnswers: correct
    });

    document.getElementById('quiz-inner').innerHTML = `
        <div class="quiz-header"><h2>Quiz Completed!</h2></div>
        <div style="text-align:center;padding:40px">
            <div style="font-size:4rem;margin-bottom:20px">${score >= 60 ? '🎉' : '😔'}</div>
            <h2 style="font-size:2.5rem;color:var(--primary-color);margin-bottom:10px">${score}%</h2>
            <p style="font-size:1.2rem;color:#666;margin-bottom:20px">${correct} out of ${currentQuiz.questions.length} correct</p>
            <p style="font-size:1.1rem;font-weight:bold">${gradeLabel(score)}</p>
        </div>
        <div class="quiz-actions">
            <button class="btn btn-primary" onclick="afterQuiz()">Done</button>
        </div>`;

    const enr = DB.getEnrollment(currentUser.id, currentQuiz.courseId);
    if (enr?.progress === 100) checkCertEligibility(currentQuiz.courseId, 100);
}

function afterQuiz() {
    hideModal('quiz-modal');
    renderGrades(); renderProgress(); refreshStudentSidebar();
}

function cancelQuiz() {
    clearInterval(quizTimer);
    hideModal('quiz-modal');
}

// ── Teacher Dashboard ──────────────────────────────────────────────────
function loadTeacherDashboard() {
    const page = document.getElementById('teacher-page');
    refreshTeacherSidebar();
    renderTeacherStats();
    renderTeacherCourses();
    renderStudentsTable();
    renderTeacherProfile();
    addQuestion(); // seed first question field
    showTab('teacher-stats', page);
}

function refreshTeacherSidebar() {
    document.getElementById('teacher-name').textContent = currentUser.name;
    const courses  = DB.getCoursesByTeacher(currentUser.id);
    const students = courses.reduce((n, c) => n + DB.getEnrollmentsByCourse(c.id).length, 0);
    document.getElementById('t-stat-courses').textContent  = courses.length;
    document.getElementById('t-stat-students').textContent = students;
}

function renderTeacherStats() {
    const courses  = DB.getCoursesByTeacher(currentUser.id);
    const students = courses.reduce((n,c) => n + DB.getEnrollmentsByCourse(c.id).length, 0);
    const lectures = courses.reduce((n,c) => n + DB.getLecturesByCourse(c.id).length, 0);
    const quizzes  = courses.reduce((n,c) => n + DB.getQuizzesByCourse(c.id).length, 0);
    document.getElementById('ts-courses').textContent  = courses.length;
    document.getElementById('ts-students').textContent = students;
    document.getElementById('ts-lectures').textContent = lectures;
    document.getElementById('ts-quizzes').textContent  = quizzes;
}

function renderTeacherCourses() {
    const courses   = DB.getCoursesByTeacher(currentUser.id);
    const container = document.getElementById('teacher-courses-list');

    // Populate dropdowns
    ['lec-course-id', 'qz-course-id'].forEach(id => {
        const sel = document.getElementById(id);
        if (!sel) return;
        sel.innerHTML = '<option value="">— Select a Course —</option>' +
            courses.map(c => `<option value="${c.id}">${c.title}</option>`).join('');
    });

    if (!courses.length) { container.innerHTML = noData('📚', 'No courses yet. Create your first course above!'); return; }
    container.innerHTML = courses.map(c => {
        const lects = DB.getLecturesByCourse(c.id);
        const qzs   = DB.getQuizzesByCourse(c.id);
        const stds  = DB.getEnrollmentsByCourse(c.id);
        return `
        <div class="course-card">
            <div class="course-header">
                <div class="course-icon">${c.icon || '📖'}</div>
                <h3>${c.title}</h3>
            </div>
            <div class="course-body">
                <div class="course-meta">
                    <span>👥 ${stds.length} students</span>
                    <span>📚 ${lects.length} lectures</span>
                    <span>📝 ${qzs.length} quizzes</span>
                </div>
                ${levelBadge(c.level)}
                <div class="course-actions">
                    <button class="btn btn-danger btn-small" onclick="deleteCourse('${c.id}')">🗑 Delete</button>
                </div>
            </div>
        </div>`;
    }).join('');
}

function renderStudentsTable() {
    const courses   = DB.getCoursesByTeacher(currentUser.id);
    const tbody     = document.getElementById('students-tbody');
    const rows      = [];

    courses.forEach(c => {
        DB.getEnrollmentsByCourse(c.id).forEach(enr => {
            const st     = DB.getUserById(enr.studentId);
            if (!st) return;
            const grades = DB.getGradesByStudentAndCourse(st.id, c.id);
            const avg    = grades.length ? Math.round(grades.reduce((s,g)=>s+g.score,0)/grades.length) : null;
            rows.push(`
            <tr>
                <td class="student-name">${st.name}</td>
                <td>${st.email}</td>
                <td>${c.title}</td>
                <td>
                    <div class="progress-bar" style="width:100px;display:inline-block;vertical-align:middle">
                        <div class="progress-fill" style="width:${enr.progress||0}%"></div>
                    </div>
                    <span style="margin-left:6px">${enr.progress||0}%</span>
                </td>
                <td>${avg !== null ? avg+'%' : '—'}</td>
                <td>${formatDate(enr.enrolledAt)}</td>
            </tr>`);
        });
    });

    tbody.innerHTML = rows.length
        ? rows.join('')
        : '<tr><td colspan="6" class="no-data">No students enrolled in your courses yet.</td></tr>';
}

function renderTeacherProfile() {
    const u = currentUser;
    document.getElementById('tp-name').textContent   = u.name;
    document.getElementById('tp-email').textContent  = u.email;
    document.getElementById('tp-dept').textContent   = u.department || '—';
    document.getElementById('tp-phone').textContent  = u.phone || '—';
    document.getElementById('tp-bio').textContent    = u.bio   || '—';
    document.getElementById('tp-joined').textContent = formatDate(u.createdAt);
}

function teacherNav(tabId) {
    showTab(tabId, document.getElementById('teacher-page'));
}

// ── Teacher Actions ────────────────────────────────────────────────────
function createCourse() {
    const title = document.getElementById('c-title').value.trim();
    const desc  = document.getElementById('c-desc').value.trim();
    const cat   = document.getElementById('c-category').value.trim();
    const level = document.getElementById('c-level').value;
    const icon  = document.getElementById('c-icon').value.trim() || '📖';
    const req   = document.getElementById('c-requirements').value.trim();

    if (!title || !desc || !cat || !level) { showAlert('teacher-alert', 'Please fill in all required fields.'); return; }

    DB.createCourse({ title, description: desc, category: cat, level, icon, requirements: req,
                      teacherId: currentUser.id, teacherName: currentUser.name });
    showAlert('teacher-alert', 'Course created successfully!', 'success');
    document.getElementById('create-course-form').reset();
    renderTeacherCourses(); renderTeacherStats(); refreshTeacherSidebar();
}

function addLecture() {
    const courseId = document.getElementById('lec-course-id').value;
    const title    = document.getElementById('lec-title').value.trim();
    const desc     = document.getElementById('lec-desc').value.trim();
    const videoUrl = document.getElementById('lec-video').value.trim();
    const duration = document.getElementById('lec-duration').value.trim();

    if (!courseId || !title || !desc) { showAlert('teacher-alert', 'Please fill in all required fields.'); return; }

    const order = DB.getLecturesByCourse(courseId).length + 1;
    DB.createLecture({ courseId, title, description: desc, videoUrl: toEmbedUrl(videoUrl), duration: duration || 'TBD', order });
    showAlert('teacher-alert', 'Lecture added!', 'success');
    document.getElementById('add-lecture-form').reset();
    renderTeacherStats();
}

function addQuiz() {
    const courseId = document.getElementById('qz-course-id').value;
    const title    = document.getElementById('qz-title').value.trim();
    const duration = parseInt(document.getElementById('qz-duration').value) || 30;

    if (!courseId || !title) { showAlert('teacher-alert', 'Please fill in all required fields.'); return; }

    const questions = [];
    document.querySelectorAll('.question-builder').forEach((qb, i) => {
        const type = qb.querySelector('.qb-type').value;
        const text = qb.querySelector('.qb-text').value.trim();
        if (!text) return;
        if (type === 'mcq') {
            const opts = Array.from(qb.querySelectorAll('.qb-opt')).map(o => o.value.trim()).filter(Boolean);
            const ans  = parseInt(qb.querySelector('.qb-ans-mcq').value);
            questions.push({ id: 'q'+(i+1), type, text, options: opts, answer: ans });
        } else {
            const ans  = qb.querySelector('.qb-ans-tf').value === 'true';
            questions.push({ id: 'q'+(i+1), type, text, answer: ans });
        }
    });

    if (!questions.length) { showAlert('teacher-alert', 'Add at least one question.'); return; }

    DB.createQuiz({ courseId, title, duration, questions });
    showAlert('teacher-alert', 'Quiz created!', 'success');
    document.getElementById('create-quiz-form').reset();
    document.getElementById('questions-builder').innerHTML = '';
    addQuestion();
    renderTeacherStats();
}

function addQuestion() {
    const container = document.getElementById('questions-builder');
    const num       = container.children.length + 1;
    const div       = document.createElement('div');
    div.className   = 'question-builder';
    div.style.cssText = 'background:var(--light-bg);padding:20px;border-radius:8px;margin-bottom:15px;border:1px solid var(--border-color)';
    div.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:15px">
            <strong>Question ${num}</strong>
            <button type="button" class="btn btn-danger btn-small" onclick="this.closest('.question-builder').remove()">Remove</button>
        </div>
        <div class="form-group">
            <label>Type</label>
            <select class="qb-type" onchange="toggleQType(this)">
                <option value="mcq">Multiple Choice</option>
                <option value="truefalse">True / False</option>
            </select>
        </div>
        <div class="form-group">
            <label>Question Text *</label>
            <textarea class="qb-text" rows="2" placeholder="Enter question…" style="width:100%;padding:10px;border:2px solid var(--border-color);border-radius:8px;font-family:inherit;resize:vertical"></textarea>
        </div>
        <div class="qb-mcq">
            <div class="form-group">
                <label>Options</label>
                ${[1,2,3,4].map(n=>`<input type="text" class="qb-opt" placeholder="Option ${n}" style="width:100%;padding:10px;border:2px solid var(--border-color);border-radius:8px;margin-bottom:8px;font-family:inherit">`).join('')}
            </div>
            <div class="form-group">
                <label>Correct Answer</label>
                <select class="qb-ans-mcq" style="width:100%;padding:10px;border:2px solid var(--border-color);border-radius:8px">
                    <option value="0">Option 1</option><option value="1">Option 2</option>
                    <option value="2">Option 3</option><option value="3">Option 4</option>
                </select>
            </div>
        </div>
        <div class="qb-tf" style="display:none">
            <div class="form-group">
                <label>Correct Answer</label>
                <select class="qb-ans-tf" style="width:100%;padding:10px;border:2px solid var(--border-color);border-radius:8px">
                    <option value="true">True</option><option value="false">False</option>
                </select>
            </div>
        </div>`;
    container.appendChild(div);
}

function toggleQType(sel) {
    const qb = sel.closest('.question-builder');
    qb.querySelector('.qb-mcq').style.display = sel.value === 'mcq'       ? 'block' : 'none';
    qb.querySelector('.qb-tf').style.display  = sel.value === 'truefalse' ? 'block' : 'none';
}

function deleteCourse(courseId) {
    if (!confirm('Delete this course and all its content? This cannot be undone.')) return;
    DB.deleteCourse(courseId);
    renderTeacherCourses(); renderTeacherStats(); renderStudentsTable(); refreshTeacherSidebar();
    showAlert('teacher-alert', 'Course deleted.', 'warning');
}

// ── Helpers ────────────────────────────────────────────────────────────
function noData(icon, msg) {
    return `<div class="no-data"><div class="no-data-icon">${icon}</div><p>${msg}</p></div>`;
}

// ── Init ───────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
    // Restore session
    try {
        const saved = sessionStorage.getItem('edupro_session');
        if (saved) {
            currentUser = JSON.parse(saved);
            if (currentUser.role === 'teacher') { loadTeacherDashboard(); showPage('teacher-page'); }
            else                                { loadStudentDashboard(); showPage('student-page'); }
            return;
        }
    } catch {}

    showPage('auth-page');
    addQuestion(); // initialise quiz builder

    // Login on Enter
    document.getElementById('login-password')?.addEventListener('keydown', e => {
        if (e.key === 'Enter') login();
    });
});
