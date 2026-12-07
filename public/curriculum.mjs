export const programs = {};
export const lessons = [];

export function gradeLesson(lesson, answers) {
  return lesson.questions.map(({answer}, index) => answers[index] == null ? null : answers[index] === answer);
}
