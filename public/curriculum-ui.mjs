import { sources } from './catalog.mjs';
import { programs, lessons, gradeLesson } from './curriculum.mjs';

const storageKey = 'cezo-curriculum-completed-v1';

function completedLessons() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

export function curriculumProgress(completed=completedLessons()) {
  return { completed:lessons.filter(({id}) => completed.has(id)).length,total:lessons.length };
}

function recordCompletion(id) {
  const completed = completedLessons();
  completed.add(id);
  try {
    localStorage.setItem(storageKey,JSON.stringify([...completed]));
    return true;
  } catch {
    return false;
  }
}

export function createCurriculumUI({ main, escape, heading, link }) {
  const href = (program,lesson) => '#library/'+program+(lesson ? '/'+lesson : '');

  function overview() {
    const completed = completedLessons();
    const { completed:count,total } = curriculumProgress(completed);
    main.innerHTML = heading('Giáo trình CSCA','Học theo bài có ví dụ và tự kiểm tra, rồi luyện trong ngân hàng CEZO hoặc mở tài liệu của đơn vị tổ chức.')
      + `<section class="panel course-intro"><h2>Chọn lộ trình học</h2>
      <p>Chọn môn CSCA theo yêu cầu của trường. Hai lộ trình Trung văn luyện đọc và từ vựng theo từng khối chuyên ngành.</p>
      <p class="small">Nội dung bài học và lời giải đang dùng tiếng Việt.</p>
      <p class="small">Tiến độ trên trình duyệt này · ${count}/${total} bài đã trả lời đúng toàn bộ câu tự kiểm tra</p></section>
      <div class="directory section-space">${Object.entries(programs).map(([id,program]) => {
        const items = lessons.filter((lesson) => lesson.program === id);
        const done = items.filter(({id:lessonId}) => completed.has(lessonId)).length;
        return `<article class="card course-card"><h2><a href="${href(id)}">${escape(program.title)}</a></h2>
          <p>${escape(program.goal)}</p><p class="small">${items.length} bài · ${done} đã hoàn thành tự kiểm tra</p></article>`;
      }).join('')}</div><p class="section-space"><a href="#library/notes">Xem ghi chú nhanh</a> · <a href="#sources">Xem nguồn và quyền sử dụng</a></p>`;
  }

  function programPage(id) {
    const program = programs[id];
    const completed = completedLessons();
    const items = lessons.filter((lesson) => lesson.program === id);
    main.innerHTML = heading(program.title,'Nội dung bài học và lời giải đang dùng tiếng Việt.')
      + `<p><a href="#library">Tất cả giáo trình</a></p>
      <section class="panel section-space"><h2>Bài học</h2><ol class="course-list">${items.map((lesson) => `<li>
        <a href="${href(id,lesson.id)}">${escape(lesson.title)}</a>
        <span class="small">${completed.has(lesson.id) ? 'Đã hoàn thành tự kiểm tra' : `<span lang="vi" data-original>${escape(lesson.goal)}</span>`}</span></li>`).join('')}</ol></section>
      <section class="panel section-space"><h2>Giáo trình và tài liệu tham khảo</h2>
      <ul class="course-references">${program.refs.map((key) => `<li>${link(sources[key])}<p class="small"><span>${escape(sources[key].use)}</span> <span>${escape(sources[key].rights)}</span></p></li>`).join('')}</ul>
      <a href="#sources">Xem thông tin nguồn và giấy phép</a></section>`;
  }

  function lessonPage(lesson) {
    const { program,id,title,goal,method,example,questions,skills,topic,source } = lesson;
    const section = lessons.filter((item) => item.program === program);
    const index = section.indexOf(lesson);
    const blankProgress = completedLessons().has(id) ? 'Đã hoàn thành tự kiểm tra trên trình duyệt này.' : '';
    main.innerHTML = heading(title,'Nội dung bài học và lời giải đang dùng tiếng Việt.')
      + `<p><a href="${href(program)}">${escape(programs[program].title)}</a></p>
      ${skills ? `<p class="small">Kỹ năng luyện trong bài · ${skills.map(escape).join(' · ')}</p>` : ''}
      <section class="panel"><p lang="vi" data-original>${escape(goal)}</p>
      <h2>Cách làm</h2><ol lang="vi" data-original>${method.map((step) => `<li>${escape(step)}</li>`).join('')}</ol>
      <h3>Ví dụ có lời giải</h3><p lang="vi" data-original>${escape(example)}</p></section>
      <section class="panel section-space"><h2>Tự kiểm tra</h2><form id="lesson-quiz">
      ${questions.map((question,i) => `<fieldset><legend lang="vi" data-original><strong>${i+1}. ${escape(question.prompt)}</strong></legend>
        ${question.options.map((option,j) => `<label class="choice"><input required type="radio" name="q${i}" value="${j}"><span data-original>${escape(option)}</span></label>`).join('')}
        <p class="notice lesson-explanation" data-explanation="${i}" hidden></p></fieldset>`).join('')}
      <div class="actions"><button class="button">Chấm bài</button><button class="button button-plain" type="reset">Làm lại</button></div>
      <p id="lesson-result" class="small" role="status">${blankProgress}</p></form></section>
      <section class="panel section-space"><h2>Học tiếp</h2><div class="actions">${section[index+1] ? `<a class="button button-plain" href="${href(program,section[index+1].id)}">Bài tiếp theo</a>` : ''}
      <a href="#start/${program}/practice/${encodeURIComponent(topic)}">Luyện thêm · ${escape(topic)}</a>
      ${link(sources[source],'Mở tài liệu tham chiếu')}</div><p class="small">Ví dụ và câu tự kiểm tra do CEZO biên soạn.</p></section>`;
    const form = main.querySelector('#lesson-quiz');
    const status = main.querySelector('#lesson-result');
    const explanations = [...form.querySelectorAll('[data-explanation]')];
    let hasResult = false;
    const clearFeedback = () => {
      if (!hasResult) return;
      hasResult = false;
      for (const feedback of explanations) feedback.hidden = true;
      status.textContent = completedLessons().has(id) ? 'Đã hoàn thành tự kiểm tra trên trình duyệt này.' : '';
    };
    form.addEventListener('change',clearFeedback);
    form.addEventListener('reset',clearFeedback);
    form.addEventListener('submit',(event) => {
      event.preventDefault();
      const values = new FormData(form);
      const marked = gradeLesson(lesson,questions.map((_,i) => values.has('q'+i) ? Number(values.get('q'+i)) : null));
      if (marked.includes(null)) return;
      hasResult = true;
      marked.forEach((correct,i) => {
        const item = questions[i];
        const feedback = explanations[i];
        feedback.classList.toggle('error',!correct);
        const explanation = document.createElement('span');
        explanation.lang = 'vi';
        explanation.dataset.original = '';
        explanation.textContent = (correct ? '' : item.options[item.answer]+'. ') + item.explanation;
        feedback.replaceChildren(correct ? 'Đúng. ' : 'Chưa đúng. Đáp án là ',explanation);
        feedback.hidden = false;
      });
      const score = marked.filter(Boolean).length;
      if (score === questions.length) {
        status.textContent = 'Đúng '+score+'/'+questions.length+'. Chúc mừng bạn! '+(recordCompletion(id)
          ? 'Đã ghi nhận hoàn thành trên trình duyệt này.' : 'Trình duyệt hiện không lưu được tiến độ.');
      } else {
        status.textContent = 'Đúng '+score+'/'+questions.length+'. Đọc lời giải rồi thử lại để củng cố bài này.';
      }
    });
  }

  return (program,id) => {
    if (!program) return overview();
    if (!Object.hasOwn(programs,program)) throw new Error('Không tìm thấy giáo trình.');
    if (!id) return programPage(program);
    const lesson = lessons.find((item) => item.program === program && item.id === id);
    if (!lesson) throw new Error('Không tìm thấy bài học.');
    return lessonPage(lesson);
  };
}
