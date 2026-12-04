import { publicLayout } from './layout.js';
import { supabaseErrorMessage } from './supabase-errors.js';
import { supabase, configured } from './supabase.js';
import { services, projects } from './catalog.js';
import { icon, refreshIcons, escapeHTML as esc, showDialog, dateBR } from './utils.js';
publicLayout();
let serviceData = services.filter((service) =>
    /curso|oficina|capacita|educa|aprendiz/i.test(`${service.nome} ${service.descricao}`)
  ),
  projectData = projects;
function renderCourses() {
  const categoryFilter = document.querySelector('#course-category-filter');
  const searchInput = document.querySelector('#course-search');
  const selectedCategory = categoryFilter.value;
  const categoriesList = [...new Set(serviceData.map((course) => courseCategory(course)))].sort(
    (a, b) => a.localeCompare(b, 'pt-BR')
  );
  categoryFilter.innerHTML =
    '<option value="">Todas as categorias</option>' +
    categoriesList
      .map((category) => `<option value="${esc(category)}">${esc(category)}</option>`)
      .join('');
  categoryFilter.value = categoriesList.includes(selectedCategory) ? selectedCategory : '';
  const query = normalizeSearch(searchInput.value.trim());
  const courses = serviceData.filter((course) => {
    const category = courseCategory(course);
    const text = normalizeSearch(`${course.nome || ''} ${course.descricao || ''} ${category}`);
    return (!categoryFilter.value || category === categoryFilter.value) && text.includes(query);
  });
  const categories = new Map();
  for (const course of courses) {
    const category = courseCategory(course);
    if (!categories.has(category)) categories.set(category, []);
    categories.get(category).push(course);
  }
  document.querySelector('#courses-list').innerHTML =
    [...categories]
      .map(
        ([category, items]) =>
          `<section class="course-category"><h3 class="course-category-title">${esc(category)}</h3><div class="project-grid">${items
            .map(
              (course) =>
                `<article class="project-card"><div class="project-image">${course.imagem_url ? `<img src="${esc(safeImage(course.imagem_url))}" alt="" loading="lazy">` : icon(course.icon || 'book-open')}<span>${esc(category)}</span></div><div class="project-copy"><h3>${esc(course.nome)}</h3><p class="card-description">${linkifyText(course.descricao)}</p><button class="text-button read-more" type="button" data-read-more>Ler mais</button><div class="project-bottom"><span>${icon('calendar-days')} ${coursePeriod(course)}</span><span class="course-status">${esc(course.status || 'Inscrições abertas')}</span><button class="icon-button" data-course="${esc(course.id)}" aria-label="Detalhes de ${esc(course.nome)}">${icon('arrow-up-right')}</button></div></div></article>`
            )
            .join('')}</div></section>`
      )
      .join('') ||
    `<p class="empty-state">${serviceData.length ? 'Nenhum curso encontrado com esses filtros.' : 'Novos cursos serão divulgados em breve.'}</p>`;
  bindReadMore(document.querySelector('#courses-list'));
  document.querySelectorAll('[data-course]').forEach(
    (button) =>
      (button.onclick = () => {
        const course = courses.find((item) => String(item.id) === button.dataset.course);
        const isEnrollmentOpen = (course.status || 'Inscrições abertas') === 'Inscrições abertas';
        const courseLink = safeCourseLink(course.link_curso);
        const helpLink = `contato.html?assunto=${encodeURIComponent(`Ajuda para inscrição: ${course.nome}`)}`;
        showDialog(
          course.nome,
          `<p><strong>${esc(courseCategory(course))}</strong></p><p>${linkifyText(course.descricao)}</p><p>Período: ${esc(coursePeriod(course))}. Status: ${esc(course.status || 'Inscrições abertas')}.</p>${isEnrollmentOpen && courseLink ? `<div class="form-actions"><a class="button" href="${esc(courseLink)}" target="_blank" rel="noopener noreferrer">Inscrever-se no curso ${icon('arrow-up-right')}</a><a class="button button-outline" href="${helpLink}">Pedir ajuda para se inscrever ${icon('arrow-up-right')}</a></div>` : `<p>${isEnrollmentOpen ? 'O link para inscrição ainda não foi informado.' : 'As inscrições para este curso não estão abertas no momento.'}</p><a class="button button-outline" href="${helpLink}">Pedir ajuda para se inscrever ${icon('arrow-up-right')}</a>`}`
        );
      })
  );
  refreshIcons();
}
function normalizeSearch(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}
document.querySelector('#course-search').addEventListener('input', renderCourses);
document.querySelector('#course-category-filter').addEventListener('change', renderCourses);
function coursePeriod(course) {
  const start = course.data_inicio ? dateBR(course.data_inicio) : '';
  const end = course.data_fim ? dateBR(course.data_fim) : '';
  if (start && end) return `${start} a ${end}`;
  if (start) return `A partir de ${start}`;
  if (end) return `Até ${end}`;
  return 'Datas a confirmar';
}
function courseCategory(course) {
  if (course.categoria) return course.categoria;
  const text = `${course.nome || ''} ${course.descricao || ''}`.toLowerCase();
  if (/profiss|trabalho|emprego|renda|currículo|curriculo/.test(text)) return 'Capacitação profissional';
  if (/art|costura|crochê|croche|bordado|beleza|criativ|culinária|culinaria/.test(text)) return 'Artes e ofícios';
  if (/saúde|saude|bem-estar|emocional|psic/.test(text)) return 'Saúde e bem-estar';
  if (/educa|curso|idioma|informática|informatica|cidadania|direitos/.test(text)) return 'Educação e cidadania';
  return 'Outros cursos';
}
function linkifyText(value) {
  const text = String(value || '');
  const urlPattern = /(https?:\/\/[^\s]+)/gi;
  let html = '';
  let lastIndex = 0;
  for (const match of text.matchAll(urlPattern)) {
    html += esc(text.slice(lastIndex, match.index));
    let url = match[0];
    const trailing = url.match(/[),.!;:?]+$/)?.[0] || '';
    if (trailing) url = url.slice(0, -trailing.length);
    html += `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>${esc(trailing)}`;
    lastIndex = match.index + match[0].length;
  }
  return html + esc(text.slice(lastIndex));
}
function renderProjects() {
  document.querySelector('#projects-list').innerHTML =
    projectData
      .map(
        (p) =>
          `<article class="project-card"><div class="project-image">${p.imagem_url ? `<img src="${esc(safeImage(p.imagem_url))}" alt="" loading="lazy">` : icon('sprout')}<span>${esc(p.label || 'PROJETO DA CASA')}</span></div><div class="project-copy"><h3>${esc(p.nome)}</h3><p class="card-description">${esc(p.descricao)}</p><button class="text-button read-more" type="button" data-read-more>Ler mais</button><div class="project-bottom"><span>${icon('calendar-days')} ${p.data_inicio ? dateBR(p.data_inicio) + (p.data_fim ? ' a ' + dateBR(p.data_fim) : '') : 'Consulte a programação'}</span><button class="icon-button" data-project="${esc(p.id)}" aria-label="Detalhes de ${esc(p.nome)}">${icon('arrow-up-right')}</button></div></div></article>`
      )
      .join('') || '<p class="empty-state">Novos projetos serão divulgados em breve.</p>';
  bindReadMore(document.querySelector('#projects-list'));
  document.querySelectorAll('[data-project]').forEach(
    (button) =>
      (button.onclick = () => {
        const p = projectData.find((p) => String(p.id) === button.dataset.project);
        showDialog(
          p.nome,
          `<p>${esc(p.descricao)}</p><p>Período: ${p.data_inicio ? dateBR(p.data_inicio) : 'a confirmar'}${p.data_fim ? ' até ' + dateBR(p.data_fim) : ''}.</p><a class="button" href="contato.html?assunto=${encodeURIComponent(p.nome)}">Tenho interesse ${icon('arrow-up-right')}</a>`
        );
      })
  );
  refreshIcons();
}
function bindReadMore(container) {
  container.querySelectorAll('[data-read-more]').forEach((button) => {
    button.onclick = () => {
      const description = button.previousElementSibling;
      const expanded = description.classList.toggle('expanded');
      button.textContent = expanded ? 'Ler menos' : 'Ler mais';
    };
  });
}
function safeImage(url) {
  try {
    const parsed = new URL(url, location.origin);
    return parsed.protocol === 'https:' || parsed.origin === location.origin ? parsed.href : '';
  } catch {
    return '';
  }
}
function safeCourseLink(url) {
  try {
    const parsed = new URL(url);
    return ['https:', 'http:'].includes(parsed.protocol) && parsed.hostname ? parsed.href : '';
  } catch {
    return '';
  }
}
const tabText = {
  missao:
    'Acolher e fortalecer mulheres, oferecendo cuidado, orientação e oportunidades para transformar suas próprias histórias.',
  visao:
    'Ser um espaço de referência em acolhimento e promoção da autonomia das mulheres, contribuindo para uma comunidade mais justa e solidária.',
  valores:
    'Respeito, empatia, dignidade, inclusão, ética e compromisso com a autonomia de cada mulher.',
};
const tabs = [...document.querySelectorAll('[data-tab]')];
tabs.forEach((tab, index) => {
  tab.onclick = () => {
    tabs.forEach((t) => {
      t.setAttribute('aria-selected', String(t === tab));
      t.tabIndex = t === tab ? 0 : -1;
    });
    document.querySelector('#about-panel').textContent = tabText[tab.dataset.tab];
    document.querySelector('#about-panel').setAttribute('aria-labelledby', tab.id);
  };
  tab.onkeydown = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      const next =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? tabs.length - 1
            : (index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].click();
      tabs[next].focus();
    }
  };
});
if (configured) {
  try {
    const [s, p] = await Promise.all([
      supabase.from('servicos').select('*').eq('ativo', true).order('created_at'),
      supabase.from('projetos').select('*').eq('status', 'Ativo').order('created_at'),
    ]);
    if (s.error || p.error) throw s.error || p.error;
    serviceData = s.data;
    projectData = p.data;
    for (const item of [...serviceData, ...projectData])
      if (item.imagem_url && !item.imagem_url.startsWith('https://')) {
        const { data } = await supabase.storage
          .from('casa-mamae-margarida')
          .createSignedUrl(item.imagem_url, 3600);
        item.imagem_url = data?.signedUrl || '';
      }
  } catch (error) {
    serviceData = [];
    projectData = [];
    document.querySelector('#catalog-note').textContent = supabaseErrorMessage(
      error,
      'Não foi possível carregar o catálogo. Tente novamente mais tarde.'
    );
  }
} else {
  document.querySelector('#catalog-note').textContent =
    'Conteúdo ilustrativo. Cursos, projetos e programação serão confirmados pela instituição.';
}
renderCourses();
renderProjects();
