/**
 * EduPro - Database Simulator
 * Simulates Firebase using browser LocalStorage
 */
const DB = {
    P: 'edupro_',

    _get(key) {
        try { return JSON.parse(localStorage.getItem(this.P + key)); } catch { return null; }
    },
    _set(key, val) {
        localStorage.setItem(this.P + key, JSON.stringify(val));
    },
    _id() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    },

    // ── Users ──────────────────────────────────────────────
    getUsers()            { return this._get('users') || []; },
    getUserById(id)       { return this.getUsers().find(u => u.id === id) || null; },
    getUserByEmail(email) { return this.getUsers().find(u => u.email === email) || null; },
    createUser(data) {
        const users = this.getUsers();
        const user  = { id: this._id(), createdAt: new Date().toISOString(), ...data };
        users.push(user);
        this._set('users', users);
        return user;
    },

    // ── Courses ────────────────────────────────────────────
    getCourses()                  { return this._get('courses') || []; },
    getCourseById(id)             { return this.getCourses().find(c => c.id === id) || null; },
    getCoursesByTeacher(tid)      { return this.getCourses().filter(c => c.teacherId === tid); },
    createCourse(data) {
        const list   = this.getCourses();
        const course = { id: this._id(), enrolledCount: 0, createdAt: new Date().toISOString(), ...data };
        list.push(course);
        this._set('courses', list);
        return course;
    },
    updateCourse(id, data) {
        const list = this.getCourses();
        const i    = list.findIndex(c => c.id === id);
        if (i !== -1) { list[i] = { ...list[i], ...data }; this._set('courses', list); return list[i]; }
        return null;
    },
    deleteCourse(id) {
        this._set('courses',     this.getCourses().filter(c => c.id !== id));
        this._set('lectures',    this.getLectures().filter(l => l.courseId !== id));
        this._set('quizzes',     this.getQuizzes().filter(q => q.courseId !== id));
        this._set('enrollments', this.getEnrollments().filter(e => e.courseId !== id));
    },

    // ── Lectures ───────────────────────────────────────────
    getLectures()              { return this._get('lectures') || []; },
    getLecturesByCourse(cid)   { return this.getLectures().filter(l => l.courseId === cid).sort((a,b) => a.order - b.order); },
    getLectureById(id)         { return this.getLectures().find(l => l.id === id) || null; },
    createLecture(data) {
        const list    = this.getLectures();
        const lecture = { id: this._id(), createdAt: new Date().toISOString(), ...data };
        list.push(lecture);
        this._set('lectures', list);
        return lecture;
    },
    deleteLecture(id) { this._set('lectures', this.getLectures().filter(l => l.id !== id)); },

    // ── Quizzes ────────────────────────────────────────────
    getQuizzes()            { return this._get('quizzes') || []; },
    getQuizzesByCourse(cid) { return this.getQuizzes().filter(q => q.courseId === cid); },
    getQuizById(id)         { return this.getQuizzes().find(q => q.id === id) || null; },
    createQuiz(data) {
        const list = this.getQuizzes();
        const quiz = { id: this._id(), createdAt: new Date().toISOString(), ...data };
        list.push(quiz);
        this._set('quizzes', list);
        return quiz;
    },
    deleteQuiz(id) { this._set('quizzes', this.getQuizzes().filter(q => q.id !== id)); },

    // ── Enrollments ────────────────────────────────────────
    getEnrollments()               { return this._get('enrollments') || []; },
    getEnrollmentsByStudent(sid)   { return this.getEnrollments().filter(e => e.studentId === sid); },
    getEnrollmentsByCourse(cid)    { return this.getEnrollments().filter(e => e.courseId === cid); },
    getEnrollment(sid, cid)        { return this.getEnrollments().find(e => e.studentId === sid && e.courseId === cid) || null; },
    createEnrollment(studentId, courseId) {
        const list       = this.getEnrollments();
        const enrollment = {
            id: this._id(), studentId, courseId,
            enrolledAt: new Date().toISOString(),
            completedLectures: [], progress: 0
        };
        list.push(enrollment);
        this._set('enrollments', list);
        const course = this.getCourseById(courseId);
        if (course) this.updateCourse(courseId, { enrolledCount: (course.enrolledCount || 0) + 1 });
        return enrollment;
    },
    updateEnrollment(id, data) {
        const list = this.getEnrollments();
        const i    = list.findIndex(e => e.id === id);
        if (i !== -1) { list[i] = { ...list[i], ...data }; this._set('enrollments', list); }
    },

    // ── Grades ─────────────────────────────────────────────
    getGrades()                          { return this._get('grades') || []; },
    getGradesByStudent(sid)              { return this.getGrades().filter(g => g.studentId === sid); },
    getGradesByStudentAndCourse(sid,cid) { return this.getGrades().filter(g => g.studentId === sid && g.courseId === cid); },
    getGradeByQuiz(sid, qid)             { return this.getGrades().find(g => g.studentId === sid && g.quizId === qid) || null; },
    saveGrade(data) {
        const list = this.getGrades();
        const i    = list.findIndex(g => g.studentId === data.studentId && g.quizId === data.quizId);
        if (i !== -1) { list[i] = { ...list[i], ...data, updatedAt: new Date().toISOString() }; }
        else          { list.push({ id: this._id(), submittedAt: new Date().toISOString(), ...data }); }
        this._set('grades', list);
    },

    // ── Certificates ───────────────────────────────────────
    getCertificates()            { return this._get('certificates') || []; },
    getCertificatesByStudent(sid){ return this.getCertificates().filter(c => c.studentId === sid); },
    getCertificate(sid, cid)     { return this.getCertificates().find(c => c.studentId === sid && c.courseId === cid) || null; },
    createCertificate(studentId, courseId) {
        if (this.getCertificate(studentId, courseId)) return this.getCertificate(studentId, courseId);
        const list = this.getCertificates();
        const cert = { id: this._id(), studentId, courseId, issuedAt: new Date().toISOString() };
        list.push(cert);
        this._set('certificates', list);
        return cert;
    },

    // ── Seed Demo Data ─────────────────────────────────────
    init() {
        if (this._get('initialized')) return;

        const teacher = this.createUser({
            name: 'Dr. Ahmed Mohamed', email: 'doctor@buc.edu.eg', password: '123456',
            role: 'teacher', department: 'Computer Science',
            phone: '+20 100 000 0001',
            bio: 'Professor of Computer Science at Badr University of Cairo with 15 years of experience.'
        });

        const student = this.createUser({
            name: 'Sara Hassan', email: 'student@buc.edu.eg', password: '123456',
            role: 'student', studentId: 'BUC2024001',
            department: 'Computer Science', level: '2',
            phone: '+20 100 000 0002'
        });

        // Courses
        const c1 = this.createCourse({
            title: 'Introduction to Programming', icon: '💻',
            description: 'Learn the fundamentals of programming using Python. Covers variables, loops, functions, and object-oriented programming concepts.',
            teacherId: teacher.id, teacherName: teacher.name,
            category: 'Computer Science', level: 'beginner',
            requirements: 'No prior programming experience required.'
        });
        const c2 = this.createCourse({
            title: 'Data Structures & Algorithms', icon: '🌳',
            description: 'Explore fundamental data structures: arrays, linked lists, trees, and graphs. Learn algorithmic thinking and complexity analysis.',
            teacherId: teacher.id, teacherName: teacher.name,
            category: 'Computer Science', level: 'intermediate',
            requirements: 'Basic programming knowledge required.'
        });
        const c3 = this.createCourse({
            title: 'Web Development Fundamentals', icon: '🌐',
            description: 'Build modern websites using HTML, CSS, and JavaScript. Learn responsive design, DOM manipulation, and basic web APIs.',
            teacherId: teacher.id, teacherName: teacher.name,
            category: 'Web Development', level: 'beginner',
            requirements: 'Basic computer skills required.'
        });

        // Lectures for c1
        [
            { title: 'Introduction & Setup',    description: 'Course overview and setting up your development environment.', videoUrl: 'https://www.youtube.com/embed/kqtD5dpn9C8', duration: '45 min', order: 1 },
            { title: 'Variables & Data Types',   description: 'Understanding variables, strings, numbers, and booleans.',      videoUrl: 'https://www.youtube.com/embed/kqtD5dpn9C8', duration: '60 min', order: 2 },
            { title: 'Control Flow',             description: 'If statements, loops, and conditional logic in Python.',         videoUrl: 'https://www.youtube.com/embed/kqtD5dpn9C8', duration: '55 min', order: 3 },
            { title: 'Functions',                description: 'Defining functions, parameters, return values, and scope.',      videoUrl: 'https://www.youtube.com/embed/kqtD5dpn9C8', duration: '50 min', order: 4 },
        ].forEach(l => this.createLecture({ courseId: c1.id, ...l }));

        // Lectures for c2
        [
            { title: 'Arrays & Dynamic Lists', description: 'Working with arrays and resizable lists.',        videoUrl: 'https://www.youtube.com/embed/kqtD5dpn9C8', duration: '50 min', order: 1 },
            { title: 'Linked Lists',           description: 'Singly and doubly linked list implementations.',  videoUrl: 'https://www.youtube.com/embed/kqtD5dpn9C8', duration: '65 min', order: 2 },
            { title: 'Stacks & Queues',        description: 'Stack and queue data structures with examples.',  videoUrl: 'https://www.youtube.com/embed/kqtD5dpn9C8', duration: '55 min', order: 3 },
        ].forEach(l => this.createLecture({ courseId: c2.id, ...l }));

        // Lectures for c3
        [
            { title: 'HTML Basics',        description: 'Structuring web pages with HTML elements.',       videoUrl: 'https://www.youtube.com/embed/kqtD5dpn9C8', duration: '40 min', order: 1 },
            { title: 'CSS Styling',        description: 'Styling and laying out pages with CSS.',           videoUrl: 'https://www.youtube.com/embed/kqtD5dpn9C8', duration: '55 min', order: 2 },
            { title: 'JavaScript Basics', description: 'Adding interactivity with JavaScript.',            videoUrl: 'https://www.youtube.com/embed/kqtD5dpn9C8', duration: '70 min', order: 3 },
        ].forEach(l => this.createLecture({ courseId: c3.id, ...l }));

        // Quizzes for c1
        this.createQuiz({
            courseId: c1.id, title: 'Quiz 1: Variables & Data Types', duration: 20,
            questions: [
                { id: 'q1', type: 'mcq', text: 'Which of the following is a valid Python variable name?',
                  options: ['2myVar', 'my-var', 'my_var', 'my var'], answer: 2 },
                { id: 'q2', type: 'truefalse', text: 'Python is a dynamically typed language.', answer: true },
                { id: 'q3', type: 'mcq', text: 'What does type(3.14) return in Python?',
                  options: ['int', 'float', 'double', 'number'], answer: 1 },
                { id: 'q4', type: 'mcq', text: 'Which symbol starts a comment in Python?',
                  options: ['//', '/* */', '#', '--'], answer: 2 },
                { id: 'q5', type: 'truefalse', text: 'Strings in Python can be defined with both single and double quotes.', answer: true }
            ]
        });
        this.createQuiz({
            courseId: c1.id, title: 'Quiz 2: Control Flow', duration: 25,
            questions: [
                { id: 'q1', type: 'mcq', text: 'Which keyword starts a conditional block in Python?',
                  options: ['when', 'if', 'condition', 'check'], answer: 1 },
                { id: 'q2', type: 'mcq', text: 'How many times does "for i in range(5)" iterate?',
                  options: ['4', '5', '6', '0'], answer: 1 },
                { id: 'q3', type: 'truefalse', text: 'A while loop can run infinitely if its condition never becomes False.', answer: true },
                { id: 'q4', type: 'mcq', text: 'What does "break" do inside a loop?',
                  options: ['Skips the current iteration', 'Exits the loop entirely', 'Pauses execution', 'Restarts the loop'], answer: 1 },
                { id: 'q5', type: 'mcq', text: 'What is the correct Python keyword for else-if?',
                  options: ['else if', 'elseif', 'elif', 'otherwise'], answer: 2 }
            ]
        });

        // Quiz for c2
        this.createQuiz({
            courseId: c2.id, title: 'Quiz 1: Arrays & Lists', duration: 15,
            questions: [
                { id: 'q1', type: 'mcq', text: 'What is the time complexity of accessing an element in an array by index?',
                  options: ['O(n)', 'O(log n)', 'O(1)', 'O(n²)'], answer: 2 },
                { id: 'q2', type: 'truefalse', text: 'A dynamic array can resize itself automatically.', answer: true },
                { id: 'q3', type: 'mcq', text: 'Which operation is most expensive in a linked list?',
                  options: ['Insert at head', 'Insert at tail (with tail pointer)', 'Access by index', 'Delete head'], answer: 2 }
            ]
        });

        // Enroll demo student in c1 with partial progress
        const enr = this.createEnrollment(student.id, c1.id);
        const lects = this.getLecturesByCourse(c1.id);
        if (lects.length >= 2) {
            this.updateEnrollment(enr.id, {
                completedLectures: [lects[0].id, lects[1].id],
                progress: Math.round((2 / lects.length) * 100)
            });
        }

        // Demo grade
        const quizzes = this.getQuizzesByCourse(c1.id);
        if (quizzes.length > 0) {
            this.saveGrade({
                studentId: student.id, courseId: c1.id,
                quizId: quizzes[0].id, quizTitle: quizzes[0].title,
                courseTitle: c1.title, score: 80,
                totalQuestions: 5, correctAnswers: 4
            });
        }

        this._set('initialized', true);
    }
};

DB.init();
