# EduPro — Learning Management System

A browser-based LMS built for Badr University of Cairo (BUC). Teachers can create courses, add lectures and quizzes, and track student performance. Students can enroll, watch lectures, take quizzes, and earn certificates — all with no server or installation required.

## Features

**For Teachers**
- Create and manage courses with difficulty levels and categories
- Add lectures with embedded YouTube videos and PDF materials
- Build quizzes with multiple choice and true/false questions, with a timer
- View enrolled students, progress bars, and average grades

**For Students**
- Browse and enroll in available courses
- Watch lectures and mark them complete
- Take timed quizzes with instant scoring
- Track progress per course with visual progress bars
- View grade history and performance ratings
- Download completion certificates (auto-issued on 100% completion)

## Getting Started

No installation needed. Just open `index.html` in any modern browser.

### Demo Accounts

| Role    | Email                   | Password |
|---------|-------------------------|----------|
| Teacher | doctor@buc.edu.eg       | 123456   |
| Student | student@buc.edu.eg      | 123456   |

## Tech Stack

- HTML5, CSS3, Vanilla JavaScript (ES6+)
- Browser LocalStorage for data persistence (Firebase-ready)
- YouTube iFrame API for lecture videos

## Project Structure

edupro/
├── index.html          # All pages and modals
├── style.css           # Styling and responsive layout
├── app.js              # Core logic (auth, routing, features)
└── firebase-config.js  # Data layer (LocalStorage simulator)



## Grading Scale

| Score   | Rating        |
|---------|---------------|
| 90–100% | ★★★ Excellent  |
| 80–89%  | ⭐ Very Good   |
| 70–79%  | ✓ Good        |
| 60–69%  | ✓ Satisfactory |
| < 60%   | ✗ Needs Improvement |

## Certificate Requirements

A certificate is issued automatically when a student has:
1. Completed 100% of course lectures
2. Passed all course quizzes (score ≥ 60%)
