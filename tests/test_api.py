"""
tests/test_api.py — тесты API Toptest + встроенный coverage-отчёт.

Запуск:
    python tests/test_api.py              # тесты + coverage + HTML
    python tests/test_api.py --open       # + открыть HTML в браузере
    python tests/test_api.py --no-cov     # просто тесты, без coverage
    python -m unittest tests.test_api -v  # обычный unittest (без coverage)

Зависимости:
    pip install coverage fastapi httpx sqlalchemy
"""

import os
import random
import sys
import unittest
import uuid
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
HTMLCOV = ROOT / "htmlcov"
SUMMARY_PAGE = ROOT / "htmlcov_summary.html"
TEST_DB = ROOT / "test_toptest.db"

if TEST_DB.exists():
    try:
        TEST_DB.unlink()
    except OSError:
        pass

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
sys.path.insert(0, str(BACKEND))


def get_client():
    """Ленивый импорт: main.py загружается уже под coverage."""
    from fastapi.testclient import TestClient
    from main import app
    return TestClient(app)


def unique_username():
    return "u" + uuid.uuid4().hex[:10]


def unique_phone():
    return "+7" + "".join(str(random.randint(0, 9)) for _ in range(10))


def valid_registration_data(username=None, phone=None):
    return {
        "firstName": "Ivan",
        "lastName": "Petrov",
        "username": username or unique_username(),
        "phone": phone or unique_phone(),
        "birthDay": "2000-01-01",
        "password": "Passw0rd!",
    }


class TestRegistrationFLK(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = get_client()

    def _assert_400(self, data, expected_code=None, expected_message_part=None):
        r = self.client.post("/registration", data=data)
        self.assertEqual(r.status_code, 400)
        body = r.json()
        self.assertEqual(body.get("error"), "validation unsuccessful")
        self.assertEqual(body.get("code"), 400)
        self.assertIsInstance(body.get("message"), list)
        if expected_code is not None:
            codes = [m.get("code") for m in body["message"]]
            self.assertIn(str(expected_code), codes)
        if expected_message_part is not None:
            text = " ".join(m.get("message", "") for m in body["message"])
            self.assertIn(expected_message_part, text)
        return body

    def test_empty_all_fields_code_3(self):
        r = self.client.post("/registration", data={})
        self.assertEqual(r.status_code, 400)
        body = r.json()
        self.assertEqual(body.get("error"), "validation unsuccessful")
        codes = [m.get("code") for m in body.get("message", [])]
        self.assertIn("3", codes)

    def test_empty_required_fields_code_1(self):
        data = valid_registration_data()
        data["firstName"] = ""
        self._assert_400(data, expected_code=1, expected_message_part="не должно быть пустым")

    def test_short_first_name(self):
        data = valid_registration_data()
        data["firstName"] = "Iv"
        self._assert_400(data, expected_code=1, expected_message_part="менее 3")

    def test_long_last_name(self):
        data = valid_registration_data()
        data["lastName"] = "A" * 21
        self._assert_400(data, expected_code=1, expected_message_part="более 20")

    def test_invalid_username_chars(self):
        data = valid_registration_data()
        data["username"] = "Иван123"
        self._assert_400(data, expected_code=1, expected_message_part="латинских букв и цифр")

    def test_short_username(self):
        data = valid_registration_data()
        data["username"] = "ab"
        self._assert_400(data, expected_code=1, expected_message_part="менее 3")

    def test_invalid_phone_format(self):
        data = valid_registration_data()
        data["phone"] = "89991234567"
        self._assert_400(data, expected_code=1, expected_message_part="номер телефона")

    def test_phone_wrong_length(self):
        data = valid_registration_data()
        data["phone"] = "+7999123456"
        self._assert_400(data, expected_code=1, expected_message_part="номер телефона")

    def test_invalid_password_no_special(self):
        data = valid_registration_data()
        data["password"] = "Passw0rd1"
        self._assert_400(data, expected_code=1, expected_message_part="спецсимвол")

    def test_invalid_password_no_upper(self):
        data = valid_registration_data()
        data["password"] = "passw0rd!"
        self._assert_400(data, expected_code=1, expected_message_part="разном регистре")

    def test_invalid_password_no_digit(self):
        data = valid_registration_data()
        data["password"] = "Password!"
        self._assert_400(data, expected_code=1, expected_message_part="цифра")

    def test_invalid_password_too_short(self):
        data = valid_registration_data()
        data["password"] = "Pa0!"
        self._assert_400(data, expected_code=1, expected_message_part="от 8 до 12")

    def test_invalid_password_too_long(self):
        data = valid_registration_data()
        data["password"] = "Passw0rd!1234"
        self._assert_400(data, expected_code=1, expected_message_part="от 8 до 12")

    def test_invalid_birthday_under_18(self):
        data = valid_registration_data()
        data["birthDay"] = "2015-01-01"
        self._assert_400(data, expected_code=1, expected_message_part="дату рождения")

    def test_invalid_birthday_over_100(self):
        data = valid_registration_data()
        data["birthDay"] = "1900-01-01"
        self._assert_400(data, expected_code=1, expected_message_part="дату рождения")

    def test_invalid_birthday_format(self):
        data = valid_registration_data()
        data["birthDay"] = "01-01-2000"
        self._assert_400(data, expected_code=1, expected_message_part="дату рождения")


class TestAPIAndUniqueness(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = get_client()

    def _create_user(self):
        data = valid_registration_data()
        r = self.client.post("/registration", data=data)
        self.assertEqual(r.status_code, 200, r.text)
        return data

    def _login(self, data):
        r = self.client.post("/login", json={"username": data["username"], "password": data["password"]})
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()["token"]

    def test_registration_unique_username(self):
        data = self._create_user()
        data2 = valid_registration_data(username=data["username"])
        r = self.client.post("/registration", data=data2)
        self.assertEqual(r.status_code, 400)
        codes = [m.get("code") for m in r.json().get("message", [])]
        self.assertIn("2", codes)

    def test_registration_unique_phone(self):
        data = self._create_user()
        data2 = valid_registration_data(phone=data["phone"])
        r = self.client.post("/registration", data=data2)
        self.assertEqual(r.status_code, 400)
        codes = [m.get("code") for m in r.json().get("message", [])]
        self.assertIn("2", codes)

    def test_login_success(self):
        data = self._create_user()
        r = self.client.post("/login", json={"username": data["username"], "password": data["password"]})
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertIn("token", body)
        self.assertEqual(body.get("roles"), ["R_USER"])

    def test_login_invalid_credentials(self):
        data = self._create_user()
        r = self.client.post("/login", json={"username": data["username"], "password": "WrongPass1!"})
        self.assertEqual(r.status_code, 401)
        self.assertEqual(r.json().get("error"), "Invalid credentials.")

    def test_login_missing_keys(self):
        r = self.client.post("/login", json={})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json().get("code"), 400)

    def test_create_post_without_token(self):
        r = self.client.post("/createPost", data={"title": "Test", "description": "Desc", "content": "Content"})
        self.assertEqual(r.status_code, 403)

    def test_create_post_with_token_and_posts_list(self):
        data = self._create_user()
        token = self._login(data)
        headers = {"X-Auth-Token": token}
        r = self.client.post(
            "/createPost", headers=headers,
            data={"title": "My post", "description": "Short desc", "content": "Hello world"},
        )
        self.assertEqual(r.status_code, 200, r.text)
        post = r.json()["item"]
        self.assertIn("mainImage", post)

        r_list = self.client.get("/posts", headers=headers)
        self.assertEqual(r_list.status_code, 200)
        self.assertIsInstance(r_list.json(), list)

        r_one = self.client.get(f"/posts/{post['id']}", headers=headers)
        self.assertEqual(r_one.status_code, 200)
        self.assertEqual(r_one.json()["id"], post["id"])

    def test_create_post_title_limit(self):
        data = self._create_user()
        headers = {"X-Auth-Token": self._login(data)}
        r = self.client.post("/createPost", headers=headers,
                             data={"title": "A" * 41, "description": "d", "content": "c"})
        self.assertEqual(r.status_code, 400)
        self.assertIn("40", r.json().get("message", ""))

    def test_create_post_description_limit(self):
        data = self._create_user()
        headers = {"X-Auth-Token": self._login(data)}
        r = self.client.post("/createPost", headers=headers,
                             data={"title": "t", "description": "d" * 101, "content": "c"})
        self.assertEqual(r.status_code, 400)
        self.assertIn("100", r.json().get("message", ""))

    def test_create_post_content_limit(self):
        data = self._create_user()
        headers = {"X-Auth-Token": self._login(data)}
        r = self.client.post("/createPost", headers=headers,
                             data={"title": "t", "description": "d", "content": "c" * 1001})
        self.assertEqual(r.status_code, 400)
        self.assertIn("1000", r.json().get("message", ""))

    def test_get_posts_without_token(self):
        r = self.client.get("/posts")
        self.assertEqual(r.status_code, 403)

    def test_get_post_not_found(self):
        data = self._create_user()
        headers = {"X-Auth-Token": self._login(data)}
        r = self.client.get("/posts/999999", headers=headers)
        self.assertEqual(r.status_code, 404)
        self.assertEqual(r.json().get("message"), "Такого поста не существует")

    def test_get_post_without_token(self):
        r = self.client.get("/posts/1")
        self.assertEqual(r.status_code, 403)


class TestExtraCoverage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = get_client()

    def _create_and_login(self):
        data = valid_registration_data()
        r = self.client.post("/registration", data=data)
        self.assertEqual(r.status_code, 200, r.text)
        r = self.client.post("/login", json={
            "username": data["username"],
            "password": data["password"],
        })
        self.assertEqual(r.status_code, 200, r.text)
        return data, r.json()["token"]

    def test_root(self):
        r = self.client.get("/")
        self.assertEqual(r.status_code, 200)

    def test_login_unknown_user(self):
        r = self.client.post("/login", json={
            "username": unique_username(),
            "password": "Passw0rd!",
        })
        self.assertEqual(r.status_code, 401)
        self.assertEqual(r.json().get("error"), "Invalid credentials.")

    def test_password_no_lowercase(self):
        data = valid_registration_data()
        data["password"] = "PASSW0RD!"
        r = self.client.post("/registration", data=data)
        self.assertEqual(r.status_code, 400)
        body = r.json()
        self.assertEqual(body.get("code"), 400)
        text = " ".join(m.get("message", "") for m in body.get("message", []))
        self.assertIn("разном регистре", text)

    def test_create_post_with_image(self):
        _, token = self._create_and_login()
        headers = {"X-Auth-Token": token}
        png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
        files = {"mainImage": ("test.png", png, "image/png")}
        r = self.client.post(
            "/createPost",
            headers=headers,
            data={"title": "Post with image", "description": "desc", "content": "body"},
            files=files,
        )
        self.assertEqual(r.status_code, 200, r.text)
        post = r.json()["item"]
        self.assertIsNotNone(post.get("mainImage"))
        self.assertNotEqual(post.get("mainImage"), "")

    def test_create_post_with_empty_image(self):
        _, token = self._create_and_login()
        headers = {"X-Auth-Token": token}
        files = {"mainImage": ("empty.png", b"", "image/png")}
        r = self.client.post(
            "/createPost",
            headers=headers,
            data={"title": "Empty image", "description": "d", "content": "c"},
            files=files,
        )
        self.assertIn(r.status_code, (200, 400), r.text)

    def test_create_post_invalid_token(self):
        r = self.client.post(
            "/createPost",
            headers={"X-Auth-Token": "broken.invalid.token"},
            data={"title": "t", "description": "d", "content": "c"},
        )
        self.assertIn(r.status_code, (400, 401, 403))

    def test_create_post_empty_fields(self):
        _, token = self._create_and_login()
        headers = {"X-Auth-Token": token}
        r = self.client.post(
            "/createPost",
            headers=headers,
            data={"title": "", "description": "", "content": ""},
        )
        self.assertEqual(r.status_code, 400)

    def test_get_post_invalid_id(self):
        _, token = self._create_and_login()
        headers = {"X-Auth-Token": token}
        r = self.client.get("/posts/not-a-number", headers=headers)
        self.assertIn(r.status_code, (400, 404, 422))


# ---------------------------------------------------------------------------
# Coverage + HTML
# ---------------------------------------------------------------------------

def _build_summary_page() -> Path:
    index_rel = (HTMLCOV / "index.html").relative_to(ROOT).as_posix()
    html = f"""<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Test Coverage — test_api.py</title>
<style>
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI",
    Roboto, "Helvetica Neue", Arial, sans-serif;
    background: #0f172a; color: #e2e8f0;
    min-height: 100vh; display: flex; flex-direction: column;
  }}
  header {{
    padding: 20px 32px; background: #1e293b;
    border-bottom: 1px solid #334155;
    display: flex; align-items: center; justify-content: space-between;
  }}
  header h1 {{ margin: 0; font-size: 20px; font-weight: 600; color: #f1f5f9; }}
  header .badge {{
    background: #10b981; color: white; padding: 4px 12px;
    border-radius: 999px; font-size: 12px; font-weight: 600;
  }}
  main {{ flex: 1; display: flex; }}
  iframe {{
    flex: 1; border: 0; background: white;
    width: 100%; height: 100%; min-height: calc(100vh - 65px);
  }}
</style>
</head>
<body>
  <header>
    <h1>📊 Test Coverage — <code>tests/test_api.py</code></h1>
    <span class="badge">coverage.py</span>
  </header>
  <main>
    <iframe src="{index_rel}"></iframe>
  </main>
</body>
</html>
"""
    SUMMARY_PAGE.write_text(html, encoding="utf-8")
    return SUMMARY_PAGE


if __name__ == "__main__":
    os.chdir(ROOT)
    flags = set(sys.argv[1:])

    if "--no-cov" in flags:
        unittest.main(argv=[sys.argv[0]], verbosity=2)
        sys.exit(0)

    try:
        import coverage
    except ImportError:
        print("❌ Нет пакета coverage. Установите: pip install coverage")
        sys.exit(1)

    cov = coverage.Coverage(
        source=[str(BACKEND)],
        branch=True,
        data_file=str(ROOT / ".coverage"),
    )
    cov.start()

    program = unittest.main(argv=[sys.argv[0]], exit=False, verbosity=2)

    cov.stop()
    cov.save()

    print("\n" + "=" * 64)
    print("📈 COVERAGE SUMMARY")
    print("=" * 64)
    cov.report(show_missing=True)

    HTMLCOV.mkdir(exist_ok=True)
    cov.html_report(
        directory=str(HTMLCOV),
        title="Test Coverage — test_api.py",
    )
    summary = _build_summary_page()

    print("\n" + "=" * 64)
    print("✅ Готово!")
    print(f"   Coverage HTML: {HTMLCOV / 'index.html'}")
    print(f"   Обёртка:       {summary}")
    print("=" * 64)

    if "--open" in flags:
        webbrowser.open(summary.as_uri())

    sys.exit(0 if program.result.wasSuccessful() else 1)