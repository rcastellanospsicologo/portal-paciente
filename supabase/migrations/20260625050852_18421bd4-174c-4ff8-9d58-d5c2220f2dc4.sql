INSERT INTO public.content_posts (title, excerpt, body, media_url, category, tags, reading_time, published, published_at)
VALUES
(
  'Respiración 4-7-8 para calmar la ansiedad',
  'Una técnica breve para recuperar la calma en momentos de tensión.',
  E'La respiración 4-7-8 ayuda a activar el sistema nervioso parasimpático.\n\n1. Inhala por la nariz contando hasta 4.\n2. Mantén el aire contando hasta 7.\n3. Exhala lentamente por la boca contando hasta 8.\n\nRepite el ciclo 4 veces. Practícalo dos veces al día y cuando sientas que la ansiedad sube.',
  NULL,
  'Ansiedad',
  ARRAY['ansiedad','respiración','calma'],
  '4 min',
  true,
  now() - interval '1 day'
),
(
  'Cómo poner límites sanos sin sentir culpa',
  'Aprende a comunicar tus necesidades cuidando tus vínculos.',
  E'Poner límites no es rechazar a los demás, es cuidarte.\n\n- Identifica qué situaciones te agotan.\n- Usa frases en primera persona: "yo necesito...".\n- Permítete decir "no" sin justificarte en exceso.\n\nLa culpa inicial es normal y disminuye con la práctica.',
  NULL,
  'Relaciones',
  ARRAY['límites','autocuidado','relaciones'],
  '6 min',
  true,
  now() - interval '3 day'
),
(
  'Higiene del sueño: descansa de verdad',
  'Hábitos sencillos para dormir mejor y despertar con energía.',
  E'Mejorar el sueño empieza por la rutina:\n\n- Acuéstate y levántate a la misma hora.\n- Evita pantallas una hora antes de dormir.\n- Mantén el dormitorio fresco y oscuro.\n- Reduce la cafeína después del mediodía.',
  NULL,
  'Bienestar',
  ARRAY['sueño','hábitos','descanso'],
  '5 min',
  true,
  now() - interval '5 day'
),
(
  'Meditación guiada de 5 minutos',
  'Un espacio breve para reconectar con tu respiración y el presente.',
  E'Encuentra un lugar tranquilo, siéntate cómodo y acompaña esta meditación guiada. Ideal para empezar o cerrar el día.',
  'https://www.youtube.com/watch?v=inpok4MKVLM',
  'Mindfulness',
  ARRAY['meditación','mindfulness','video'],
  '5 min',
  true,
  now() - interval '2 day'
);