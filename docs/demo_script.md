# TopTest — сценарий локального демо

Короткий сценарий для записи видео: Jira, Git, Swagger, ручки API, ошибки, тесты и frontend.

## 1. Подготовка

```powershell
cd C:\Users\rz\Desktop\TopTest\backend
.venv\Scripts\activate
$env:DATABASE_URL = "sqlite:///./toptest.db"
uvicorn main:app --reload
```

Открыть Swagger UI: http://localhost:8000/docs

Для чистого демо можно задать отдельную SQLite-БД:

```powershell
$env:DATABASE_URL = "sqlite:///./demo_toptest.db"
```

## 2. Jira

1. Открыть проект: https://horda.atlassian.net/jira/software/projects/TL/boards/35
2. Показать Эпик 4 «Тестирование, документация и сдача».
3. Показать задачи TL-79 (Playwright), TL-81 (README/отчёт), TL-82 (локальное демо).
4. Открыть вложения и комментарии к задачам: отчёты `e2e_report.txt`, `TL-81_report.txt`, `TL-82_demo_report.txt`.

## 3. Git

```powershell
cd C:\Users\rz\Desktop\TopTest
git status
git log --oneline -5
git branch -vv
git remote -v
```

Показать, что `main` синхронизирован с `origin/main`, рабочее дерево чистое.

## 4. Swagger и ручки API

В Swagger UI показать:

- `POST /registration` — регистрация нового пользователя.
- `POST /login` — получение JWT.
- `POST /createPost` — создание поста с `X-Auth-Token`.
- `GET /posts` — лента постов.
- `GET /posts/{post_id}` — страница поста.

Примеры кодов:

| Запрос | Ожидаемый результат |
|---|---|
| `POST /registration` | 200, `item` |
| `POST /login` | 200, `token` |
| `POST /createPost` с токеном | 200, `item` |
| `GET /posts` с токеном | 200, массив |
| `GET /posts/{id}` | 200 |
| `GET /posts/999999` | 404 |
| `GET /posts` без токена | 403 |

## 5. Ошибки

Показать в Swagger:

- регистрация с пустыми/некорректными полями — 400;
- логин с неверным паролем — 401;
- защищённый запрос без `X-Auth-Token` — 403;
- несуществующий пост — 404.

## 6. Тесты

```powershell
cd C:\Users\rz\Desktop\TopTest
backend\.venv\Scripts\python.exe -m unittest discover tests -v
backend\.venv\Scripts\python.exe -m pytest tests/test_e2e.py -v --tracing=retain-on-failure
```

Показать результаты:

- unittest — API-тесты;
- pytest/Playwright — UI-сценарий и API-проверка;
- отчёт `artifacts/jira/e2e_report.txt`.

## 7. Frontend

Открыть `frontend/registration.html` или запустить статический сервер:

```powershell
python -m http.server 5500 --directory frontend
```

Показать сценарий:

1. Регистрация пользователя.
2. Показ кредов по «ключику».
3. Вход в аккаунт.
4. Лента постов.
5. Создание поста с фото или без фото.
6. Страница поста и переход из ленты.
7. Адаптивную вёрстку (сузить окно браузера).

## 8. Завершение

```powershell
# Остановить uvicorn: Ctrl+C
# Удалить демо-БД при необходимости:
Remove-Item backend\demo_toptest.db -ErrorAction SilentlyContinue
```

Итог демо: публичный Git-репозиторий, Jira-проект, Swagger, API-сценарий, тесты и рабочий frontend.
