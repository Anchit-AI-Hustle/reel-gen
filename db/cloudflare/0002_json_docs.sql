-- Durable JSON document store (workspace state, accounts, drive connections).
-- Replaces the file-backed store, which cannot persist on Cloudflare Workers.
CREATE TABLE IF NOT EXISTS json_docs (
  key TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_json_docs_updated_at ON json_docs (updated_at);
