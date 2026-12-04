import { test, expect } from '@playwright/test';

// Mantém testes ilustrativos isolados do banco real, mesmo com .env configurado.
test.beforeEach(async ({ page }) => {
  await page.route('**/js/supabase.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `export const configured=false; export const supabase=null; export function requireConnection(){throw new Error('Conexão não configurada. Nenhum dado foi enviado.');}`,
    })
  );
});
test('home loads, service expansion, details and tabs work', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Acolher');
  await expect(page.locator('.service-card')).toHaveCount(4);
  await page.locator('#projetos').scrollIntoViewIfNeeded();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.project-image img')].every(
      (img) => img.complete && img.naturalWidth > 0
    )
  );
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: `test-results/home-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole('button', { name: 'Conheça todos os serviços' }).click();
  await expect(page.locator('.service-card')).toHaveCount(8);
  await page.getByRole('button', { name: 'Saiba mais' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('link', { name: 'Solicitar atendimento' }).click();
  await expect(page.locator('[name="tipo_atendimento"]')).toHaveValue('Atendimento social');
  await page.goto('/');
  await page.getByRole('tab', { name: 'Nossos valores' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Respeito');
  expect(errors).toEqual([]);
});
test('home courses can be filtered by category and searched', async ({ page }) => {
  await page.goto('/');
  const categories = page.locator('#course-category-filter');
  await expect(
    categories.locator('option').filter({ hasText: 'Capacitação profissional' })
  ).toHaveCount(1);

  await categories.selectOption({ label: 'Capacitação profissional' });
  await expect(page.locator('.course-category-title')).toHaveText(['Capacitação profissional']);
  await expect(page.locator('#courses-list .project-card').first()).toBeVisible();

  const courseTitle = await page
    .locator('#courses-list .project-card .project-copy h3')
    .first()
    .textContent();
  await page.getByLabel('Pesquisar cursos').fill(courseTitle.trim());
  await expect(page.locator('#courses-list .project-card')).toHaveCount(1);
  await page.getByLabel('Pesquisar cursos').fill('curso-inexistente');
  await expect(page.locator('#courses-list')).toContainText(
    'Nenhum curso encontrado com esses filtros.'
  );
});
test('course signup opens its course link and offers help through contact', async ({ page }) => {
  await page.route('**/js/supabase.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
        const courses = [
          { id: 'course-with-link', nome: 'Curso com link', descricao: 'Descrição do curso.', categoria: 'Educação e cidadania', status: 'Inscrições abertas', link_curso: 'https://example.com/inscricao' },
          { id: 'course-without-link', nome: 'Curso sem link', descricao: 'Outro curso.', categoria: 'Educação e cidadania', status: 'Inscrições abertas' }
        ];
        export const configured = true;
        export const supabase = {
          from(table) {
            const query = {
              select() { return query; },
              eq() { return query; },
              order() { return Promise.resolve({ data: table === 'servicos' ? courses : [], error: null }); }
            };
            return query;
          }
        };
        export function requireConnection() { return supabase; }
      `,
    })
  );
  await page.goto('/');

  await page.locator('[data-course="course-with-link"]').click();
  const dialog = page.getByRole('dialog');
  const enrollmentLink = dialog.getByRole('link', { name: 'Inscrever-se no curso' });
  await expect(enrollmentLink).toHaveAttribute('href', 'https://example.com/inscricao');
  await expect(enrollmentLink).toHaveAttribute('target', '_blank');
  const helpLink = dialog.getByRole('link', { name: 'Pedir ajuda para se inscrever' });
  const helpUrl = new URL(await helpLink.getAttribute('href'), 'http://localhost');
  expect(helpUrl.pathname).toBe('/contato.html');
  expect(helpUrl.searchParams.get('assunto')).toBe('Ajuda para inscrição: Curso com link');

  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await page.locator('[data-course="course-without-link"]').click();
  await expect(page.getByRole('dialog')).toContainText('O link para inscrição ainda não foi informado.');
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Inscrever-se no curso' })).toHaveCount(0);
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Pedir ajuda para se inscrever' })).toBeVisible();
});
test('contact form does not simulate success when Supabase is not configured', async ({ page }) => {
  await page.goto('/contato.html');
  await page.getByLabel('Nome *', { exact: true }).fill('Pessoa de teste');
  await page.getByLabel('E-mail *').fill('teste@example.com');
  await page.getByLabel('Assunto *').fill('Teste de contato');
  await page.getByLabel('Mensagem *').fill('Gostaria de conhecer os projetos.');
  await page.getByLabel('Autorizo o uso').check();
  await page.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(page.locator('.form-status')).toContainText('Nenhum dado foi enviado');
});
test('login toggles password and dashboard does not expose data without configuration', async ({
  page,
}) => {
  await page.goto('/login.html');
  await page.getByRole('button', { name: 'Mostrar senha' }).click();
  await expect(page.locator('[name="password"]')).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Ocultar senha' }).click();
  await expect(page.locator('[name="password"]')).toHaveAttribute('type', 'password');
  await page.goto('/dashboard.html');
  await expect(page.locator('h1')).toHaveText('Conexão não configurada');
  await expect(page.locator('table')).toHaveCount(0);
});
test('all pages fit viewport and mobile navigation opens', async ({ page, isMobile }) => {
  for (const path of [
    '/',
    '/doacoes.html',
    '/contato.html',
    '/solicitar-atendimento.html',
    '/login.html',
    '/recuperar-senha.html',
    '/dashboard.html',
  ]) {
    await page.goto(path);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      path
    ).toBeTruthy();
  }
  if (isMobile) {
    await page.goto('/');
    await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
    await page.locator('nav').getByRole('link', { name: 'Doações', exact: true }).click();
    await expect(page).toHaveURL(/doacoes.html/);
  }
});
