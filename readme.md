```markdown
# TopTest — лента размещения постов

Учебный проект: сервис, где пользователь регистрируется, входит в аккаунт и публикует посты с фото, названием и описанием. Посты отображаются в ленте карточками.

## Стек

- Backend: Python, FastAPI
- БД: PostgreSQL
- API: OpenAPI 3.0 (Swagger)
- Frontend: HTML, CSS, JS (адаптивные страницы)
- Тесты: unittest / pytest, Playwright

## Структура

```
TopTest/
├── docs/          # OpenAPI, ER-схема, DDL, диаграммы
├── backend/       # FastAPI-приложение
├── frontend/      # HTML/CSS/JS-прототипы
├── db/            # SQL-скрипты
└── tests/         # тесты
```

## Запуск локально

### PostgreSQL

```bash
psql -U postgres -c "CREATE DATABASE toptest;"
psql -U postgres -d toptest -f docs/schema.sql
```

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

Swagger UI: http://localhost:8000/docs

### Frontend

Открыть файлы из `frontend/` в браузере или раздать через статический сервер.

## API

| Метод | Путь | Описание |
|-------|------|----------|
| POST | /registration | Регистрация |
| POST | /login | Авторизация |
| POST | /createPost | Создание поста |
| GET | /posts | Лента постов |
| GET | /posts/{post_id} | Пост по id |

Защищённые ручки требуют заголовок `X-Auth-Token`.
```