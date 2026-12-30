-- Bom Mix · banco online. Nada aqui é acessível pelo navegador: só o servidor (função "api") chama as funções bm_*.
create schema if not exists loja;
revoke all on schema loja from public;

create table loja.eventos (
  seq bigint primary key, id text not null unique, tipo text not null, em timestamptz not null, recebido_em timestamptz not null default now(),
  por text not null, autorizado_por text, enviado_por text, aparelho text, sinc boolean not null default false, dados jsonb not null
);
create table loja.credenciais (usuario_id text primary key, sal text not null, hash text not null, falhas int not null default 0, bloqueado_ate timestamptz, em timestamptz not null default now());
create table loja.acessos (token text primary key, usuario_id text not null, expira timestamptz not null);
create index acessos_usuario on loja.acessos (usuario_id);
create table loja.autorizacoes (id text primary key, usuario_id text not null, acao text not null, em timestamptz not null default now(), usada_em timestamptz);
create table loja.mfa (usuario_id text primary key, chave text not null, ativo boolean not null default false, ultimo bigint not null default 0, reservas jsonb not null default '[]');
create table loja.desafios (id text primary key, usuario_id text not null, ate timestamptz not null, tentativas int not null default 0);
create table loja.confiaveis (aparelho text not null, usuario_id text not null, ate timestamptz not null, primary key (aparelho, usuario_id));
create table loja.aparelhos (id text primary key, nome text not null, situacao text not null check (situacao in ('autorizado', 'bloqueado')), em timestamptz not null default now(), por text not null, visto timestamptz);
create unique index aparelho_nome on loja.aparelhos (nome) where situacao = 'autorizado';
create table loja.imagens (id text primary key, jpeg text not null, largura int not null, altura int not null, em timestamptz not null default now(), por text not null);
create table loja.trilha (id bigint generated always as identity primary key, em timestamptz not null default now(), tipo text not null, usuario text, aparelho text, ip text, detalhe text not null default '');
-- computador da loja ligado ao online, códigos de uso único e o que foi recusado na sincronização
create table loja.computadores (id text primary key, nome text not null, ativo boolean not null default true, em timestamptz not null default now(), por text, visto timestamptz, seq bigint not null default 0);
create table loja.codigos (tipo text primary key check (tipo in ('ativacao', 'computador')), hash text not null, ate timestamptz not null, tentativas int not null default 0, por text);
create table loja.recusados (id text primary key, computador text, em timestamptz not null default now(), erro text not null, evento jsonb not null);

create function loja.sem_edicao() returns trigger language plpgsql set search_path = '' as $$ begin raise exception 'O histórico não pode ser alterado nem apagado'; end $$;
create trigger eventos_fixos before update or delete on loja.eventos for each row execute function loja.sem_edicao();
create trigger eventos_sem_truncate before truncate on loja.eventos for each statement execute function loja.sem_edicao();
create trigger trilha_fixa before update or delete on loja.trilha for each row execute function loja.sem_edicao();
create trigger trilha_sem_truncate before truncate on loja.trilha for each statement execute function loja.sem_edicao();

do $$ declare t text; begin
  foreach t in array array['eventos','credenciais','acessos','autorizacoes','mfa','desafios','confiaveis','aparelhos','imagens','trilha','computadores','codigos','recusados'] loop
    execute format('alter table loja.%I enable row level security', t);
  end loop; end $$;
grant usage on schema loja to service_role;
grant select, insert, update, delete on all tables in schema loja to service_role;
grant usage on all sequences in schema loja to service_role;

-- leitura em ordem, em partes
create function public.bm_eventos(p_desde bigint, p_limite int default 2000) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.seq), '[]'::jsonb) from (select seq, id, tipo, em, recebido_em, por, autorizado_por, sinc, dados from loja.eventos where seq > p_desde order by seq limit least(greatest(p_limite, 1), 5000)) x
$$;

-- grava um ou vários eventos de uma vez, só se ninguém gravou antes. Um comando por vez para a loja toda.
create function public.bm_gravar(p jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare s bigint; e jsonb; n int := 0; a jsonb;
begin
  perform pg_advisory_xact_lock(727001);
  select coalesce(max(seq), 0) into s from loja.eventos;
  if s <> (p->>'esperada')::bigint then return jsonb_build_object('conflito', true, 'seq', s); end if;
  if p ? 'usa_autorizacao' and p->>'usa_autorizacao' is not null then
    update loja.autorizacoes set usada_em = now() where id = p->>'usa_autorizacao' and usada_em is null; get diagnostics n = row_count;
    if n = 0 then return jsonb_build_object('autorizacao_usada', true); end if;
  end if;
  for e in select value from jsonb_array_elements(p->'eventos') loop
    s := s + 1;
    insert into loja.eventos (seq, id, tipo, em, recebido_em, por, autorizado_por, enviado_por, aparelho, sinc, dados)
    values (s, e->>'id', e->>'tipo', (e->>'em')::timestamptz, coalesce((e->>'recebido_em')::timestamptz, now()), e->>'por', e->>'autorizado_por', e->>'enviado_por', e->>'aparelho', coalesce((e->>'sinc')::boolean, false), coalesce(e->'dados', '{}'::jsonb));
  end loop;
  a := p->'pin';
  if a is not null and jsonb_typeof(a) = 'object' then
    insert into loja.credenciais (usuario_id, sal, hash) values (a->>'usuario', a->>'sal', a->>'hash')
    on conflict (usuario_id) do update set sal = excluded.sal, hash = excluded.hash, falhas = 0, bloqueado_ate = null, em = now();
  end if;
  for e in select value from jsonb_array_elements(coalesce(p->'recusados', '[]'::jsonb)) loop
    insert into loja.recusados (id, computador, erro, evento) values (e->>'id', p->>'computador', e->>'erro', e->'evento') on conflict (id) do nothing;
  end loop;
  return jsonb_build_object('ok', true, 'seq', s);
end $$;

-- pequenas operações de acesso e segurança
create function public.bm_acesso(op text, d jsonb default '{}'::jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare r jsonb; n int; f int;
begin
  case op
  when 'cred' then select to_jsonb(c) into r from loja.credenciais c where usuario_id = d->>'u';
  when 'falha' then
    update loja.credenciais set falhas = falhas + 1, bloqueado_ate = case when falhas + 1 >= 5 then now() + make_interval(secs => least(900, 30 * power(2, least(falhas - 4, 6)))) end where usuario_id = d->>'u' returning falhas into f; r := to_jsonb(f);
  when 'acertou' then update loja.credenciais set falhas = 0, bloqueado_ate = null where usuario_id = d->>'u' and (falhas > 0 or bloqueado_ate is not null);
  when 'erros_ip' then select to_jsonb(count(*)) into r from loja.trilha where tipo in ('pin_errado', 'codigo_errado') and ip = d->>'ip' and em > now() - interval '10 minutes' and id > (select coalesce(max(id), 0) - 5000 from loja.trilha);
  when 'abrir' then
    delete from loja.acessos where expira < now(); delete from loja.desafios where ate < now(); delete from loja.confiaveis where ate < now();
    insert into loja.acessos values (d->>'token', d->>'u', now() + interval '16 hours');
  when 'acesso' then select to_jsonb(a) into r from loja.acessos a where token = d->>'token' and expira > now();
  when 'sair' then delete from loja.acessos where token = d->>'token';
  when 'sair_todos' then delete from loja.acessos where usuario_id = d->>'u'; delete from loja.confiaveis where usuario_id = d->>'u';
  when 'acessos' then select jsonb_agg(jsonb_build_object('u', usuario_id, 'n', c)) into r from (select usuario_id, count(*) c from loja.acessos where expira > now() group by 1) x;
  when 'mfa' then select to_jsonb(m) into r from loja.mfa m where usuario_id = d->>'u';
  when 'mfa_nova' then insert into loja.mfa (usuario_id, chave) values (d->>'u', d->>'chave') on conflict (usuario_id) do update set chave = excluded.chave, ultimo = 0 where not loja.mfa.ativo;
  when 'mfa_usa' then -- o mesmo código não serve duas vezes
    update loja.mfa set ativo = true, ultimo = (d->>'passo')::bigint, reservas = d->'reservas' where usuario_id = d->>'u' and ((d->>'passo')::bigint > ultimo or ((d->>'reserva')::boolean and reservas <> d->'reservas')); get diagnostics n = row_count; r := to_jsonb(n > 0);
  when 'mfa_tira' then delete from loja.mfa where usuario_id = d->>'u';
  when 'desafio' then insert into loja.desafios values (d->>'id', d->>'u', now() + interval '5 minutes', 0);
  when 'desafio_usa' then update loja.desafios set tentativas = tentativas + 1 where id = d->>'id' and ate > now() and tentativas < 5 returning to_jsonb(usuario_id) into r;
  when 'desafio_fim' then delete from loja.desafios where id = d->>'id';
  when 'confiar' then insert into loja.confiaveis values (d->>'aparelho', d->>'u', now() + interval '30 days') on conflict (aparelho, usuario_id) do update set ate = excluded.ate;
  when 'confiavel' then select to_jsonb(true) into r from loja.confiaveis where aparelho = d->>'aparelho' and usuario_id = d->>'u' and ate > now();
  when 'ap' then update loja.aparelhos set visto = now() where id = d->>'id' returning to_jsonb(aparelhos.*) into r;
  when 'ap_novo' then
    if exists (select 1 from loja.aparelhos where nome = d->>'nome' and situacao = 'autorizado' and id <> d->>'id') then r := 'false'::jsonb;
    else insert into loja.aparelhos (id, nome, situacao, por) values (d->>'id', d->>'nome', 'autorizado', d->>'por') on conflict (id) do update set nome = excluded.nome, situacao = 'autorizado', em = now(), por = excluded.por; r := 'true'::jsonb; end if;
  when 'ap_bloqueia' then update loja.aparelhos set situacao = 'bloqueado' where id = d->>'id' returning to_jsonb(nome) into r; delete from loja.confiaveis where aparelho = d->>'id';
  when 'aps' then select jsonb_agg(to_jsonb(a) order by em) into r from loja.aparelhos a;
  when 'aut' then select to_jsonb(a) into r from loja.autorizacoes a where id = d->>'id';
  when 'aut_nova' then insert into loja.autorizacoes (id, usuario_id, acao) values (d->>'id', d->>'u', d->>'acao'); delete from loja.autorizacoes where em < now() - interval '2 days';
  when 'anotar' then insert into loja.trilha (tipo, usuario, aparelho, ip, detalhe) values (d->>'tipo', d->>'u', d->>'aparelho', d->>'ip', left(coalesce(d->>'detalhe', ''), 300));
  when 'trilha' then select jsonb_agg(to_jsonb(t) order by id desc) into r from (select * from loja.trilha order by id desc limit 150) t;
  when 'img_nova' then insert into loja.imagens (id, jpeg, largura, altura, por) values (d->>'id', d->>'jpeg', (d->>'w')::int, (d->>'h')::int, d->>'u') on conflict (id) do nothing;
  when 'img' then select to_jsonb(jpeg) into r from loja.imagens where id = d->>'id';
  when 'codigo_novo' then insert into loja.codigos values (d->>'tipo', d->>'hash', now() + make_interval(mins => (d->>'minutos')::int), 0, d->>'por') on conflict (tipo) do update set hash = excluded.hash, ate = excluded.ate, tentativas = 0, por = excluded.por;
  when 'codigo_usa' then -- cada tentativa conta; acertou, some
    update loja.codigos set tentativas = tentativas + 1 where tipo = d->>'tipo' and ate > now() and tentativas < 6 returning tentativas into n;
    if n is not null then delete from loja.codigos where tipo = d->>'tipo' and hash = d->>'hash' returning to_jsonb(coalesce(por, 'ok')) into r; end if;
  when 'pc_novo' then insert into loja.computadores (id, nome, por) values (d->>'id', d->>'nome', d->>'por');
  when 'pc' then update loja.computadores set visto = now(), seq = greatest(seq, coalesce((d->>'seq')::bigint, 0)) where id = d->>'id' and ativo returning to_jsonb(computadores.*) into r;
  when 'pc_desliga' then update loja.computadores set ativo = false where id = d->>'id' returning to_jsonb(nome) into r;
  when 'pcs' then select jsonb_agg(to_jsonb(c) order by em) into r from loja.computadores c;
  when 'creds' then select jsonb_agg(jsonb_build_object('u', usuario_id, 'sal', sal, 'hash', hash)) into r from loja.credenciais;
  when 'recusados' then select jsonb_agg(jsonb_build_object('id', id, 'em', em, 'erro', erro, 'tipo', evento->>'tipo', 'dados', evento->'dados') order by em desc) into r from (select * from loja.recusados order by em desc limit 100) x;
  else raise exception 'operação desconhecida: %', op;
  end case;
  return r;
end $$;

revoke all on function public.bm_eventos(bigint, int), public.bm_gravar(jsonb), public.bm_acesso(text, jsonb) from public, anon, authenticated;
grant execute on function public.bm_eventos(bigint, int), public.bm_gravar(jsonb), public.bm_acesso(text, jsonb) to service_role;
