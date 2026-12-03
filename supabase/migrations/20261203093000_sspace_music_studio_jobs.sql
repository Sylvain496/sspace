-- SSPACE Music Studio: durable generation request queue.
-- The worker/provider must update job progress and upload the finished audio using service_role.
create table if not exists public.sspace_music_generation_jobs (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 1 and 100),
 prompt text not null check (char_length(prompt) between 1 and 2000),
 lyrics text not null default '' check (char_length(lyrics)<=8000),
 generated_lyrics text not null default '',
 style text not null default 'Rap / Hip-hop' check (char_length(style)<=60),
 voice text not null default 'male' check (voice in ('male','female','duet','instrumental')),
 duration_seconds integer not null default 90 check (duration_seconds between 30 and 240),
 instrumental boolean not null default false,
 status text not null default 'queued' check (status in ('queued','melody','vocals','mastering','completed','failed')),
 progress integer not null default 0 check (progress between 0 and 100),
 current_step text not null default 'Demande enregistrée',
 melody_status text not null default 'pending' check (melody_status in ('pending','active','completed','failed','skipped')),
 vocals_status text not null default 'pending' check (vocals_status in ('pending','active','completed','failed','skipped')),
 mastering_status text not null default 'pending' check (mastering_status in ('pending','active','completed','failed','skipped')),
 provider_job_id text,
 audio_storage_path text,
 error_message text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 completed_at timestamptz
);
create index if not exists sspace_music_generation_jobs_user_created_idx
 on public.sspace_music_generation_jobs(user_id,created_at desc);
create index if not exists sspace_music_generation_jobs_queue_idx
 on public.sspace_music_generation_jobs(status,created_at)
 where status in ('queued','melody','vocals','mastering');
alter table public.sspace_music_generation_jobs enable row level security;
drop policy if exists sspace_music_generation_jobs_read_own on public.sspace_music_generation_jobs;
create policy sspace_music_generation_jobs_read_own
 on public.sspace_music_generation_jobs for select to authenticated
 using(user_id=(select auth.uid()));
drop policy if exists sspace_music_generation_jobs_insert_own on public.sspace_music_generation_jobs;
create policy sspace_music_generation_jobs_insert_own
 on public.sspace_music_generation_jobs for insert to authenticated
 with check(user_id=(select auth.uid()));
revoke all on table public.sspace_music_generation_jobs from anon,authenticated;
grant select,insert on public.sspace_music_generation_jobs to authenticated;
create or replace function public.sspace_create_music_generation_job(
 p_title text,p_prompt text,p_lyrics text default '',p_style text default 'Rap / Hip-hop',
 p_voice text default 'male',p_duration_seconds integer default 90,p_instrumental boolean default false
) returns jsonb
language plpgsql security invoker set search_path=''
as $function$
declare me uuid := (select auth.uid()); new_job uuid;
begin
 if me is null then raise exception 'Connexion requise'; end if;
 if nullif(btrim(p_title),'') is null or char_length(p_title)>100 then raise exception 'Titre invalide'; end if;
 if nullif(btrim(p_prompt),'') is null or char_length(p_prompt)>2000 then raise exception 'Description musicale invalide'; end if;
 if char_length(coalesce(p_lyrics,''))>8000 then raise exception 'Paroles trop longues'; end if;
 if p_voice not in ('male','female','duet','instrumental') then raise exception 'Type de voix invalide'; end if;
 if p_duration_seconds not between 30 and 240 then raise exception 'Durée invalide'; end if;
 if (select count(*) from public.sspace_music_generation_jobs j where j.user_id=me and j.status in ('queued','melody','vocals','mastering'))>=3 then
   raise exception 'Tu as déjà trois créations en attente.';
 end if;
 insert into public.sspace_music_generation_jobs(user_id,title,prompt,lyrics,style,voice,duration_seconds,instrumental)
 values(me,btrim(p_title),btrim(p_prompt),coalesce(p_lyrics,''),coalesce(p_style,'Rap / Hip-hop'),
 coalesce(p_voice,'male'),p_duration_seconds,coalesce(p_instrumental,false))
 returning id into new_job;
 return jsonb_build_object('job_id',new_job,'status','queued','progress',0,
 'message','Demande enregistrée. En attente du moteur de génération côté serveur.');
end;$function$;
revoke all on function public.sspace_create_music_generation_job(text,text,text,text,text,integer,boolean) from public,anon;
grant execute on function public.sspace_create_music_generation_job(text,text,text,text,text,integer,boolean) to authenticated;
