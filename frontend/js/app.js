// TopTest — общие скрипты для страниц-прототипов

// ---------------------------------------------------------------------------
// Мок-данные. Понадобятся, пока бэкенд не подключён.
// ---------------------------------------------------------------------------

// Пользователи, которые уже есть в системе (для проверки уникальности)
var MOCK_USERS = [
  { username: 'goshgosh', phone: '+89778019999' }
];

// Посты, отсортированы от новых к старым
var MOCK_POSTS = [
  {
    id: 5,
    title: 'Как прошёл хакатон в универе',
    description: 'Две недели кода и три часа сна в сутки.',
    content: 'Расскажу, как мы собрали команду, выбрали стек и в итоге взяли второе место. Главный вывод: дедлайн — лучший мотиватор.',
    authorId: 1,
    mainImage: null,
    createdAt: '2026-12-12T10:20:00'
  },
  {
    id: 4,
    title: 'Первый запуск FastAPI',
    description: 'Мини-заметка для тех, кто тоже начинает.',
    content: 'Поставил FastAPI, поднял пару эндпоинтов, подключил PostgreSQL через SQLAlchemy. Ничего сложного, главное — не забыть про CORS для фронта.',
    authorId: 1,
    mainImage: null,
    createdAt: '2026-12-10T18:05:00'
  },
  {
    id: 3,
    title: 'Моя лента постов готова',
    description: 'Первая версия интерфейса TopTest.',
    content: 'Сделал адаптивные карточки для ленты: на десктопе две в ряд, на мобильном одна. Картинки пока заглушками, потом подключу загрузку.',
    authorId: 1,
    mainImage: null,
    createdAt: '2026-12-08T09:40:00'
  },
  {
    id: 2,
    title: 'Почему PostgreSQL',
    description: 'Коротко о выборе БД для учебного проекта.',
    content: 'Бесплатно, просто, много документации на русском. Для курсовой самое то. Схему уже набросал в dbdiagram.io.',
    authorId: 1,
    mainImage: null,
    createdAt: '2026-12-05T21:15:00'
  },
  {
    id: 1,
    title: 'Привет, TopTest!',
    description: 'Первый пост в новой ленте.',
    content: 'Это тестовый пост, чтобы проверить, как выглядит карточка в ленте и на странице поста.',
    authorId: 1,
    mainImage: null,
    createdAt: '2026-12-01T12:00:00'
  }
];

// ---------------------------------------------------------------------------
// Вспомогательные функции
// ---------------------------------------------------------------------------

function getById(id) {
  return document.getElementById(id);
}

function formatDate(iso) {
  var d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// Показать ошибку под полем
function showFieldError(fieldId, errorId, text) {
  var field = getById(fieldId);
  var err = getById(errorId);
  if (field) field.classList.add('invalid');
  if (err) err.textContent = text;
}

// Скрыть ошибку под полем
function hideFieldError(fieldId, errorId) {
  var field = getById(fieldId);
  var err = getById(errorId);
  if (field) field.classList.remove('invalid');
  if (err) err.textContent = '';
}

// Ошибка под кнопкой (общая)
function showFormError(text) {
  var err = getById('form-error');
  if (err) err.textContent = text || '';
}

// ---------------------------------------------------------------------------
// Страница входа (login.html)
// ---------------------------------------------------------------------------

function initLoginPage() {
  var form = getById('login-form');
  if (!form) return;

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    showFormError('');

    var username = getById('username').value.trim();
    var password = getById('password').value;

    var valid = true;

    // ФЛК: поле не может быть пустым
    if (!username) {
      showFieldError('username-field', 'username-error', 'Поле не может быть пустым');
      valid = false;
    } else {
      hideFieldError('username-field', 'username-error');
    }

    // ФЛК: только латиница и цифры
    if (username && !/^[a-zA-Z0-9]+$/.test(username)) {
      showFieldError('username-field', 'username-error', 'Неправильный логин. Может состоять только из латинских букв и цифр, без спецсимволов');
      valid = false;
    }

    // ФЛК: от 3 до 20 символов
    if (username && (username.length < 3 || username.length > 20)) {
      showFieldError('username-field', 'username-error', 'Неправильный логин. Может быть не менее 3 и не более 20 символов');
      valid = false;
    }

    if (!password) {
      showFieldError('password-field', 'password-error', 'Поле не может быть пустым');
      valid = false;
    } else {
      hideFieldError('password-field', 'password-error');
    }

    if (!valid) return;

    // Отправка на бэкенд. Пока сервер не запущен, считаем вход успешным.
    fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    }).then(function (res) {
      if (res.status === 401) {
        showFormError('Проверьте логин и пароль');
        return;
      }
      if (!res.ok) {
        showFormError('Ошибка. Попробуйте еще раз позже');
        return;
      }
      return res.json();
    }).then(function (data) {
      if (data && data.token) {
        localStorage.setItem('tt_token', data.token);
        localStorage.setItem('tt_username', data.username);
      }
      window.location.href = 'posts.html';
    }).catch(function () {
      // Бэкенд недоступен — прототип открывает ленту на мок-данных
      window.location.href = 'posts.html';
    });
  });
}

// ---------------------------------------------------------------------------
// Страница регистрации (registration.html)
// ---------------------------------------------------------------------------

function validateRegistration() {
  var firstName = getById('firstName').value.trim();
  var lastName = getById('lastName').value.trim();
  var username = getById('username').value.trim();
  var phone = getById('phone').value.trim();
  var birthDay = getById('birthDay').value;
  var password = getById('password').value;

  var valid = true;

  // Обязательные поля
  if (!firstName) {
    showFieldError('firstName-field', 'firstName-error', 'Это значение не должно быть пустым');
    valid = false;
  } else {
    hideFieldError('firstName-field', 'firstName-error');
  }

  if (!lastName) {
    showFieldError('lastName-field', 'lastName-error', 'Это значение не должно быть пустым');
    valid = false;
  } else {
    hideFieldError('lastName-field', 'lastName-error');
  }

  if (!username) {
    showFieldError('username-field', 'username-error', 'Это значение не должно быть пустым');
    valid = false;
  } else {
    hideFieldError('username-field', 'username-error');
  }

  if (!phone) {
    showFieldError('phone-field', 'phone-error', 'Это значение не должно быть пустым');
    valid = false;
  } else {
    hideFieldError('phone-field', 'phone-error');
  }

  if (!birthDay) {
    showFieldError('birthDay-field', 'birthDay-error', 'Это значение не должно быть пустым');
    valid = false;
  } else {
    hideFieldError('birthDay-field', 'birthDay-error');
  }

  if (!password) {
    showFieldError('password-field', 'password-error', 'Это значение не должно быть пустым');
    valid = false;
  } else {
    hideFieldError('password-field', 'password-error');
  }

  // First Name, Last Name, Login: от 3 до 20 символов
  ['firstName', 'lastName', 'username'].forEach(function (name) {
    var value = getById(name).value.trim();
    if (value && (value.length < 3 || value.length > 20)) {
      showFieldError(name + '-field', name + '-error', 'Значение не должно быть менее 3 и более 20 символов');
      valid = false;
    }
  });

  // Phone: 12 символов, цифры и + в начале
  if (phone && !/^\+[0-9]{11}$/.test(phone)) {
    showFieldError('phone-field', 'phone-error', 'Укажите верный номер телефона');
    valid = false;
  }

  // BirthDay: возраст от 18 до 100 лет
  if (birthDay) {
    var bd = new Date(birthDay);
    var today = new Date();
    var age = today.getFullYear() - bd.getFullYear();
    var m = today.getMonth() - bd.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) age--;
    if (age < 18 || age > 100) {
      showFieldError('birthDay-field', 'birthDay-error', 'Укажите верную дату рождения');
      valid = false;
    }
  }

  // Password: от 8 до 12, латиница, цифра, спецсимвол, разный регистр
  if (password) {
    var ok = password.length >= 8 && password.length <= 12
      && /[a-zA-Z]/.test(password)
      && /[0-9]/.test(password)
      && /[^a-zA-Z0-9]/.test(password)
      && /[a-z]/.test(password)
      && /[A-Z]/.test(password);
    if (!ok) {
      showFieldError('password-field', 'password-error', 'Пароль от 8 до 12 символов, обязательно буква латиницы, цифра, спецсимвол, буквы в разном регистре');
      valid = false;
    }
  }

  // Уникальность Login и Phone
  var takenUser = MOCK_USERS.find(function (u) { return u.username === username; });
  var takenPhone = MOCK_USERS.find(function (u) { return u.phone === phone; });
  if (takenUser || takenPhone) {
    var msg = 'Предоставленное имя пользователя "' + (takenUser ? username : '') + '" не является уникальным'
      + (takenPhone ? ', предоставленный телефон "' + phone + '" не является уникальным' : '');
    showFormError(msg);
    valid = false;
  }

  return valid;
}

function initRegistrationPage() {
  var form = getById('registration-form');
  if (!form) return;

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    showFormError('');

    if (!validateRegistration()) return;

    // Отправка на бэкенд. Пока сервера нет — просто показываем креды.
    var formData = new FormData(form);
    fetch('/registration', {
      method: 'POST',
      body: formData
    }).then(function (res) {
      if (res.ok) return res.json();
      return res.json().then(function (err) { throw err; });
    }).then(function (data) {
      showCredentials();
    }).catch(function () {
      // Бэкенд недоступен — прототип показывает креды локально
      showCredentials();
    });
  });

  // Ключик: показать креды по клику
  getById('show-credentials').addEventListener('click', function () {
    showCredentials();
  });
}

function showCredentials() {
  var login = getById('username').value.trim();
  var password = getById('password').value;
  var block = getById('credentials');

  getById('credentials-login').textContent = login || '(не указан)';
  getById('credentials-password').textContent = password || '(не указан)';
  block.classList.add('show');
}

// ---------------------------------------------------------------------------
// Лента постов (posts.html)
// ---------------------------------------------------------------------------

function renderPosts() {
  var grid = getById('posts-grid');
  if (!grid) return;

  grid.innerHTML = '';

  MOCK_POSTS.forEach(function (post) {
    var card = document.createElement('div');
    card.className = 'post-card';
    card.title = post.title;

    var media;
    if (post.mainImage && post.mainImage.cdnUrl) {
      media = document.createElement('img');
      media.className = 'post-card-img';
      media.src = post.mainImage.cdnUrl;
      media.alt = post.title;
    } else {
      media = document.createElement('div');
      media.className = 'img-placeholder';
      media.textContent = 'Нет фото';
    }

    var body = document.createElement('div');
    body.className = 'post-card-body';

    var title = document.createElement('p');
    title.className = 'post-card-title';
    title.textContent = post.title;

    var date = document.createElement('p');
    date.className = 'post-card-date';
    date.textContent = formatDate(post.createdAt);

    body.appendChild(title);
    body.appendChild(date);
    card.appendChild(media);
    card.appendChild(body);

    card.addEventListener('click', function () {
      window.location.href = 'post.html?id=' + post.id;
    });

    grid.appendChild(card);
  });
}

// ---------------------------------------------------------------------------
// Страница поста (post.html)
// ---------------------------------------------------------------------------

function renderPost() {
  var view = getById('post-view');
  if (!view) return;

  var id = parseInt(new URLSearchParams(window.location.search).get('id'), 10);
  var post = MOCK_POSTS.find(function (p) { return p.id === id; });

  if (!post) {
    view.innerHTML = '<p>Пост не найден</p>';
    return;
  }

  var date = document.createElement('p');
  date.className = 'post-date';
  date.textContent = 'Опубликовано: ' + formatDate(post.createdAt);

  var title = document.createElement('h1');
  title.textContent = post.title;

  var media;
  if (post.mainImage && post.mainImage.cdnUrl) {
    media = document.createElement('img');
    media.src = post.mainImage.cdnUrl;
    media.alt = post.title;
  } else {
    media = document.createElement('div');
    media.className = 'img-placeholder';
    media.textContent = 'Нет фото';
  }

  var content = document.createElement('div');
  content.className = 'post-content';
  content.textContent = post.content;

  view.appendChild(date);
  view.appendChild(title);
  view.appendChild(media);
  view.appendChild(content);
}

// ---------------------------------------------------------------------------
// Создание поста (create_post.html)
// ---------------------------------------------------------------------------

var MAX_TITLE = 40;
var MAX_DESCRIPTION = 100;
var MAX_CONTENT = 1000;
var MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2Mb
var ALLOWED_EXT = ['jpg', 'jpeg', 'png'];

function bindCounter(inputId, counterId, max, message) {
  var input = getById(inputId);
  var counter = getById(counterId);
  var err = getById(inputId + '-error');

  // Вставка из буфера обрезается до лимита
  input.addEventListener('paste', function (event) {
    event.preventDefault();
    var text = (event.clipboardData || window.clipboardData).getData('text');
    input.value = text.slice(0, max);
    input.dispatchEvent(new Event('input'));
  });

  input.addEventListener('input', function () {
    counter.textContent = input.value.length + ' / ' + max;
    // Пользователь упёрся в лимит — показываем подсказку
    if (input.value.length >= max) {
      err.textContent = message;
    } else {
      err.textContent = '';
    }
  });
}

function handleImageFile(file) {
  var err = getById('image-error');
  err.textContent = '';

  if (!file) return;

  var ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ALLOWED_EXT.indexOf(ext) === -1) {
    err.textContent = 'Только jpg, jpeg, png';
    return;
  }

  if (file.size > MAX_IMAGE_SIZE) {
    err.textContent = 'Максимальный размер 2Mb';
    return;
  }

  var reader = new FileReader();
  reader.onload = function (event) {
    var preview = getById('dropzone-preview');
    preview.src = event.target.result;
    preview.style.display = 'block';
  };
  reader.readAsDataURL(file);
}

function initCreatePostPage() {
  var form = getById('create-post-form');
  if (!form) return;

  bindCounter('title', 'title-counter', MAX_TITLE, '40 символов максимум');
  bindCounter('description', 'description-counter', MAX_DESCRIPTION, '100 символов максимум');
  bindCounter('content', 'content-counter', MAX_CONTENT, '1000 символов максимум');

  var dropzone = getById('dropzone');
  var imageInput = getById('image-input');

  // Клик по зоне — выбор файла
  dropzone.addEventListener('click', function () {
    imageInput.click();
  });

  imageInput.addEventListener('change', function () {
    handleImageFile(imageInput.files[0]);
  });

  // Drag & drop
  dropzone.addEventListener('dragover', function (event) {
    event.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone.addEventListener('dragleave', function () {
    dropzone.classList.remove('dragover');
  });

  dropzone.addEventListener('drop', function (event) {
    event.preventDefault();
    dropzone.classList.remove('dragover');
    handleImageFile(event.dataTransfer.files[0]);
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    showFormError('');

    var title = getById('title').value.trim();
    var description = getById('description').value.trim();
    var content = getById('content').value.trim();

    // Пост не может быть пустым: Title, Description, Content обязательны
    if (!title || !description || !content) {
      showFormError('Невозможно создать пустой пост');
      return;
    }

    // Отправка на бэкенд. Пока сервера нет — открываем страницу поста.
    var formData = new FormData(form);
    fetch('/createPost', {
      method: 'POST',
      headers: { 'X-Auth-Token': localStorage.getItem('tt_token') || '' },
      body: formData
    }).then(function (res) {
      if (res.ok) return res.json();
      throw new Error('request failed');
    }).then(function (data) {
      window.location.href = 'post.html?id=' + (data.item ? data.item.id : MOCK_POSTS.length + 1);
    }).catch(function () {
      // Мок: следующий id после существующих
      window.location.href = 'post.html?id=' + (MOCK_POSTS.length + 1);
    });
  });
}

// ---------------------------------------------------------------------------
// Инициализация в зависимости от страницы
// ---------------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', function () {
  initLoginPage();
  initRegistrationPage();
  renderPosts();
  renderPost();
  initCreatePostPage();
});
