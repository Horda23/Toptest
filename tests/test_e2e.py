import os
import random
import time
from pathlib import Path

import allure
import requests
from playwright.sync_api import expect

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "frontend"
SCREENSHOTS = ROOT / "artifacts" / "jira" / "e2e_screens"
API_URL = os.getenv("TOP_TEST_API_URL", "http://localhost:8000")

LOGIN_URL = (FRONTEND / "login.html").as_uri()
REGISTRATION_URL = (FRONTEND / "registration.html").as_uri()
POSTS_URL = (FRONTEND / "posts.html").as_uri()
CREATE_POST_URL = (FRONTEND / "create_post.html").as_uri()
POST_URL = (FRONTEND / "post.html").as_uri()

PASSWORD = "Passw0rd!"


def unique_user():
    suffix = str(int(time.time()))[-7:] + str(random.randint(10, 99))
    return "e2e" + suffix, "+7999" + str(random.randint(1000000, 9999999))


def save_screenshot(page, name):
    SCREENSHOTS.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(SCREENSHOTS / name), full_page=True)


def register_api():
    username, phone = unique_user()
    response = requests.post(
        f"{API_URL}/registration",
        data={
            "firstName": "Ivan",
            "lastName": "Petrov",
            "username": username,
            "phone": phone,
            "birthDay": "2000-01-01",
            "password": PASSWORD,
        },
        timeout=15,
    )
    assert response.status_code == 200, response.text
    return username, PASSWORD


def login_api(username, password):
    response = requests.post(
        f"{API_URL}/login",
        json={"username": username, "password": password},
        timeout=15,
    )
    assert response.status_code == 200, response.text
    token = response.json().get("token")
    assert token, "API не вернул token"
    return token


def create_post_api(token, title):
    response = requests.post(
        f"{API_URL}/createPost",
        data={
            "title": title,
            "description": "E2E проверка",
            "content": "Пост создан автоматическим E2E-тестом.",
        },
        headers={"X-Auth-Token": token},
        timeout=15,
    )
    assert response.status_code == 200, response.text
    return response.json()["item"]["id"]


def set_token(page, token):
    page.goto(LOGIN_URL, wait_until="load")
    page.evaluate("token => localStorage.setItem('tt_token', token)", token)


@allure.epic("TopTest")
@allure.feature("E2E Frontend")
@allure.story("Регистрация")
@allure.title("Регистрация через UI")
def test_registration_page(page):
    username, phone = unique_user()

    page.goto(REGISTRATION_URL, wait_until="load")
    page.fill("#firstName", "Ivan")
    page.fill("#lastName", "Petrov")
    page.fill("#username", username)
    page.fill("#phone", phone)
    page.fill("#birthDay", "2000-01-01")
    page.fill("#password", PASSWORD)

    with page.expect_response(
        lambda r: r.url.endswith("/registration") and r.request.method == "POST"
    ) as response_info:
        page.click("#registration-form button[type=submit]")

    assert response_info.value.status == 200
    page.wait_for_selector("#credentials.show", timeout=10000)
    expect(page.locator("#credentials-login")).to_have_text(username)
    save_screenshot(page, "01_registration.png")


@allure.epic("TopTest")
@allure.feature("E2E Frontend")
@allure.story("Логин")
@allure.title("Валидация и вход через UI")
def test_login_page(page):
    page.goto(LOGIN_URL, wait_until="load")
    page.click("#login-form button[type=submit]")
    expect(page.locator("#username-error")).to_have_text("Поле не может быть пустым")
    expect(page.locator("#password-error")).to_have_text("Поле не может быть пустым")

    page.fill("#username", "ab")
    page.fill("#password", "x")
    page.click("#login-form button[type=submit]")
    expect(page.locator("#username-error")).to_have_text(
        "Неправильный логин. Может быть не менее 3 и не более 20 символов"
    )
    save_screenshot(page, "02_login_validation.png")

    username, password = register_api()
    page.fill("#username", username)
    page.fill("#password", password)
    with page.expect_response(
        lambda r: r.url.endswith("/login") and r.request.method == "POST"
    ) as response_info:
        page.click("#login-form button[type=submit]")

    assert response_info.value.status == 200
    page.wait_for_url("**/posts.html", timeout=10000)
    token = page.evaluate("localStorage.getItem('tt_token')")
    assert token, "После входа не сохранён token"
    save_screenshot(page, "03_login_success.png")


@allure.epic("TopTest")
@allure.feature("E2E Frontend")
@allure.story("Лента")
@allure.title("Лента постов")
def test_posts_page(page):
    username, password = register_api()
    token = login_api(username, password)
    title = "E2E feed " + str(int(time.time()))
    create_post_api(token, title)
    set_token(page, token)

    with page.expect_response(
        lambda r: r.url.endswith("/posts") and r.request.method == "GET"
    ) as response_info:
        page.goto(POSTS_URL, wait_until="domcontentloaded")

    assert response_info.value.status == 200
    page.wait_for_selector(".post-card", timeout=10000)
    expect(page.locator(".post-card-title").first).to_have_text(title)
    save_screenshot(page, "04_posts.png")


@allure.epic("TopTest")
@allure.feature("E2E Frontend")
@allure.story("Создание поста")
@allure.title("Создание поста через UI")
def test_create_post_page(page):
    username, password = register_api()
    token = login_api(username, password)
    title = "E2E create " + str(int(time.time()))
    set_token(page, token)

    page.goto(CREATE_POST_URL, wait_until="load")
    page.fill("#title", title)
    page.fill("#description", "Проверка создания поста")
    page.fill("#content", "Текст поста для E2E-проверки создания.")
    save_screenshot(page, "05_create_post.png")

    with page.expect_response(
        lambda r: r.url.endswith("/createPost") and r.request.method == "POST"
    ) as response_info:
        page.click("#create-post-form button[type=submit]")

    assert response_info.value.status == 200
    page.wait_for_url("**/post.html?id=*", timeout=10000)
    expect(page.locator("#post-view h1")).to_have_text(title)
    save_screenshot(page, "06_post_from_create.png")


@allure.epic("TopTest")
@allure.feature("E2E Frontend")
@allure.story("Страница поста")
@allure.title("Страница поста")
def test_post_page(page):
    username, password = register_api()
    token = login_api(username, password)
    title = "E2E post page " + str(int(time.time()))
    post_id = create_post_api(token, title)
    set_token(page, token)

    with page.expect_response(
        lambda r: r.url.endswith(f"/posts/{post_id}") and r.request.method == "GET"
    ) as response_info:
        page.goto(f"{POST_URL}?id={post_id}", wait_until="domcontentloaded")

    assert response_info.value.status == 200
    page.wait_for_selector("#post-view h1", timeout=10000)
    expect(page.locator("#post-view h1")).to_have_text(title)
    save_screenshot(page, "07_post.png")


@allure.epic("TopTest")
@allure.feature("API")
@allure.story("API-сценарий")
@allure.title("API: регистрация, логин, пост, лента, ошибки")
def test_api_scenario():
    openapi = requests.get(f"{API_URL}/openapi.json", timeout=10)
    assert openapi.status_code == 200
    paths = openapi.json()["paths"]
    for path in ("/registration", "/login", "/createPost", "/posts", "/posts/{post_id}"):
        assert path in paths
    assert not any(path.startswith("/api") for path in paths)

    username, password = register_api()
    token = login_api(username, password)
    headers = {"X-Auth-Token": token}

    post = requests.post(
        f"{API_URL}/createPost",
        data={
            "title": "E2E API post",
            "description": "API проверка",
            "content": "Проверка ручек без браузера.",
        },
        headers=headers,
        timeout=15,
    )
    assert post.status_code == 200
    post_id = post.json()["item"]["id"]

    posts = requests.get(f"{API_URL}/posts", headers=headers, timeout=15)
    assert posts.status_code == 200
    assert isinstance(posts.json(), list)

    post_by_id = requests.get(f"{API_URL}/posts/{post_id}", headers=headers, timeout=15)
    assert post_by_id.status_code == 200
    assert post_by_id.json()["id"] == post_id

    missing = requests.get(f"{API_URL}/posts/999999", headers=headers, timeout=15)
    assert missing.status_code == 404

    unauthorized = requests.get(f"{API_URL}/posts", timeout=15)
    assert unauthorized.status_code == 403
