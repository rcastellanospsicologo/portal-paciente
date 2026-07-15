# Migrar a tu propio proyecto de Supabase (solo esquema)

Esta guia crea un proyecto nuevo de Supabase bajo tu cuenta y recrea toda la
estructura actual (tablas, funciones, RLS, politicas, triggers, storage y
contenido inicial). No se migran usuarios: se registraran de nuevo cuando
publiques. La app queda apuntando a tu proyecto via variables de entorno, sin
cambiar su funcionalidad ni estructura.

## 1. Crear el proyecto de Supabase

1. Entra a https://supabase.com/dashboard e inicia sesion con tu cuenta.
2. New project -> nombre (ej. ruben-agenda), contrasena de DB (guardala),
   region cercana (ej. South America - Sao Paulo), plan Free.
3. Espera a que termine el aprovisionamiento (~2 min).

## 2. Recrear el esquema

1. En el proyecto: SQL Editor -> New query.
2. Abre supabase/manual/schema-bootstrap.sql de este repo, copia todo el
   contenido y pegalo en el editor.
3. Run. Debe terminar sin errores (el script es idempotente).
4. Verifica en Table Editor que aparecen las 11 tablas y en Storage el bucket
   avatars.

## 3. Obtener las credenciales del nuevo proyecto

En Project Settings -> API:

- Project URL  -> SUPABASE_URL / VITE_SUPABASE_URL
- anon / publishable key -> SUPABASE_PUBLISHABLE_KEY / VITE_SUPABASE_PUBLISHABLE_KEY
- service_role key (secreto) -> SUPABASE_SERVICE_ROLE_KEY
- Reference ID -> VITE_SUPABASE_PROJECT_ID

El service_role es secreto: solo va en variables de servidor, nunca en el
cliente ni en el repositorio.

## 4. Apuntar la app a tu proyecto (Vercel + local)

No hace falta tocar codigo: la app ya lee estas variables. Configuralas en
Vercel -> Project -> Settings -> Environment Variables (y en un .env local si
desarrollas fuera de Lovable):

    VITE_SUPABASE_URL=https://TU-REF.supabase.co
    VITE_SUPABASE_PUBLISHABLE_KEY=TU_ANON_KEY
    VITE_SUPABASE_PROJECT_ID=TU-REF
    SUPABASE_URL=https://TU-REF.supabase.co
    SUPABASE_PUBLISHABLE_KEY=TU_ANON_KEY
    SUPABASE_SERVICE_ROLE_KEY=TU_SERVICE_ROLE_KEY

Vuelve a desplegar en Vercel para que tomen efecto.

## 5. Configurar Google OAuth en TU Supabase

El login de Google ya usa supabase.auth.signInWithOAuth, asi que se controla
desde tu panel.

Google Cloud Console (https://console.cloud.google.com):
1. APIs & Services -> Credentials -> Create credentials -> OAuth client ID -> Web application.
2. Authorized JavaScript origins:
   - https://agenda.rubencastellanos.co
   - https://TU-REF.supabase.co
   - http://localhost:8080
3. Authorized redirect URIs:
   - https://TU-REF.supabase.co/auth/v1/callback
4. OAuth consent screen -> Authorized domains: rubencastellanos.co, supabase.co
5. Copia Client ID y Client Secret.

Supabase (tu proyecto):
1. Authentication -> Providers -> Google: activalo y pega Client ID y Secret.
2. Authentication -> URL Configuration:
   - Site URL: https://agenda.rubencastellanos.co
   - Redirect URLs: https://agenda.rubencastellanos.co/** y http://localhost:8080/**

## 6. Crear el primer administrador (Ruben)

El registro asigna siempre el rol patient. Para dejar a Ruben como admin:

1. Que Ruben se registre en la app (email o Google).
2. En SQL Editor de tu proyecto:

    update public.user_roles
    set role = 'admin'
    where user_id = (select id from auth.users where email = 'CORREO_DE_RUBEN');

3. Cierra sesion y vuelve a entrar para que la app cargue el rol admin.

## 7. Notas

- Email/Password: funciona sin configuracion extra. En Authentication ->
  Providers -> Email puedes activar "Confirm email".
- Apple: el boton de Apple usa el broker de Lovable y no funcionara fuera de
  Lovable. Si lo necesitas, hay que migrarlo tambien a
  supabase.auth.signInWithOAuth con credenciales de Apple.
- Correos (Resend): el envio usa RESEND_API_KEY + el gateway de Lovable. Fuera
  de Lovable define RESEND_API_KEY en variables de servidor de Vercel; si el
  gateway deja de estar disponible, hay que apuntar el envio directamente a la
  API de Resend.
- Recordatorios automaticos: el endpoint /api/public/hooks/send-reminders
  necesita un cron externo (o pg_cron) que lo invoque; configuralo en tu nuevo
  proyecto/despliegue.
