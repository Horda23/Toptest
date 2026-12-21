-- TopTest: инициализация базы данных PostgreSQL

CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    username      VARCHAR(20) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name    VARCHAR(20) NOT NULL,
    last_name     VARCHAR(20) NOT NULL,
    phone         VARCHAR(12) UNIQUE NOT NULL,
    birth_day     DATE NOT NULL,
    avatar_url    VARCHAR(255),
    status        VARCHAR(20) DEFAULT 'active',
    created_at    TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS images (
    id         SERIAL PRIMARY KEY,
    cdn_url    VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS posts (
    id            SERIAL PRIMARY KEY,
    author_id     INT REFERENCES users(id) ON DELETE CASCADE,
    main_image_id INT REFERENCES images(id),
    title         VARCHAR(40) NOT NULL,
    description   VARCHAR(100) NOT NULL,
    content       VARCHAR(1000) NOT NULL,
    created_at    TIMESTAMP DEFAULT NOW()
);
