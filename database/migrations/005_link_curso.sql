-- Executar uma vez no SQL Editor do Supabase para adicionar links de inscrição aos cursos.
begin;

alter table public.servicos
  add column if not exists link_curso text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.servicos'::regclass
      and conname = 'servicos_link_curso_check'
  ) then
    alter table public.servicos
      add constraint servicos_link_curso_check
      check (link_curso is null or (length(link_curso) <= 2048 and link_curso ~* '^https?://'));
  end if;
end $$;

commit;
