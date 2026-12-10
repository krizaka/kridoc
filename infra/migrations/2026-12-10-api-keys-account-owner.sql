-- An API key belongs to an account (krizaka-internal#6295): the account sees, names and revokes its keys on `/account/keys`.
-- Until now a key's owner was its storage client. The client stays the tenant a key opens, and now has an owning account; a key's
-- `owner_id` is that account. Existing clients and their keys go to the bootstrap admin account (the oldest administrator).
ALTER TABLE storage_client ADD COLUMN account_id uuid REFERENCES account (id) ON DELETE RESTRICT;
CREATE INDEX storage_client_account_idx ON storage_client (account_id, created_at DESC) WHERE account_id IS NOT NULL;

UPDATE storage_client
   SET account_id = (SELECT id FROM account WHERE role = 'ADMIN' ORDER BY created_at, id LIMIT 1)
 WHERE account_id IS NULL;

ALTER TABLE api_keys DROP CONSTRAINT api_keys_owner_id_fkey;
-- A key with no administrator to take it fails here (owner_id is NOT NULL): the migration stops instead of orphaning a key.
UPDATE api_keys k SET owner_id = c.account_id FROM storage_client c WHERE c.id = k.owner_id;
ALTER TABLE api_keys ADD CONSTRAINT api_keys_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES account (id) ON DELETE CASCADE;
