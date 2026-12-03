CREATE TABLE IF NOT EXISTS accounts (
 id uuid PRIMARY KEY,
 username text UNIQUE,
 password_hash text,
 display_name text,
 email text,
 avatar_url text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS profiles (
 id uuid PRIMARY KEY,
 local_id text UNIQUE NOT NULL,
 account_id uuid REFERENCES accounts(id),
 nickname text NOT NULL CHECK (length(nickname) BETWEEN 1 AND 40),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY,
 profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS analysis_history (
 id uuid PRIMARY KEY,
 profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
 feminine_percentage numeric(5,2) NOT NULL CHECK (feminine_percentage BETWEEN 0 AND 100),
 masculine_percentage numeric(5,2) NOT NULL CHECK (masculine_percentage BETWEEN 0 AND 100),
 success boolean NOT NULL DEFAULT true,
 error_message text,
 description text,
 result_image text,
 user_agent text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS history_profile_date ON analysis_history(profile_id,created_at DESC);
CREATE OR REPLACE VIEW user_stats AS SELECT profile_id, count(*) AS total_analisis,
 round(avg(feminine_percentage),2) AS fem_promedio, round(avg(masculine_percentage),2) AS masc_promedio,
 max(feminine_percentage) AS fem_maximo, min(feminine_percentage) AS fem_minimo, max(created_at) AS ultimo_analisis
 FROM analysis_history WHERE success GROUP BY profile_id;
