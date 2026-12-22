// TopTest — общие скрипты для страниц

var API_BASE = window.TOPTEST_API_BASE || 'http://localhost:8000';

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

function getToken() {
  return localStorage.getItem('tt_token');
}

function clearAuth() {
  localStorage.removeItem('tt_token');
  localStorage.removeItem('tt_username');
}

function redirectToLogin() {
  window.location.href = 'login.html';
}

function requireAuth() {
  if (!getToken()) {
    redirectToLogin();
    return false;
  }
  return true;
}

function resolveImageUrl(mainImage) {
  if (!mainImage || !mainImage.cdnUrl) return null;
  var url = mainImage.cdnUrl;
  if (/^https?:\/\//i.test(url)) return url;
  return API_BASE + (url.charAt(0) === '/' ? url : '/' + url);
}

function apiFetch(path, options) {
  options = options || {};
  var headers = options.headers || {};
  var token = getToken();

  if (token) {
    headers['X-Auth-Token'] = token;
  }

  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  return fetch(API_BASE + path, {
    method: options.method || 'GET',
    headers: headers,
    body: options.body
  }).then(function (response) {
    return response.json().catch(function () {
      return {};
    }).then(function (data) {
      return { ok: response.ok, status: response.status, data: data };
    });
  });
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

// Сообщение в ленте
function createMessage(text) {
  var message = document.createElement('div');
  message.className = 'feed-message';
  message.textContent = text;
  return message;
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
    hideFieldError('username-field', 'username-error');
    hideFieldError('password-field', 'password-error');

    var username = getById('username').value.trim();
    var password = getById('password').value;
    var valid = true;

    // ФЛК: поле не может быть пустым
    if (!username) {
      showFieldError('username-field', 'username-error', 'Поле не может быть пустым');
      valid = false;
    } else {
      // ФЛК: только латиница и цифры
      if (!/^[a-zA-Z0-9]+$/.test(username)) {
        showFieldError('username-field', 'username-error', 'Неправильный логин. Может состоять только из латинских букв и цифр, без спецсимволов');
        valid = false;
      }

      // ФЛК: от 3 до 20 символов
      if (username.length < 3 || username.length > 20) {
        showFieldError('username-field', 'username-error', 'Неправильный логин. Может быть не менее 3 и не более 20 символов');
        valid = false;
      }
    }

    if (!password) {
      showFieldError('password-field', 'password-error', 'Поле не может быть пустым');
      valid = false;
    }

    if (!valid) return;

    apiFetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    }).then(function (result) {
      if (result.status === 401) {
        showFormError('Проверьте логин и пароль');
        return;
      }

      if (!result.ok) {
        showFormError('Ошибка. Попробуйте еще раз позже');
        return;
      }

      if (!result.data || !result.data.token) {
        showFormError('Ошибка. Попробуйте еще раз позже');
        return;
      }

      localStorage.setItem('tt_token', result.data.token);
      localStorage.setItem('tt_username', result.data.username);
      window.location.href = 'posts.html';
    }).catch(function () {
      showFormError('Ошибка. Попробуйте еще раз позже');
    });
  });
}

// ---------------------------------------------------------------------------
// Страница регистрации (registration.html)
// ---------------------------------------------------------------------------

var registeredCredentials = null;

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

  // Login: только латиница и цифры
  if (username && !/^[a-zA-Z0-9]+$/.test(username)) {
    showFieldError('username-field', 'username-error', 'Неправильный логин. Может состоять только из латинских букв и цифр, без спецсимволов');
    valid = false;
  }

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

  return valid;
}

function showRegistrationErrors(data) {
  if (data && data.error === 'validation unsuccessful' && Array.isArray(data.message)) {
    data.message.forEach(function (item) {
      if (item.path && getById(item.path + '-field')) {
        showFieldError(item.path + '-field', item.path + '-error', item.message);
      } else if (item.message) {
        showFormError(item.message);
      }
    });
    return;
  }

  if (data && data.message) {
    showFormError(data.message);
  } else {
    showFormError('Ошибка. Попробуйте еще раз позже');
  }
}

function initRegistrationPage() {
  var form = getById('registration-form');
  if (!form) return;

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    showFormError('');
    registeredCredentials = null;

    if (!validateRegistration()) return;

    var username = getById('username').value.trim();
    var password = getById('password').value;
    var formData = new FormData(form);

    apiFetch('/registration', {
      method: 'POST',
      body: formData
    }).then(function (result) {
      if (!result.ok) {
        if (result.status === 400) {
          showRegistrationErrors(result.data);
        } else {
          showFormError('Ошибка. Попробуйте еще раз позже');
        }
        return;
      }

      registeredCredentials = { username: username, password: password };
      showCredentials(true);
    }).catch(function () {
      showFormError('Ошибка. Попробуйте еще раз позже');
    });
  });

  // Ключик: показать/скрыть креды
  getById('show-credentials').addEventListener('click', function () {
    showCredentials(false);
  });
}

function showCredentials(forceShow) {
  var login = registeredCredentials ? registeredCredentials.username : getById('username').value.trim();
  var password = registeredCredentials ? registeredCredentials.password : getById('password').value;
  var block = getById('credentials');

  getById('credentials-login').textContent = login || '(не указан)';
  getById('credentials-password').textContent = password || '(не указан)';

  if (forceShow === true) {
    block.classList.add('show');
  } else {
    block.classList.toggle('show');
  }
}

// ---------------------------------------------------------------------------
// Лента постов (posts.html)
// ---------------------------------------------------------------------------

function renderPostCards(posts) {
  var grid = getById('posts-grid');
  grid.innerHTML = '';

  if (!posts.length) {
    grid.appendChild(createMessage('Постов пока нет'));
    return;
  }

  posts.forEach(function (post) {
    var card = document.createElement('article');
    card.className = 'post-card';
    card.title = post.title;

    var imageUrl = resolveImageUrl(post.mainImage);
    var media;
    if (imageUrl) {
      media = document.createElement('img');
      media.className = 'post-card-img';
      media.src = imageUrl;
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
      window.location.href = 'post.html?id=' + encodeURIComponent(post.id);
    });

    grid.appendChild(card);
  });
}

function initPostsPage() {
  var grid = getById('posts-grid');
  if (!grid) return;
  if (!requireAuth()) return;

  grid.innerHTML = '';
  grid.appendChild(createMessage('Загрузка...'));

  apiFetch('/posts').then(function (result) {
    if (result.status === 403) {
      clearAuth();
      redirectToLogin();
      return;
    }

    if (!result.ok || !Array.isArray(result.data)) {
      grid.innerHTML = '';
      grid.appendChild(createMessage('Не удалось загрузить ленту. Попробуйте позже.'));
      return;
    }

    var posts = result.data.slice().sort(function (a, b) {
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    renderPostCards(posts);
  }).catch(function () {
    grid.innerHTML = '';
    grid.appendChild(createMessage('Ошибка. Попробуйте еще раз позже'));
  });
}

// ---------------------------------------------------------------------------
// Страница поста (post.html)
// ---------------------------------------------------------------------------

function renderPostView(post) {
  var view = getById('post-view');
  view.innerHTML = '';

  var date = document.createElement('p');
  date.className = 'post-date';
  date.textContent = 'Опубликовано: ' + formatDate(post.createdAt);

  var title = document.createElement('h1');
  title.textContent = post.title;

  var imageUrl = resolveImageUrl(post.mainImage);
  var media;
  if (imageUrl) {
    media = document.createElement('img');
    media.src = imageUrl;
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

function initPostPage() {
  var view = getById('post-view');
  if (!view) return;
  if (!requireAuth()) return;

  var id = parseInt(new URLSearchParams(window.location.search).get('id'), 10);
  view.innerHTML = '';

  if (!id || isNaN(id)) {
    var notFound = document.createElement('p');
    notFound.className = 'post-error';
    notFound.textContent = 'Такого поста не существует';
    view.appendChild(notFound);
    return;
  }

  view.appendChild(createMessage('Загрузка...'));

  apiFetch('/posts/' + id).then(function (result) {
    if (result.status === 403) {
      clearAuth();
      redirectToLogin();
      return;
    }

    if (result.status === 404) {
      view.innerHTML = '';
      var notFound = document.createElement('p');
      notFound.className = 'post-error';
      notFound.textContent = 'Такого поста не существует';
      view.appendChild(notFound);
      return;
    }

    if (!result.ok) {
      view.innerHTML = '';
      var error = document.createElement('p');
      error.className = 'post-error';
      error.textContent = 'Ошибка. Попробуйте еще раз позже';
      view.appendChild(error);
      return;
    }

    document.title = result.data.title + ' — TopTest';
    renderPostView(result.data);
  }).catch(function () {
    view.innerHTML = '';
    var error = document.createElement('p');
    error.className = 'post-error';
    error.textContent = 'Ошибка. Попробуйте еще раз позже';
    view.appendChild(error);
  });
}

// ---------------------------------------------------------------------------
// Создание поста (create_post.html)
// ---------------------------------------------------------------------------

var MAX_TITLE = 40;
var MAX_DESCRIPTION = 100;
var MAX_CONTENT = 1000;
var MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2Mb
var ALLOWED_EXT = ['jpg', 'jpeg', 'png'];
var selectedImage = null;

function bindCounter(inputId, counterId, max, message) {
  var input = getById(inputId);
  var counter = getById(counterId);
  var err = getById(inputId + '-error');

  // Вставка из буфера обрезается до лимита
  input.addEventListener('paste', function (event) {
    event.preventDefault();
    var text = (event.clipboardData || window.clipboardData).getData('text');
    var tooLong = text.length > max;
    input.value = text.slice(0, max);
    input.dispatchEvent(new Event('input'));
    if (tooLong) {
      err.textContent = message;
    }
  });

  input.addEventListener('input', function () {
    counter.textContent = input.value.length + ' / ' + max;
    if (input.value.length > max) {
      err.textContent = message;
    } else if (err.textContent === message) {
      err.textContent = '';
    }
  });
}

function clearImagePreview() {
  var preview = getById('dropzone-preview');
  if (preview) {
    preview.src = '';
    preview.style.display = 'none';
  }
}

function handleImageFile(file) {
  var err = getById('image-error');
  err.textContent = '';

  if (!file) {
    selectedImage = null;
    clearImagePreview();
    return false;
  }

  var ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ALLOWED_EXT.indexOf(ext) === -1) {
    selectedImage = null;
    clearImagePreview();
    err.textContent = 'Только jpg, jpeg, png';
    return false;
  }

  if (file.size > MAX_IMAGE_SIZE) {
    selectedImage = null;
    clearImagePreview();
    err.textContent = 'Максимальный размер 2Mb';
    return false;
  }

  selectedImage = file;
  var reader = new FileReader();
  reader.onload = function (event) {
    var preview = getById('dropzone-preview');
    preview.src = event.target.result;
    preview.style.display = 'block';
  };
  reader.readAsDataURL(file);
  return true;
}

function showCreatePostError(message) {
  var text = message || 'Ошибка. Попробуйте еще раз позже';

  if (text === '40 символов максимум') {
    showFieldError('title-field', 'title-error', text);
  } else if (text === '100 символов максимум') {
    showFieldError('description-field', 'description-error', text);
  } else if (text === '1000 символов максимум') {
    showFieldError('content-field', 'content-error', text);
  } else if (text === 'Только jpg, jpeg, png' || text === 'Максимальный размер 2Mb') {
    getById('image-error').textContent = text;
  } else {
    showFormError(text);
  }
}

function initCreatePostPage() {
  var form = getById('create-post-form');
  if (!form) return;
  if (!requireAuth()) return;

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
    if (!handleImageFile(imageInput.files[0])) {
      imageInput.value = '';
    }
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
    hideFieldError('title-field', 'title-error');
    hideFieldError('description-field', 'description-error');
    hideFieldError('content-field', 'content-error');

    var title = getById('title').value.trim();
    var description = getById('description').value.trim();
    var content = getById('content').value.trim();

    // Пост не может быть пустым
    if (!title || !description || !content) {
      showFormError('Невозможно создать пустой пост');
      return;
    }

    if (title.length > MAX_TITLE) {
      showFieldError('title-field', 'title-error', '40 символов максимум');
      return;
    }

    if (description.length > MAX_DESCRIPTION) {
      showFieldError('description-field', 'description-error', '100 символов максимум');
      return;
    }

    if (content.length > MAX_CONTENT) {
      showFieldError('content-field', 'content-error', '1000 символов максимум');
      return;
    }

    var formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('content', content);

    if (selectedImage) {
      formData.append('image', selectedImage, selectedImage.name);
    }

    apiFetch('/createPost', {
      method: 'POST',
      body: formData
    }).then(function (result) {
      if (result.status === 403) {
        clearAuth();
        redirectToLogin();
        return;
      }

      if (!result.ok) {
        if (result.status === 400) {
          showCreatePostError(result.data && result.data.message);
        } else {
          showFormError('Ошибка. Попробуйте еще раз позже');
        }
        return;
      }

      if (!result.data || !result.data.item || !result.data.item.id) {
        showFormError('Ошибка. Попробуйте еще раз позже');
        return;
      }

      window.location.href = 'post.html?id=' + encodeURIComponent(result.data.item.id);
    }).catch(function () {
      showFormError('Ошибка. Попробуйте еще раз позже');
    });
  });
}

// ---------------------------------------------------------------------------
// Инициализация в зависимости от страницы
// ---------------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', function () {
  initLoginPage();
  initRegistrationPage();
  initPostsPage();
  initPostPage();
  initCreatePostPage();
});
