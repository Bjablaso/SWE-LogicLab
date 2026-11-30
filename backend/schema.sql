CREATE TABLE IF NOT EXISTS users (
    user_id SERIAL PRIMARY KEY
);

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS email VARCHAR(255) UNIQUE,
    ADD COLUMN IF NOT EXISTS display_name VARCHAR(100),
    ADD COLUMN IF NOT EXISTS password_hash TEXT,
    ADD COLUMN IF NOT EXISTS role VARCHAR(30) DEFAULT 'student',
    ADD COLUMN IF NOT EXISTS auth_id VARCHAR(255) UNIQUE,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE IF NOT EXISTS students (
    user_id INTEGER PRIMARY KEY REFERENCES users (user_id)
);

CREATE TABLE IF NOT EXISTS categories (
    category_id SERIAL PRIMARY KEY,
    category_name VARCHAR NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS interests (
    interest_id SERIAL PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES categories (category_id),
    interest_name VARCHAR NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS student_interests (
    student_id INTEGER NOT NULL REFERENCES students (user_id),
    interest_id INTEGER NOT NULL REFERENCES interests (interest_id),
    score DOUBLE PRECISION NOT NULL DEFAULT 0,
    PRIMARY KEY (student_id, interest_id)
);

CREATE TABLE IF NOT EXISTS events (
    event_id SERIAL PRIMARY KEY,
    organizer_id INTEGER REFERENCES users (user_id),
    category_id INTEGER NOT NULL REFERENCES categories (category_id),
    title VARCHAR NOT NULL,
    description VARCHAR NOT NULL,
    start_datetime TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    end_datetime TIMESTAMP WITHOUT TIME ZONE,
    location VARCHAR,
    capacity INTEGER,
    status VARCHAR NOT NULL DEFAULT 'active'
);

-- Columns added after the first release; ALTER keeps existing databases in step.
ALTER TABLE events
    ADD COLUMN IF NOT EXISTS photo_url TEXT,
    ADD COLUMN IF NOT EXISTS source VARCHAR DEFAULT 'LogicLab',
    ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS event_interests (
    event_id INTEGER NOT NULL REFERENCES events (event_id),
    interest_id INTEGER NOT NULL REFERENCES interests (interest_id),
    PRIMARY KEY (event_id, interest_id)
);

CREATE TABLE IF NOT EXISTS searches (
    search_id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students (user_id),
    keyword VARCHAR,
    searched_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_views (
    student_id INTEGER NOT NULL REFERENCES students (user_id),
    event_id INTEGER NOT NULL REFERENCES events (event_id),
    view_count INTEGER NOT NULL DEFAULT 1,
    last_viewed_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (student_id, event_id)
);

CREATE TABLE IF NOT EXISTS recommendations (
    student_id INTEGER NOT NULL REFERENCES students (user_id),
    event_id INTEGER NOT NULL REFERENCES events (event_id),
    relevance_score DOUBLE PRECISION NOT NULL,
    generated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reason VARCHAR,
    PRIMARY KEY (student_id, event_id)
);

CREATE TABLE IF NOT EXISTS saved_events (
    student_id INTEGER NOT NULL REFERENCES students (user_id),
    event_id INTEGER NOT NULL REFERENCES events (event_id),
    saved_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (student_id, event_id)
);

CREATE TABLE IF NOT EXISTS rsvps (
    rsvp_id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students (user_id),
    event_id INTEGER NOT NULL REFERENCES events (event_id),
    status VARCHAR NOT NULL DEFAULT 'active',
    attended BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Reference data the app needs in every database (filter lists, interest tagging).
-- Safe to run twice: rows that already exist are skipped.
INSERT INTO categories (category_name)
VALUES
    ('Technology'), ('Career'), ('Sports'), ('Arts'), ('Academic'), ('Wellness'),
    ('Student Life')
ON CONFLICT (category_name) DO NOTHING;

INSERT INTO interests (category_id, interest_name)
SELECT categories.category_id, sample.interest_name
FROM (
    VALUES
        ('Technology', 'Cybersecurity'),
        ('Technology', 'Cloud'),
        ('Career', 'Career'),
        ('Sports', 'Sports'),
        ('Technology', 'AI'),
        ('Technology', 'Programming'),
        ('Career', 'Networking'),
        ('Career', 'Internship'),
        ('Sports', 'Fitness'),
        ('Arts', 'Music'),
        ('Arts', 'Theatre'),
        ('Arts', 'Dance'),
        ('Arts', 'Film'),
        ('Arts', 'Art'),
        ('Academic', 'Research'),
        ('Academic', 'Lecture'),
        ('Academic', 'Study Abroad'),
        ('Academic', 'Tutoring'),
        ('Sports', 'Basketball'),
        ('Sports', 'Football'),
        ('Sports', 'Soccer'),
        ('Wellness', 'Mental Health'),
        ('Wellness', 'Yoga'),
        ('Student Life', 'Volunteering'),
        ('Student Life', 'Club')
) AS sample(category_name, interest_name)
JOIN categories ON categories.category_name = sample.category_name
ON CONFLICT (interest_name) DO NOTHING;
