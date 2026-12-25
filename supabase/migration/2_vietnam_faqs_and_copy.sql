-- Run the first SELECT and keep a copy of the result as your backup.
select id, title, faqs from public.upcoming_trips where title ilike '%vietnam%';

begin;

update public.upcoming_trips t set faqs = (
  select jsonb_agg(
    case
      when f->>'question' ilike '%payment schedule%' then jsonb_set(f, '{answer}', to_jsonb(
        'Reserve your seat with ₹19,999. Christmas sale price: ₹51,999 (normally ₹56,999), until 1 January 2027, with a balance of ₹32,000. After the sale the early bird price is ₹53,999, then the normal price of ₹56,999. The balance is payable before the trip (due dates: 28 January and 27 February 2027). Flights are not included; the e-visa is. Your passport must be valid for at least 6 months.'::text))
      when f->>'question' ilike '%refund%' then jsonb_set(f, '{answer}', to_jsonb(replace(f->>'answer', '₹20,000', '₹19,999')))
      else f
    end order by n)
  from jsonb_array_elements(t.faqs) with ordinality x(f, n)
) where t.title ilike '%vietnam%' and jsonb_array_length(t.faqs) > 0;

update public.upcoming_trips t set faqs = coalesce(t.faqs, '[]'::jsonb) || (
  select coalesce(jsonb_agg(jsonb_build_object('question', q, 'answer', a) order by n), '[]'::jsonb)
  from (values
    (1, 'How much should I budget for flights, and which flights should I book?',
        'Flights are not included, and fares change daily, so check current prices early. Please do not book until we confirm the arrival and departure airports and timings, so your flights match the group.'),
    (2, 'I am travelling solo. Who will I share a room with? Can I get a single room?',
        'Solo travellers are paired with another woman from the group. If you would like a room to yourself, ask us about the single occupancy option and its extra cost.'),
    (3, 'Can I bring my child under 2?',
        'Yes. The package is free for a child under 2 sharing your room, with no extra bed. The infant flight fare and your baby''s passport and e-visa are extra.'),
    (4, 'I don''t have a passport yet. Can I still join?',
        'Yes, if you apply right away. A normal Indian passport can take 30 to 45 days, so apply by early January 2027. Tatkaal is faster if you qualify. Your passport must be valid for at least 6 months, and we need it before your e-visa can be applied for.')
  ) v(n, q, a)
  where not exists (select 1 from jsonb_array_elements(coalesce(t.faqs, '[]'::jsonb)) e where e->>'question' = v.q)
) where t.title ilike '%vietnam%';

-- Homepage wording and grammar saved from the admin panel
update public.site_content set content = regexp_replace(regexp_replace(content::text,
    'Many of women have discovered themselves( through ULAA)?', 'Many women have discovered themselves through ULAA', 'gi'),
    'India''s (most (stunning|beautiful) )?hidden destinations', 'destinations in India and beyond', 'gi')::jsonb
where content::text ~* 'Many of women|India''s (most (stunning|beautiful) )?hidden destinations';

select id, title, faqs from public.upcoming_trips where title ilike '%vietnam%';
commit;
