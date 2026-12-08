-- Initial schema: documents and their searchable chunks, admin accounts,
-- sessions, invites and reader feedback.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE users (
    id               bigserial PRIMARY KEY,
    email            text NOT NULL,
    name             text NOT NULL,
    password_hash    text,                      -- null until an invite is accepted
    role             text NOT NULL CHECK (role IN ('admin', 'editor', 'reviewer')),
    status           text NOT NULL DEFAULT 'invited' CHECK (status IN ('active', 'invited', 'deactivated')),
    review_languages text[] NOT NULL DEFAULT '{}',
    created_at       timestamptz NOT NULL DEFAULT now(),
    last_login_at    timestamptz
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));

-- Login tokens. Only a SHA-256 hash of each token is stored.
CREATE TABLE sessions (
    token_hash text PRIMARY KEY,
    user_id    bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE invites (
    token_hash text PRIMARY KEY,
    user_id    bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_by bigint REFERENCES users (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);

CREATE TABLE documents (
    id                 bigserial PRIMARY KEY,
    slug               text NOT NULL UNIQUE,
    title              text NOT NULL,
    institution        text NOT NULL,
    legal_status       text NOT NULL CHECK (legal_status IN ('law', 'regulation', 'policy', 'guideline', 'proposal', 'explanatory')),
    publication_date   date,
    effective_date     date,
    version            text,
    original_languages text[] NOT NULL DEFAULT '{}',
    source_url         text,
    is_current         boolean NOT NULL DEFAULT true,
    superseded_by      bigint REFERENCES documents (id) ON DELETE SET NULL,
    source_file        text NOT NULL,
    page_count         integer,
    status             text NOT NULL DEFAULT 'uploaded'
                       CHECK (status IN ('uploaded', 'extracting', 'chunking', 'embedding', 'ready', 'failed')),
    failure_reason     text,
    uploaded_by        bigint REFERENCES users (id) ON DELETE SET NULL,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE chunks (
    id          bigserial PRIMARY KEY,
    document_id bigint NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
    chunk_index integer NOT NULL,
    language    text NOT NULL,
    page_start  integer NOT NULL,
    page_end    integer NOT NULL,
    word_count  integer NOT NULL,
    text        text NOT NULL,
    embedding   vector(768) NOT NULL,
    UNIQUE (document_id, chunk_index)
);
CREATE INDEX chunks_embedding_idx ON chunks USING hnsw (embedding vector_cosine_ops);

CREATE TABLE feedback (
    id          bigserial PRIMARY KEY,
    kind        text NOT NULL CHECK (kind IN ('helpful', 'not_helpful', 'report')),
    reason      text CHECK (reason IN ('wrong', 'outdated', 'unsupported')),
    question    text NOT NULL,
    answer_text text NOT NULL,
    language    text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);
