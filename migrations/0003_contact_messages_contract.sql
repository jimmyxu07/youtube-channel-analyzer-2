-- shipsite_contact_messages moves to the platform contract shape: a "msg_" +
-- hex id, the page the message was sent from, and the payload JSON (name,
-- email, message) the owner's Studio inbox reads. Existing rows are carried
-- over as contract-shaped payloads.
CREATE TABLE shipsite_contact_messages_v2 (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
INSERT INTO shipsite_contact_messages_v2 (id, path, payload, created_at)
SELECT 'msg_' || printf('%016x', rowid), '/contact/',
       json_object('email', email, 'message', message), created_at
FROM shipsite_contact_messages;
DROP TABLE shipsite_contact_messages;
ALTER TABLE shipsite_contact_messages_v2 RENAME TO shipsite_contact_messages;
