-- Legacy canvas shares remain stored but are no longer published.
create policy ns_social_days_only on public.social_posts as restrictive
for all to authenticated,anon using (type='myday') with check (type='myday');

create table public.ns_games(
 id uuid primary key default gen_random_uuid(),
 host uuid not null references public.ns_handles on delete cascade,
 guest uuid not null references public.ns_handles on delete cascade,
 kind text not null check(kind in ('Chess','Tic-tac-toe','Ludo','Marriage')),
 status text not null default 'pending',
 turn int not null default 0,
 rev int not null default 0,
 board jsonb not null default '{}',
 deck int[], hands jsonb, touched timestamptz default now(),
 check(host<>guest)
);
alter table public.ns_games enable row level security;
revoke all on public.ns_games from public,anon,authenticated;
create index on public.ns_games(host,touched);
create index on public.ns_games(guest,touched);
create unique index ns_game_pair on public.ns_games(least(host,guest),greatest(host,guest),kind) where status in ('pending','playing');

create function public.ns_play(action text default 'list',room uuid default null,peer uuid default null,
 game text default null,version int default null,arg text default '') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); g public.ns_games; seat int; b jsonb; hand jsonb; cards int[];
 n int; i int; j int; p int; q int; die int; pieces int[]; wild int; faces int[]; pure boolean; melds int; r int;
begin
 if u is null then raise exception 'Sign in first';end if;
 if action='count' then
 return (select to_jsonb(count(*)) from public.ns_games a
 join public.ns_friends f on f.accepted and ((f.sender=u and f.recipient=a.host) or (f.recipient=u and f.sender=a.host))
 where a.guest=u and a.status='pending');
 end if;
 if action='list' then
 return coalesce((select jsonb_agg(x order by x.touched desc) from (
 select a.id,a.kind,a.turn,a.rev,a.status,a.board,a.touched,h.username,
 case when a.host=u then 0 else 1 end as seat,
 a.hands->(case when a.host=u then 0 else 1 end) as hand
 from public.ns_games a join public.ns_handles h on h.id=case when a.host=u then a.guest else a.host end
 join public.ns_friends f on f.accepted and ((f.sender=u and f.recipient=h.id) or (f.recipient=u and f.sender=h.id))
 where u in(a.host,a.guest) and a.status<>'closed' order by a.touched desc
 ) x),'[]'::jsonb);
 end if;
 if action='invite' then
 if not exists(select from public.ns_friends where accepted and ((sender=u and recipient=peer) or(sender=peer and recipient=u))) then raise exception 'Choose an accepted friend';end if;
 if (select count(*) from public.ns_games where host=u and touched>now()-interval '1 minute')>=12 then raise exception 'Please wait before inviting again';end if;
 insert into public.ns_games(host,guest,kind) values(u,peer,game) returning id into room;
 return to_jsonb(room);
 end if;
 select * into g from public.ns_games where id=room and u in(host,guest) for update;
 if not found or g.rev is distinct from version or g.status='closed' then raise exception 'Refresh your games';end if;
 seat:=case when g.host=u then 0 else 1 end;
 b:=g.board;
 if action='close' then
 update public.ns_games set status='closed',hands=null,deck=null,board='{}',rev=rev+1 where id=room;
 return to_jsonb(room);
 end if;
 if not exists(select from public.ns_friends where accepted and ((sender=g.host and recipient=g.guest) or(sender=g.guest and recipient=g.host))) then raise exception 'Friend unavailable';end if;
 if action='accept' and seat=1 and g.status='pending' then
 g.status:='playing';
 if g.kind='Marriage' then
 select array_agg(x order by random()) into cards from generate_series(0,155) x;
 g.hands:=jsonb_build_array(cards[1:21],cards[22:42]);g.deck:=cards[45:156];
 b:=jsonb_build_object('pile',jsonb_build_array(cards[43]),'joker',cards[44],'left',112,'groups','[[],[]]'::jsonb,'drawn',false);
 elsif g.kind='Ludo' then b:='{"pieces":[-1,-1,-1,-1,-1,-1,-1,-1]}';
 else b:='{"moves":[]}';end if;
 elsif g.status='playing' and seat=g.turn and action='move' and arg is not null and length(arg)<=32 then
 if g.kind='Ludo' then
 select array_agg(value::int order by ord) into pieces from jsonb_array_elements_text(b->'pieces') with ordinality t(value,ord);
 die:=(b->>'die')::int;
 if die is null and arg='roll' then
 die:=1+floor(random()*6)::int;
 b:=b||jsonb_build_object('last',die);
 if exists(select from unnest(pieces[seat*4+1:seat*4+4]) x where (x=-1 and die=6) or (x>=0 and x+die<=57)) then
 b:=b||jsonb_build_object('die',die);
 else g.turn:=1-seat;end if;
 elsif die is not null and arg~'^[0-3]$' then
 i:=seat*4+arg::int+1;p:=pieces[i];
 if (p=-1 and die<>6) or p+die>57 then raise exception 'Pick another token';end if;
 p:=case when p=-1 then 0 else p+die end;pieces[i]:=p;
 if p<52 and p%13 not in (0,8) then
 for j in (1-seat)*4+1..(1-seat)*4+4 loop
 q:=pieces[j];if q between 0 and 51 and (q+26)%52=p then pieces[j]:=-1;end if;
 end loop;end if;
 b:=(b-'die')||jsonb_build_object('pieces',pieces);
 if 57=all(pieces[seat*4+1:seat*4+4]) then g.status:='won';
 elsif die<>6 then g.turn:=1-seat;end if;
 else raise exception 'Roll or choose a token';end if;
 elsif g.kind='Marriage' then
 hand:=g.hands->seat;
 if not (b->>'drawn')::boolean then
 if arg='deck' and cardinality(g.deck)>0 then n:=g.deck[1];g.deck:=g.deck[2:];
 elsif arg='pile' and jsonb_array_length(b->'pile')>0 then n:=(b->'pile'->>-1)::int;b:=jsonb_set(b,'{pile}',(b->'pile')-(-1));
 else raise exception 'Draw first';end if;
 hand:=hand||to_jsonb(n);b:=b||jsonb_build_object('drawn',true,'left',cardinality(g.deck));
 elsif arg~'^[0-9]{1,3}$' and hand @> jsonb_build_array(arg::int) then
 n:=arg::int;hand:=hand-(select ord::int-1 from jsonb_array_elements_text(hand) with ordinality t(v,ord) where v::int=n);
 b:=b||jsonb_build_object('drawn',false,'pile',(b->'pile')||to_jsonb(n));
 if jsonb_array_length(hand)=0 then g.status:='won';
 elsif cardinality(g.deck)=0 then g.status:='draw';else g.turn:=1-seat;end if;
 elsif arg~'^[0-9]{1,3},[0-9]{1,3},[0-9]{1,3}$' then
 cards:=string_to_array(arg,',')::int[];
 foreach n in array cards loop
 select ord::int-1 into i from jsonb_array_elements_text(hand) with ordinality t(v,ord) where v::int=n;
 if i is null then raise exception 'Select three different cards';end if;
 hand:=hand-i;
 end loop;
 melds:=jsonb_array_length(b->'groups'->seat);
 select array_agg(x%52 order by x%52) into faces from unnest(cards) x;
 p:=faces[1];q:=faces[2];r:=faces[3];
 pure:=p=r or (p/13=r/13 and ((q=p+1 and r=p+2) or (p%13=0 and q=p+11 and r=p+12)));
 if not pure then
 if melds<3 then raise exception 'First lay three pure runs or identical triples';end if;
 wild:=(b->>'joker')::int%52;
 select array_agg(x%52 order by x%52) into faces from unnest(cards) x where x%13<>wild%13 and not(x%52/13=wild/13 and (x%13-wild%13+13)%13 in(1,12));
 if cardinality(faces)=3 and not(p%13=q%13 and q%13=r%13 and p<q and q<r) then raise exception 'Invalid set';end if;
 if cardinality(faces)=2 then
 p:=faces[1];q:=faces[2];
 if not ((p%13=q%13 and p<>q) or (p/13=q/13 and (q-p in(1,2) or (p%13=0 and q-p>=11)))) then raise exception 'Invalid run or set';end if;
 end if;
 end if;
 b:=jsonb_set(b,array['groups',seat::text],(b->'groups'->seat)||jsonb_build_array(cards));
 else raise exception 'Discard one card or lay three';end if;
 g.hands:=jsonb_set(g.hands,array[seat::text],hand);
 else
 n:=jsonb_array_length(b->'moves');
 if g.kind='Tic-tac-toe' then
 if arg!~'^[0-8]$' or (b->'moves') ? arg then raise exception 'Choose an empty square';end if;
 elsif arg!~'^[a-h][1-8][a-h][1-8][qrbn]?$' or n>=1000 then raise exception 'Invalid move';end if;
 b:=jsonb_set(b,'{moves}',(b->'moves')||to_jsonb(arg));
 g.turn:=1-seat;
 end if;
 else raise exception 'Wait for your turn';end if;
 update public.ns_games set board=b,hands=g.hands,deck=g.deck,turn=g.turn,status=g.status,touched=now(),rev=rev+1 where id=room;
 return to_jsonb(room);
end $$;
revoke all on function public.ns_play(text,uuid,uuid,text,int,text) from public,anon;
grant execute on function public.ns_play(text,uuid,uuid,text,int,text) to authenticated;
