CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS user_profile (
    username        VARCHAR(30) PRIMARY KEY,
    first_name      VARCHAR(50) NOT NULL,
    last_name       VARCHAR(50) NOT NULL,
    password_hash   TEXT NOT NULL,
    date_of_birth   DATE NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_post (
    post_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username            VARCHAR(30) NOT NULL
                        REFERENCES user_profile(username) ON DELETE CASCADE,
    text_content        TEXT NOT NULL,
    created_timestamp   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    modified_timestamp  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS post_comment (
    comment_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id         UUID NOT NULL
                    REFERENCES user_post(post_id) ON DELETE CASCADE,
    username        VARCHAR(30) NOT NULL
                    REFERENCES user_profile(username) ON DELETE CASCADE,
    text_content    TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS post_like (
    like_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id     UUID NOT NULL
                REFERENCES user_post(post_id) ON DELETE CASCADE,
    username    VARCHAR(30) NOT NULL
                REFERENCES user_profile(username) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_post_like UNIQUE (post_id, username)
);

CREATE TABLE IF NOT EXISTS friendship (
    user_1      VARCHAR(30) NOT NULL
                REFERENCES user_profile(username) ON DELETE CASCADE,
    user_2      VARCHAR(30) NOT NULL
                REFERENCES user_profile(username) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_1, user_2),
    CONSTRAINT chk_no_self_friend CHECK (user_1 < user_2)
);

CREATE TABLE IF NOT EXISTS user_email (
    username    VARCHAR(30) NOT NULL
                REFERENCES user_profile(username) ON DELETE CASCADE,
    email       VARCHAR(255) NOT NULL UNIQUE,
    PRIMARY KEY (username, email)
);

CREATE TABLE IF NOT EXISTS user_contact (
    username        VARCHAR(30) NOT NULL
                    REFERENCES user_profile(username) ON DELETE CASCADE,
    contact_number  VARCHAR(20) NOT NULL,
    PRIMARY KEY (username, contact_number)
);

CREATE TABLE IF NOT EXISTS post_image (
    image_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id     UUID NOT NULL
                REFERENCES user_post(post_id) ON DELETE CASCADE,
    image_url   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS post_video (
    video_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id     UUID NOT NULL
                REFERENCES user_post(post_id) ON DELETE CASCADE,
    video_url   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_post_feed
    ON user_post (created_timestamp DESC, post_id DESC);

CREATE INDEX IF NOT EXISTS idx_user_post_author_feed
    ON user_post (username, created_timestamp DESC, post_id DESC);

CREATE INDEX IF NOT EXISTS idx_post_comment_post
    ON post_comment (post_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_post_image_post ON post_image (post_id);
CREATE INDEX IF NOT EXISTS idx_post_video_post ON post_video (post_id);
CREATE INDEX IF NOT EXISTS idx_friendship_user2 ON friendship (user_2);
