CREATE TABLE sessions(k TEXT PRIMARY KEY, v INTEGER NOT NULL, data TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX sessions_expiry ON sessions(expires);
