-- The personal folder tree (krizaka-internal#8592, slice of #8555): each account keeps its own tree of folders, and a document may sit
-- in one. The database holds the rules a store cannot forget: one account per tree (composite foreign keys), no node under itself.
-- The loop and the depth rules need a walk of the tree: they are the store's (lib/db/folder-store.ts), under a lock per account.
-- Never edited once applied: a change is a new dated file.
CREATE TABLE folder (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    uuid        NOT NULL REFERENCES account (id) ON DELETE CASCADE,
  parent_id   uuid,
  name        text        NOT NULL CHECK (name = btrim(name) AND length(name) BETWEEN 1 AND 200),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT folder_owner_id_key UNIQUE (owner_id, id),
  CONSTRAINT folder_not_own_parent CHECK (parent_id IS DISTINCT FROM id),
  -- A folder sits under a folder of the same account: with the owner in the key, another account's folder cannot be a parent.
  CONSTRAINT folder_parent_fk FOREIGN KEY (owner_id, parent_id) REFERENCES folder (owner_id, id)
);

-- The one read of the tree: the children of a folder (or of the root), by name.
CREATE INDEX folder_children_idx ON folder (owner_id, parent_id, lower(name), id);

-- Empty `folder_id` means the root: every document that exists stays there, untouched.
ALTER TABLE document ADD COLUMN folder_id uuid;
ALTER TABLE document
  ADD CONSTRAINT document_folder_fk FOREIGN KEY (owner_id, folder_id) REFERENCES folder (owner_id, id);

CREATE INDEX document_folder_created_idx ON document (owner_id, folder_id, created_at DESC, id);
