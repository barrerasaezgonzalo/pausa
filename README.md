# Pausa

Aplicación personal para registrar cómo te sientes, recibir ideas generales de
autocuidado y hacer seguimiento de pequeños pasos.

> Pausa no ofrece diagnósticos ni sustituye la atención de profesionales de salud.

## Funcionalidades

- Inicio de sesión obligatorio con Google mediante Supabase Auth.
- Registro de síntomas, nivel de malestar y una nota opcional.
- Generación de 3 o 4 consejos de autocuidado con Groq.
- Seguimiento de consejos como realizados o «no pude hacerlo».
- Historial por cuenta con opciones para reintentar o eliminar registros.

## Tecnologías

- Next.js App Router, React y TypeScript.
- Tailwind CSS.
- Supabase Auth y PostgreSQL con políticas RLS.
- Groq para generar consejos.

## Requisitos

- Node.js 20.9.0 o superior y npm.
- Un proyecto Supabase y un cliente OAuth de Google.
- Una clave de API de Groq.

## Configuración

### 1. Instalar dependencias

```bash
npm install
```

### 2. Variables de entorno

Crea `.env.local` en la raíz:

```env
GROQ_API_KEY=tu_clave_de_groq
NEXT_PUBLIC_SUPABASE_URL=la_url_de_tu_proyecto
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_clave_publica
```

La clave de Groq se usa únicamente en el servidor: no le añadas el prefijo
`NEXT_PUBLIC_`. La URL y la clave pública de Supabase sí se utilizan en el
navegador; la protección de los datos depende de las políticas RLS. No incluyas
una clave `service_role` ni el secreto de Google en el código o en variables
públicas. Reinicia el servidor si cambias las variables.

### 3. Autenticación con Google

1. En Google Cloud, configura un cliente OAuth y añade como URI de redirección
   autorizado el callback de Supabase indicado en la configuración del proveedor.
2. En Supabase Auth, activa Google e introduce el ID y el secreto de ese
   cliente OAuth.
3. En las URL de redirección permitidas de Supabase, añade
   `http://localhost:3000/auth/callback`. Para producción, añade también la
   URL HTTPS de la aplicación terminada en `/auth/callback`.

Si utilizas otro puerto o dominio, configura la URL correspondiente a ese
origen. La configuración de Google y Supabase debe existir antes de probar el
inicio de sesión.

### 4. Tabla y políticas de Supabase

La aplicación utiliza una única tabla, `public.health_logs`, con estas columnas:

| Columna         | Tipo                 | Uso                                                     |
| --------------- | -------------------- | ------------------------------------------------------- |
| `id`            | `uuid`               | Identificador único del registro.                       |
| `user_id`       | `uuid`               | Cuenta propietaria, relacionada con `auth.users`.       |
| `symptoms`      | `text`               | Descripción de los síntomas.                            |
| `discomfort`    | `smallint`, nullable | Nivel del 1 al 5; puede ser nulo en registros antiguos. |
| `note`          | `text`, nullable     | Nota opcional.                                          |
| `advice`        | `jsonb`              | Arreglo de consejos; inicialmente `[]`.                 |
| `advice_status` | `text`               | `pending`, `ready` o `failed`.                          |
| `created_at`    | `timestamptz`        | Fecha de creación.                                      |

Si la tabla todavía no existe, puedes crearla desde el editor SQL de Supabase:

```sql
create table public.health_logs (
  id uuid primary key,
  user_id uuid references auth.users (id),
  symptoms text not null,
  discomfort smallint check (discomfort between 1 and 5),
  note text,
  advice jsonb not null default '[]'::jsonb,
  advice_status text not null default 'pending'
    check (advice_status in ('pending', 'ready', 'failed')),
  created_at timestamptz not null default now()
);
```

Para una tabla existente con `discomfort NOT NULL`, ejecuta la
[migración SQL](./supabase/migrations/20261205000000_allow_missing_discomfort.sql).
Esto permite migrar registros antiguos sin inventar un nivel. El formulario
sigue exigiendo un valor del 1 al 5 para registros nuevos.

Activa RLS y configura políticas para que cada usuario autenticado solo pueda
leer, insertar, actualizar y eliminar sus propias filas. Si estas políticas aún
no existen, puedes crearlas con:

```sql
alter table public.health_logs enable row level security;

create policy "Users can read their own logs"
on public.health_logs for select to authenticated
using (auth.uid() = user_id);

create policy "Users can insert their own logs"
on public.health_logs for insert to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their own logs"
on public.health_logs for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own logs"
on public.health_logs for delete to authenticated
using (auth.uid() = user_id);
```

Antes de ejecutar estos comandos en una tabla existente, revisa sus políticas
actuales. Comprueba también que el rol `authenticated` tenga los permisos de
tabla necesarios. No desactives RLS.

## Ejecutar la aplicación

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) e inicia sesión con Google.
Para una compilación de producción:

```bash
npm run build
npm run start
```

## Comprobaciones

```bash
npm run lint
npm run build
node --test tests/healthLogs.test.mjs
```

Las pruebas usan respuestas y datos simulados; no verifican la configuración ni
las políticas RLS de un proyecto Supabase real.

## Persistencia y consejos

El historial se carga desde Supabase al iniciar sesión y se actualiza al volver
a enfocar la ventana. Cada nuevo registro se inserta como una fila independiente
con `advice: []` y `advice_status: "pending"`. Después:

- Si Groq responde correctamente, se guarda el arreglo de consejos en esa fila
  y su estado pasa a `ready`.
- Si falla la solicitud a Groq, el registro se conserva con estado `failed` y
  puede volver a intentarse. Si falla la actualización en Supabase, se muestra
  un error y el registro puede seguir en `pending`.
- Marcar un consejo actualiza el arreglo de la fila correspondiente.

Cada consejo tiene esta forma:

```json
{
  "id": "identificador",
  "text": "Texto del consejo",
  "completed": false,
  "unable": false
}
```

## Migración desde localStorage

Al abrir la aplicación, se intenta migrar una vez el historial local asociado
a la cuenta actual. Se conservan los identificadores y no se sobrescriben
filas existentes. Los datos originales permanecen en el navegador; el historial
antiguo sin cuenta no se asigna ni se migra automáticamente. Si la migración
falla o los datos locales no son válidos, se muestra un error y no se modifica
el original.

La copia local conservada no está cifrada. La marca de migración se guarda en
cada navegador: si se elimina esa marca o se migra otro navegador con una copia
antigua, podrían volver a insertarse registros eliminados de Supabase.

## Privacidad

Los registros se almacenan en Supabase asociados a la cuenta autenticada. Al
solicitar consejos, los síntomas, el nivel de malestar y la nota opcional se
envían a Groq. Evita incluir información personal o identificable.

## Estructura

```text
src/
├── app/           Páginas, autenticación y API de consejos
├── components/    Componentes visuales
├── hooks/         Estado y operaciones del historial
├── lib/           Validación, consejos, almacenamiento local y Supabase
└── types/         Tipos compartidos
supabase/          Migración SQL de la tabla existente
tests/             Pruebas con servicios simulados
```
<img width="850" height="1444" alt="screencapture" src="https://github.com/user-attachments/assets/35ad8ffe-53da-4745-b9df-447a40167c3b" />


