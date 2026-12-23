-- DEV ONLY: fake students for trying the admin CRM on dev.ielts.camp.
-- Never run against the live database. Every fake student has an email
-- crm-demo+N@example.com and no password, so nobody can sign in as them.
-- Remove them all (everything else cascades):
--   delete from auth.users where email like 'crm-demo+%@example.com';

do $$
declare
  firsts text[] := array['Aruzhan','Dias','Madina','Timur','Aigerim','Nurlan','Dana','Alikhan','Zarina','Ruslan',
                         'Kamila','Yerlan','Sabina','Azamat','Malika','Bekzat','Asel','Sanzhar','Diana','Islam',
                         'Aliya','Arman','Leila','Daniyar','Amina','Bauyrzhan','Saule','Rustam','Nargiza','Erzhan',
                         'Gulnara','Askar','Elvira','Marat','Aisha','Temirlan','Zhanna','Olzhas','Karina','Sultan',
                         'Ainur','Miras','Farida','Adil','Laura','Nursultan','Indira','Azat'];
  lasts  text[] := array['Nurlanova','Seitkali','Abdullaeva','Ermekov','Saparova','Tokayev','Ibraimova','Akhmetov',
                         'Karimova','Bekov','Yusupova','Zhunusov'];
  -- how many fake students get each status, in order
  plan   text[] := array['unconfirmed','unconfirmed','unconfirmed','unconfirmed','unconfirmed','unconfirmed','unconfirmed','unconfirmed',
                         'idle','idle','idle','idle','idle','idle','idle','idle','idle','idle',
                         'active','active','active','active','active','active','active','active',
                         'cooling','cooling','cooling','cooling','cooling','cooling',
                         'lost','lost','lost','lost','lost','lost','lost',
                         'paying','paying','paying','paying','paying',
                         'churned','churned','gifted','gifted'];
  countries text[] := array['Kazakhstan','Kazakhstan','Kazakhstan','Uzbekistan','Kyrgyzstan','Russia'];
  langs  text[] := array['ru','ru','kz','uz','kg','en'];
  topics text[] := array['Your hometown','A book you enjoyed','Technology in education','A memorable trip','Working from home'];
  rtests uuid[];
  i int; n int; uid uuid; st text; joined timestamptz; last_act timestamptz; band numeric; k int;
begin
  if exists (select 1 from auth.users where email like 'crm-demo+%@example.com') then
    raise notice 'crm demo students already exist, skipping';
    return;
  end if;
  select array_agg(id) into rtests from tests where type in ('reading','listening');

  for i in 1 .. array_length(plan, 1) loop
    st := plan[i];
    uid := gen_random_uuid();
    joined := case st
      when 'unconfirmed' then now() - (random() * 10 + 1) * interval '1 day'
      when 'idle'        then now() - (random() * 40 + 2) * interval '1 day'
      when 'lost'        then now() - (random() * 60 + 50) * interval '1 day'
      else now() - (random() * 60 + 25) * interval '1 day' end;
    last_act := case st
      when 'active'  then now() - random() * interval '6 days'
      when 'cooling' then now() - (random() * 12 + 8) * interval '1 day'
      when 'lost'    then now() - (random() * 25 + 24) * interval '1 day'
      when 'churned' then now() - (random() * 20 + 22) * interval '1 day'
      else now() - random() * interval '5 days' end;

    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            last_sign_in_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
            'crm-demo+' || i || '@example.com', '',
            case when st = 'unconfirmed' then null else joined + interval '5 minutes' end,
            case when st in ('unconfirmed') then null when st = 'idle' then joined + interval '10 minutes' else last_act end,
            '{"provider":"email","providers":["email"]}',
            jsonb_build_object('full_name', firsts[i] || ' ' || lasts[1 + (i % array_length(lasts, 1))]),
            joined, joined);

    -- the on_auth_user_created trigger made the profile; fill it in
    update profiles set
      full_name = firsts[i] || ' ' || lasts[1 + (i % array_length(lasts, 1))],
      country = countries[1 + (i % array_length(countries, 1))],
      preferred_language = langs[1 + (i % array_length(langs, 1))],
      target_band_score = (array[6.0, 6.5, 7.0, 7.5])[1 + (i % 4)],
      onboarding_completed = st not in ('unconfirmed'),
      created_at = joined,
      has_paid = st in ('paying','churned'),
      subscription_status = (case when st in ('paying','gifted') then 'pro' when st = 'churned' then 'cancelled' else 'free' end)::subscription_status,
      subscription_plan = case when st = 'paying' then (array['1mo','3mo','12mo'])[1 + (i % 3)] when st = 'gifted' then 'admin' when st = 'churned' then '1mo' end,
      subscription_source = case when st in ('paying','churned') then 'paddle' when st = 'gifted' then 'admin' end,
      subscription_expires_at = case when st = 'paying' then now() + (random() * 60 + 5) * interval '1 day'
                                     when st = 'gifted' then now() + interval '30 days'
                                     when st = 'churned' then now() - (random() * 15 + 3) * interval '1 day' end
    where id = uid;

    if st in ('active','cooling','lost','paying','churned','gifted') then
      n := case st when 'active' then 4 + (i % 6) when 'paying' then 8 + (i % 7) when 'lost' then 1 + (i % 2) else 2 + (i % 4) end;
      band := 5.0 + (i % 5) * 0.5;
      for k in 1 .. n loop
        insert into user_attempts (user_id, test_id, started_at, completed_at, total_score, band_score)
        values (uid, rtests[1 + ((i * 7 + k) % array_length(rtests, 1))],
                last_act - (n - k) * interval '2 days' - interval '40 minutes',
                last_act - (n - k) * interval '2 days',
                20 + (i + k) % 18, least(9, band + (k / 3) * 0.5));
      end loop;
      if i % 2 = 0 then
        insert into writing_submissions (user_id, task_type, prompt, content, word_count, band_score, created_at)
        values (uid, '2', 'Some people think universities should focus on practical skills. Discuss both views.',
                'Demo essay text for the CRM preview.', 265, band, last_act - interval '1 day');
      end if;
      if i % 3 = 0 then
        insert into speaking_submissions (user_id, mode, part, topic, band_score, created_at)
        values (uid, 'part_practice', 2, topics[1 + (i % array_length(topics, 1))], band + 0.5, last_act - interval '3 hours');
      end if;
      insert into agent_messages (user_id, sent_at, signal_type, channel, content)
      values (uid, last_act + interval '1 day',
              case when st in ('lost','cooling','churned') then 'inactivity' else 'positive' end,
              case when i % 4 = 0 then 'telegram' else 'in-app' end,
              case when st in ('lost','cooling','churned') then 'Давно не виделись! 15 минут Reading сегодня вернут тебя в ритм.'
                   else 'Отлично: Reading растёт уже третий тест подряд.' end);
    end if;

    if i % 4 = 0 and st not in ('unconfirmed','idle') then
      insert into telegram_links (user_id, telegram_chat_id, linked_at) values (uid, 900000000 + i, joined + interval '1 hour');
    end if;

    if st in ('paying','churned') then
      insert into funnel_events (event, user_id, metadata, created_at)
      values ('purchase_completed', uid, jsonb_build_object('plan', '1mo', 'demo', true), joined + interval '3 days');
    end if;
    if st = 'churned' then
      insert into crm_notes (user_id, body, created_at)
      values (uid, 'Отменил подписку после первого месяца. Спросить, чего не хватило.', now() - interval '2 days');
    end if;
  end loop;
end $$;
