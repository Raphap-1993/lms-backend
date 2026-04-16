# Critical Flows

## 1. Login y sesion web

```mermaid
sequenceDiagram
    participant U as Usuario
    participant FE as Frontend page
    participant BFF as Next API /api/auth
    participant API as FastAPI /auth/login
    participant DB as PostgreSQL

    U->>FE: envia email + password
    FE->>BFF: POST /api/auth
    BFF->>API: POST /auth/login
    API->>DB: valida user + password + refresh token
    DB-->>API: user + token state
    API-->>BFF: access_token + refresh_token
    BFF-->>U: set cookies httpOnly + redirect por rol
```

Puntos importantes:

- El frontend no guarda tokens en `localStorage`.
- El rol determina la redireccion inicial:
  - `student -> /dashboard`
  - `instructor -> /instructor/dashboard`
  - `admin -> /admin/dashboard`

## 2. Authoring administrativo y publish guardrail

```mermaid
sequenceDiagram
    participant A as Admin
    participant FE as Admin Builder
    participant BFF as Next API admin bridge
    participant API as FastAPI internal admin
    participant DB as PostgreSQL

    A->>FE: crea curso, secciones, lessons y quizzes
    FE->>BFF: GET/POST/PATCH /api/admin/*
    BFF->>API: /internal/admin/*
    API->>DB: persiste estructura academica
    DB-->>API: estado actual del curso
    API-->>BFF: counters + readiness
    BFF-->>FE: sections_count, lessons_count, quizzes_count, is_publishable
    A->>FE: intenta publicar curso
    FE->>BFF: PATCH /api/admin/courses/{courseId}
    BFF->>API: PATCH /internal/admin/courses/{course_id}
    API->>DB: valida readiness del curso
    DB-->>API: conteos reales
    API-->>FE: publica o rechaza
```

Regla actual:

- un curso solo puede pasar a `is_published=true` si tiene al menos:
  - una seccion,
  - una lesson no quiz,
  - un quiz.

## 3. Matricula y notificaciones transaccionales

```mermaid
sequenceDiagram
    participant A as Admin
    participant FE as Admin UI
    participant API as FastAPI internal admin
    participant DB as PostgreSQL
    participant BG as BackgroundTasks
    participant SMTP as SMTP

    A->>FE: crea enrollment
    FE->>API: POST /internal/admin/enrollments
    API->>DB: valida user + course y crea enrollment
    DB-->>API: enrollment creado
    API->>BG: enqueue email transaccional
    BG->>SMTP: send_email_safe(...)
    API-->>FE: enrollment read model
```

Observacion arquitectonica:

- el envio actual es `best effort`;
- si el proceso cae despues del commit y antes del envio, no hay reintento durable.

## 4. Entrada del estudiante y navegacion academica

```mermaid
sequenceDiagram
    participant S as Student
    participant FE as Frontend student
    participant API as FastAPI
    participant NAV as navigation_read
    participant CUR as course_curriculum
    participant DB as PostgreSQL

    S->>FE: abre curso
    FE->>API: GET /student/entry?course_id=...
    API->>NAV: decide_navigation(course_opened)
    NAV->>DB: lee enrollment activo + progreso + gating
    NAV-->>API: destino recomendado
    API->>CUR: get_course_curriculum(...)
    CUR->>DB: carga secciones, lessons y estado
    CUR-->>API: curriculum
    API-->>FE: destino, razon, progreso y lesson sugerida
```

Resultado:

- el frontend recibe no solo datos del curso;
- recibe una decision de journey.

## 5. Lesson player y completion

```mermaid
sequenceDiagram
    participant S as Student
    participant FE as Lesson page
    participant API as FastAPI
    participant LP as lesson_player
    participant PR as progress
    participant EV as learning_events
    participant DB as PostgreSQL

    S->>FE: abre lesson
    FE->>API: GET /lessons/{lesson_id}/player?enrollment_id=...
    API->>LP: build player payload
    LP->>DB: carga lessons del curso + progreso
    DB-->>LP: gating + content
    LP-->>FE: player_state + allowed_actions + next_hint

    S->>FE: completa lesson o envia quiz
    FE->>API: POST /progress/complete
    API->>PR: valida score, quiz answers y curso
    PR->>DB: persiste progreso
    DB-->>PR: progreso actualizado
    PR-->>FE: completion payload

    FE->>API: POST /learning-events
    API->>EV: captura evento idempotente
    EV->>DB: persiste event_hash
```

## 6. Video upload con Cloudflare

```mermaid
sequenceDiagram
    participant I as Instructor o Admin
    participant FE as Builder / UI
    participant BFF as Next API videos bridge
    participant API as FastAPI instructor_videos
    participant CFG as integration_settings
    participant CF as Cloudflare Stream

    I->>FE: solicita upload URL
    FE->>BFF: POST /api/videos/upload-url
    BFF->>API: POST /instructor/videos/upload-url
    API->>CFG: resuelve credenciales runtime
    CFG-->>API: account_id + token + limits
    API->>CF: direct_upload
    CF-->>API: upload_url + stream_id
    API-->>FE: upload URL temporal

    I->>CF: sube video directo
    I->>FE: consulta estado
    FE->>BFF: GET /api/videos/{streamId}/status
    BFF->>API: GET /instructor/videos/{stream_id}/status
    API->>CF: consulta status
    CF-->>API: ready_to_stream + state
    API-->>FE: status
```

## 7. Release y evidencia

```mermaid
flowchart LR
    Dev["Cambio en repo"] --> CI["GitHub Actions"]
    CI --> FEU["Frontend unit tests"]
    CI --> FEB["Frontend build"]
    CI --> PY["pytest"]
    Dev --> Runner["python -m app.scripts.p8_p10_automation"]
    Runner --> Smoke["role smoke checks"]
    Runner --> Gates["quality gates"]
    Runner --> Report["Markdown evidence report"]
```

## Resumen arquitectonico de flujos

- Login y sesion ya estan bien encapsulados.
- Authoring admin ya opera como un subdominio real.
- Aprendizaje del estudiante ya combina `read model + decision engine`.
- Video y notificaciones son las dos areas donde conviene movernos hacia procesos mas durables.
