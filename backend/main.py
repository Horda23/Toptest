import os
import re
import hashlib
import secrets
import uuid
from datetime import datetime, timedelta, date
from typing import Optional

from fastapi import FastAPI, Form, File, UploadFile, Depends
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import APIKeyHeader
from pydantic import BaseModel
from sqlalchemy import create_engine, Column, Integer, String, Date, DateTime, ForeignKey
from sqlalchemy.orm import declarative_base, sessionmaker, Session, relationship
from jose import jwt, JWTError

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./toptest.db")
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    username = Column(String(20), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    first_name = Column(String(20), nullable=False)
    last_name = Column(String(20), nullable=False)
    phone = Column(String(12), unique=True, nullable=False)
    birth_day = Column(Date, nullable=False)
    avatar_url = Column(String(255))
    status = Column(String(20), default="active")
    created_at = Column(DateTime, default=datetime.utcnow)


class Image(Base):
    __tablename__ = "images"
    id = Column(Integer, primary_key=True)
    cdn_url = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class Post(Base):
    __tablename__ = "posts"
    id = Column(Integer, primary_key=True)
    author_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    main_image_id = Column(Integer, ForeignKey("images.id"))
    title = Column(String(40), nullable=False)
    description = Column(String(100), nullable=False)
    content = Column(String(1000), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    main_image = relationship("Image")


Base.metadata.create_all(bind=engine)

app = FastAPI(title="TopTest API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

api_key = APIKeyHeader(name="X-Auth-Token", auto_error=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def hash_password(password: str) -> str:
    salt = secrets.token_hex(8)
    return salt + "$" + hashlib.sha256((salt + password).encode()).hexdigest()


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, h = stored.split("$", 1)
        return hashlib.sha256((salt + password).encode()).hexdigest() == h
    except ValueError:
        return False


SECRET_KEY = os.getenv("SECRET_KEY", "toptest-secret")
ALGORITHM = "HS256"


def create_token(user: User) -> str:
    payload = {"sub": user.username, "id": user.id, "exp": datetime.utcnow() + timedelta(hours=12)}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: Optional[str]):
    if not token:
        return None
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        return None


def password_valid(p: str) -> bool:
    if not (8 <= len(p) <= 12):
        return False
    if not re.search(r"[A-Z]", p):
        return False
    if not re.search(r"[a-z]", p):
        return False
    if not re.search(r"\d", p):
        return False
    if not re.search(r"[^A-Za-z0-9]", p):
        return False
    return True


def calc_age(bd: date) -> int:
    today = date.today()
    return today.year - bd.year - ((today.month, today.day) < (bd.month, bd.day))


def save_image(image: UploadFile) -> Optional[str]:
    if not image or not image.filename:
        return None
    ext = os.path.splitext(image.filename)[1].lower()
    if ext not in [".png", ".jpg", ".jpeg"]:
        return None
    contents = image.file.read()
    if len(contents) > 2 * 1024 * 1024:
        return None
    fname = f"{uuid.uuid4().hex}{ext}"
    with open(os.path.join("uploads", fname), "wb") as f:
        f.write(contents)
    return f"/uploads/{fname}"


def serialize_post(post: Post):
    mi = {"id": post.main_image.id, "cdnUrl": post.main_image.cdn_url} if post.main_image else {"id": 0, "cdnUrl": ""}
    return {
        "id": post.id,
        "title": post.title,
        "description": post.description,
        "content": post.content,
        "authorId": post.author_id,
        "mainImage": mi,
        "createdAt": post.created_at.isoformat(),
    }


class LoginData(BaseModel):
    username: Optional[str] = None
    password: Optional[str] = None


@app.get("/")
def root():
    return {"message": "TopTest API"}


@app.post("/api/registration", include_in_schema=False)
@app.post("/registration")
async def registration(
    first_name: Optional[str] = Form(None, alias="firstName"),
    last_name: Optional[str] = Form(None, alias="lastName"),
    username: Optional[str] = Form(None),
    phone: Optional[str] = Form(None),
    birth_day: Optional[str] = Form(None, alias="birthDay"),
    password: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    fields = {
        "firstName": first_name,
        "lastName": last_name,
        "username": username,
        "phone": phone,
        "birthDay": birth_day,
        "password": password,
    }

    if all(v is None or str(v).strip() == "" for v in fields.values()):
        return JSONResponse(status_code=400, content={"error": "validation unsuccessful", "code": 400, "message": [{"message": "Не заполнено ни одно поле", "path": "", "code": "3"}]})

    errors = []
    for k, v in fields.items():
        if v is None or str(v).strip() == "":
            errors.append({"message": "Это значение не должно быть пустым", "path": k, "code": "1"})
    if errors:
        return JSONResponse(status_code=400, content={"error": "validation unsuccessful", "code": 400, "message": errors})

    for k in ["firstName", "lastName", "username"]:
        if not (3 <= len(str(fields[k])) <= 20):
            errors.append({"message": "Значение не должно быть менее 3 и более 20 символов", "path": k, "code": "1"})

    if not re.match(r"^[A-Za-z0-9]+$", username):
        errors.append({"message": "Неправильный логин. Может состоять только из латинских букв и цифр, без спецсимволов", "path": "username", "code": "1"})

    if not re.match(r"^\+\d{11}$", phone):
        errors.append({"message": "Укажите верный номер телефона", "path": "phone", "code": "1"})

    if not password_valid(password):
        errors.append({"message": "Пароль от 8 до 12 символов, обязательно буква латиницы, цифра, спецсимвол, буквы в разном регистре", "path": "password", "code": "1"})

    bd = None
    try:
        bd = datetime.strptime(birth_day, "%Y-%m-%d").date()
        age = calc_age(bd)
        if age < 18 or age > 100:
            errors.append({"message": "Укажите верную дату рождения", "path": "birthDay", "code": "1"})
    except ValueError:
        errors.append({"message": "Укажите верную дату рождения", "path": "birthDay", "code": "1"})

    if errors:
        return JSONResponse(status_code=400, content={"error": "validation unsuccessful", "code": 400, "message": errors})

    u = db.query(User).filter(User.username == username).first()
    p = db.query(User).filter(User.phone == phone).first()
    if u or p:
        msg = f"Предоставленное имя пользователя \"{username}\" не является уникальным, предоставленный телефон \"{phone}\" не является уникальным"
        return JSONResponse(status_code=400, content={"error": "validation unsuccessful", "code": 400, "message": [{"message": msg, "path": "username" if u else "phone", "code": "2"}]})

    avatar_url = save_image(image) if image else None
    user = User(
        username=username,
        password_hash=hash_password(password),
        first_name=first_name,
        last_name=last_name,
        phone=phone,
        birth_day=bd,
        avatar_url=avatar_url,
        status="active",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"item": {"id": user.id, "username": user.username, "status": user.status}}


@app.post("/api/login", include_in_schema=False)
@app.post("/login")
def login(data: LoginData, db: Session = Depends(get_db)):
    if not data.username or not data.password:
        return JSONResponse(status_code=400, content={"error": "critical", "code": 400, "message": "The key \"password\" | \"username\" must be provided."})

    user = db.query(User).filter(User.username == data.username).first()
    if not user or not verify_password(data.password, user.password_hash):
        return JSONResponse(status_code=401, content={"error": "Invalid credentials.", "code": 401, "message": ""})

    token = create_token(user)
    return {"id": user.id, "username": user.username, "token": token, "roles": ["R_USER"]}


@app.post("/api/createPost", include_in_schema=False)
@app.post("/createPost")
async def create_post(
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    content: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None),
    token: Optional[str] = Depends(api_key),
    db: Session = Depends(get_db),
):
    payload = decode_token(token)
    if not payload:
        return JSONResponse(status_code=403, content={"error": "Необходимо авторизоваться", "code": 403, "message": "No API token provided or is not valid"})

    user = db.query(User).filter(User.id == payload.get("id")).first()
    if not user:
        return JSONResponse(status_code=403, content={"error": "Необходимо авторизоваться", "code": 403, "message": "No API token provided or is not valid"})

    if not title or not description or not content:
        return JSONResponse(status_code=400, content={"error": "critical", "code": 400, "message": "Невозможно создать пост, заполните поля"})
    if len(title) > 40:
        return JSONResponse(status_code=400, content={"error": "critical", "code": 400, "message": "40 символов максимум"})
    if len(description) > 100:
        return JSONResponse(status_code=400, content={"error": "critical", "code": 400, "message": "100 символов максимум"})
    if len(content) > 1000:
        return JSONResponse(status_code=400, content={"error": "critical", "code": 400, "message": "1000 символов максимум"})

    img = None
    if image and image.filename:
        ext = os.path.splitext(image.filename)[1].lower()
        if ext not in [".png", ".jpg", ".jpeg"]:
            return JSONResponse(status_code=400, content={"error": "critical", "code": 400, "message": "Только jpg, jpeg, png"})
        contents = image.file.read()
        if len(contents) > 2 * 1024 * 1024:
            return JSONResponse(status_code=400, content={"error": "critical", "code": 400, "message": "Максимальный размер 2Mb"})
        fname = f"{uuid.uuid4().hex}{ext}"
        with open(os.path.join("uploads", fname), "wb") as f:
            f.write(contents)
        img = Image(cdn_url=f"/uploads/{fname}")
        db.add(img)
        db.commit()
        db.refresh(img)

    post = Post(
        author_id=user.id,
        main_image_id=img.id if img else None,
        title=title,
        description=description,
        content=content,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return {"item": serialize_post(post)}


@app.get("/api/posts", include_in_schema=False)
@app.get("/posts")
def get_posts(token: Optional[str] = Depends(api_key), db: Session = Depends(get_db)):
    if not decode_token(token):
        return JSONResponse(status_code=403, content={"error": "Необходимо авторизоваться", "code": 403, "message": "No API token provided or is not valid"})

    posts = db.query(Post).order_by(Post.created_at.desc()).all()
    return [serialize_post(p) for p in posts]


@app.get("/api/posts/{post_id}", include_in_schema=False)
@app.get("/posts/{post_id}")
def get_post(post_id: int, token: Optional[str] = Depends(api_key), db: Session = Depends(get_db)):
    if not decode_token(token):
        return JSONResponse(status_code=403, content={"error": "Необходимо авторизоваться", "code": 403, "message": "No API token provided or is not valid"})

    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        return JSONResponse(status_code=404, content={"error": "critical", "code": 404, "message": "Такого поста не существует"})
    return serialize_post(post)