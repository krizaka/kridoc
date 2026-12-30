# Kridoc's data model: organisations, rights, sharing

Status: **design, approved** (krizaka-internal#3903, the founder's five decisions of 2026-12-11; written into the repository by
krizaka-internal#6455). Nothing below is built yet unless a line says so. The first design note (`kridoc-3903-design.md`) was lost
in a scratch cleanup on 2026-12-10; this file is its rewrite from the summary posted on #3903 and the code of `main`, and it is now
the reference. The slices that build it are in § 11, in order.

## Résumé (français)

1. **Le modèle.** Un locataire (l'installation d'une app, inchangé) contient des **organisations** (`personal` ou `team`). Une
   organisation a des **membres** avec un rôle et des **groupes** ; elle contient des **espaces**, puis un arbre de **dossiers** (un
   dossier peut être un **dossier client** typé), puis des **documents**, leurs **versions** et les **dérivés** de chaque version.
2. **Les documents appartiennent à l'organisation**, pas à la personne qui les dépose. Une personne peut être membre de plusieurs
   organisations. Il n'y a pas de compte Krizaka commun : chaque produit garde ses utilisateurs.
3. **Les rôles sont des données** : `owner`, `admin`, `member`, `guest`, `auditor`. Les invités et les auditeurs expirent toujours.
4. **Les droits sur l'arbre** : `view` < `contribute` < `edit` < `manage`, donnés à une personne, à un groupe ou à tous les membres,
   hérités vers le bas ; le plus haut l'emporte. Pas de refus explicite : un dossier **restreint** coupe l'héritage.
5. **Les admins voient tout sauf les dossiers restreints** ; ils n'y entrent que par un accès d'urgence audité, qui expire et prévient
   les gestionnaires du dossier (décision 1).
6. **Partage externe (K2)** : un lien vise un seul nœud, expire toujours, a un mot de passe facultatif et un téléchargement permis ou
   non ; chaque usage est vérifié contre la politique **actuelle** de l'organisation. Un lien de dépôt permet à un client de déposer
   sans rien voir d'autre que ses propres reçus. Option : destinataire identifié par un code envoyé par courriel (décision 2).
7. **Le moteur de droits** est PostgreSQL, dans la base de Kridoc, derrière un port `AccessPolicy`. OpenFGA et SpiceDB ne sont pas
   adoptés ; les déclencheurs pour revoir ce choix sont écrits (§ 6.4).
8. **Les dérivés** (aperçu, PDF/A, OCR, texte extrait) appartiennent à une version et n'ont pas de droits propres. Une version qui
   n'est pas `clean` n'est servie à personne. La recherche plein texte passe toujours par le filtre des droits et est **éteinte par
   défaut** par organisation, car ses lexèmes sont lisibles dans la base (décision 4).
9. **Conservation** : le partage ne change jamais la conservation ; une mise sous garde légale bloque toute purge et tout
   effacement. Chaque organisation a sa propre clé (KEK) ; fermer l'organisation la détruit. Une KEK par dossier client à K2
   (décision 3).
10. **Migration** : chaque compte devient une organisation personnelle qui reprend son trousseau `account-<id>` ; chaque document
    devient sa version 1 avec sa clé d'objet actuelle. Aucun octet ne bouge, rien n'est rechiffré. L'API de stockage v1 et Verikora
    ne changent pas.
11. **Lectures juridiques** : elles vont à l'avocat (krizaka-internal#3231, décision 5).

## 1. The five decisions approved by the founder

Approved on **2026-12-11** (06:20Z), exact words « oui pour les 5 », recorded on krizaka-internal#3903.

| #   | Decision                                                                                                                                   | Where it lands |
| :-- | :----------------------------------------------------------------------------------------------------------------------------------------- | :------------- |
| 1   | Admins see everything except restricted folders; they enter one only by an audited, expiring break-glass grant that notifies its managers. | § 4.4, § 4.5   |
| 2   | An identified recipient (a code sent by e-mail) is an option of external sharing.                                                          | § 5.3          |
| 3   | One KEK per dossier at K2.                                                                                                                 | § 8.3          |
| 4   | Search lexemes are readable in the database; full-text search is off by default, per organisation.                                         | § 7.3          |
| 5   | Legal readings go to the lawyer (krizaka-internal#3231).                                                                                   | § 12           |

## 2. Constraints

- **Each product owns its users** (no Krizaka account, krizaka-internal#2091). A person is the app's opaque subject inside one
  tenant: for Kridoc's own web app, a row of `account` (`infra/migrations/2026-11-16-accounts-sessions.sql`).
- **A person may belong to several organisations**; every request acts inside one of them (the one the person picked).
- **Data in Canada** (Law 25); the bucket and the database stay where `docs/design/storage-service.md` puts them.
- **Our libraries first**: `@krizaka/auth` (roles and invitations), `@krizaka/db` (transactions), `@krizaka/storage` (vault,
  tenant stores), `@krizaka/audit`, `@krizaka/settings`. What they lack is filed in krizaka-ts first (§ 10).

## 3. The entities

```mermaid
erDiagram
  ORGANISATION ||--o{ ORGANISATION_MEMBER : has
  ORGANISATION ||--o{ MEMBER_GROUP : has
  MEMBER_GROUP ||--o{ GROUP_MEMBER : has
  ORGANISATION ||--o{ SPACE : holds
  SPACE ||--o{ FOLDER : "tree of"
  FOLDER ||--o{ FOLDER : parent
  FOLDER ||--o{ DOCUMENT : holds
  DOCUMENT ||--o{ DOCUMENT_VERSION : "versions"
  DOCUMENT_VERSION ||--o{ DERIVATIVE : "outputs"
  ORGANISATION ||--o{ NODE_GRANT : "grants on its nodes"
  ORGANISATION ||--o{ SHARE_LINK : "links on its nodes"
  SHARE_LINK ||--o{ DROP_RECEIPT : "receipts"
  ORGANISATION ||--o{ LEGAL_HOLD : "holds"
  ACCOUNT ||--o{ ORGANISATION_MEMBER : "is"
```

| Entity                  | What it is                                                                                                                                                                                                                                                            |
| :---------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **tenant**              | An app installation in one environment (`kridoc-prod` for Kridoc's own web app, `verikora-prod` for a product). Unchanged: it comes from the environment or from a product's key, never from a request. Product tenants (`storage_client`) are **not** organisations. |
| **organisation**        | `personal` (one person, made for every account) or `team` (a firm). It owns the documents, has its own key (`vault_tenant`: `account-<id>` for a migrated personal one, `org-<id>` for a new one), a status (`active`, `closing`, `closed`) and its policy.           |
| **organisation_member** | A person in an organisation with one role (§ 4.1), who invited them, since when, and `expires_at` (required for `guest` and `auditor`).                                                                                                                               |
| **member_group**        | A named set of members of one organisation (« Accueil », « Comptabilité »). Flat: a group never contains a group (a revisit trigger, § 6.4).                                                                                                                          |
| **space**               | A top-level area of an organisation (« Immeubles », « RH »). A personal organisation has one.                                                                                                                                                                         |
| **folder**              | A node of a space's tree; `kind` is `folder` or `dossier` (a typed unit of work, a lease, a client file); `restricted` cuts inheritance (§ 4.4).                                                                                                                      |
| **document**            | A named document in one folder, owned by its organisation; its retention class; who added it. Its bytes are in its versions.                                                                                                                                          |
| **document_version**    | One immutable upload: its object key in the organisation's store, media type, size, digest, scan status, who and when.                                                                                                                                                |
| **derivative**          | A processor output of one version (`preview`, `pdfa`, `ocr_text`, `extracted_text`), sealed in the same store. No rights of its own (§ 7).                                                                                                                            |
| **node_grant**          | A level on a node (space, folder or document) for a principal (a member, a group, all members), with who granted it, when, and an optional expiry; `kind` is `normal` or `break_glass` (with its reason).                                                             |
| **share_link**          | An external principal on one node (§ 5): `view` or `drop`, the token's keyed hash, an optional password hash, download on or off, a required expiry, an optional identified recipient.                                                                                |
| **drop_receipt**        | What a drop-link uploader may see again: the receipt of each of their own uploads through that link.                                                                                                                                                                  |
| **legal_hold**          | A hold on a node or a whole organisation: reason, who, placed and released times (§ 8.2).                                                                                                                                                                             |

The organisation's policy (link expiry maximum and default, password required, downloads by default, guest and auditor longest
term, full-text search on or off, break-glass longest term) is a set of `@krizaka/settings` values at the `workspace` scope, keyed by
the organisation's id (the `app_settings` table already has that scope), bounded by installation-wide limits at the `global` scope.

Every change of membership, group, grant, link, hold and policy, and every read of a document, is one `@krizaka/audit` line with the
actor, the organisation and the node, never a title, a token or a key (`apps/web/lib/storage/audit-trail.ts` keeps that rule today).

## 4. Rights

### 4.1 Organisation roles (data, through `@krizaka/auth`)

| Role      | What the role gives on its own                                                                                                        | Term           |
| :-------- | :------------------------------------------------------------------------------------------------------------------------------------ | :------------- |
| `owner`   | `manage` on every node that is not restricted; members, groups, policy, holds, closing the organisation. The last owner cannot leave. | none           |
| `admin`   | `manage` on every node that is not restricted; members (not owners), groups, policy.                                                  | none           |
| `member`  | nothing by itself: what grants to them, their groups or « all members » give.                                                         | none           |
| `guest`   | nothing by itself: only grants made to them by name; « all members » grants never reach a guest.                                      | always expires |
| `auditor` | `view` on every node that is not restricted, and the organisation's audit trail; never a write, never a link.                         | always expires |

The role model is a `defineRoles` model of `@krizaka/auth`; the table it runs over is Kridoc's `organisation_member`, with
`expires_at` (library gap 1, § 10). An expired membership is no membership: every check reads the term.

### 4.2 Node levels

| Level        | Adds                                                                                           |
| :----------- | :--------------------------------------------------------------------------------------------- |
| `view`       | list the node, open a document, download it unless the organisation's policy forbids downloads |
| `contribute` | add a document (a new upload) in a folder                                                      |
| `edit`       | add a version, rename, move inside the space, send to the trash                                |
| `manage`     | grant and revoke on the node, create external links, restrict or unrestrict a folder           |

### 4.3 How a level is computed

The effective level of a person on a node is the **highest** of:

1. the role's own level (§ 4.1), unless the node is in a restricted folder;
2. every live grant on the node or on an ancestor, up to and including the nearest restricted folder, made to the person, to one of
   their groups, or to « all members » (not for a guest).

Grants are only positive: there is no deny. Expired grants and memberships count as none. A node the person cannot `view` does not
exist for them: every refusal of a node they cannot see is « not found » (`404`), never « forbidden », as
`document-service.ts` already answers for another owner's document.

### 4.4 Restricted folders

A folder marked `restricted` cuts inheritance: grants above it and the role levels of `owner`, `admin` and `auditor` stop at its
edge. Inside, only grants made on the folder itself or below count. Whoever restricts a folder must hold `manage` on it and keeps an
explicit `manage` grant on it, so a restricted folder always has a manager.

### 4.5 Break-glass (decision 1)

An `owner` or `admin` enters a restricted folder only by a `break_glass` grant on that folder: a written reason is required, the term
is required and bounded by the policy, the grant is one audit line, and the folder's managers are notified when it is made. It ends at
its term; it can be revoked earlier by the folder's managers.

### 4.6 Lists and search are filtered, never checked after the fact

A list (a folder's children, a search, the recent documents) is one SQL query that keeps only the nodes the person may `view`.
No list is built then filtered in memory, and no count reveals a hidden node.

### 4.7 Worked examples

The examples use an invented property-management firm; people are named by their role only.

**Setup.** A `team` organisation for the firm. Space « Immeubles » with one folder per building and one **dossier** per lease
(« Immeuble 12 / Bail 204 »). Space « RH » with a **restricted** folder « Paie ». Group « Accueil ».

| #   | Who (role)                                                       | Grants                                                                               | Can                                                                                                           | Cannot                                                                                                                                                                                                 |
| :-- | :--------------------------------------------------------------- | :----------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Manager** (`admin`)                                            | none needed                                                                          | `manage` all of « Immeubles » and « RH » except « Paie »: restructure folders, grant, create links.           | Open « Paie »: the manager does not see it is there. To enter, the manager takes a break-glass grant (reason, term), the payroll managers are told.                                                    |
| 2   | **Assistant** (`member`, in « Accueil »)                         | « Accueil »: `contribute` on « Immeubles »; the assistant: `edit` on « Immeuble 12 » | See every building, add documents anywhere in « Immeubles », add versions and rename in « Immeuble 12 » only. | Add a version in another building; create a link (`manage`); see « RH » at all.                                                                                                                        |
| 3   | **Client by drop link**, a tenant of Bail 204 (no account)       | a `drop` link on « Bail 204 » made by the manager: expiry 7 days, password set       | Open the link, give the password, upload files into « Bail 204 », see the receipts of their own uploads.      | List « Bail 204 », open any document in it, see another uploader's receipt; use the link after its expiry or after the policy's maximum is lowered under its age (the same typed error in every case). |
| 4   | **Auditor**, an outside accountant (`auditor`, until 2027-03-31) | none needed                                                                          | `view` every node outside « Paie », read the organisation's audit trail; every read is itself an audit line.  | Upload, edit, create a link; open « Paie »; anything after 2027-03-31 (membership expired).                                                                                                            |

Each row is a test of the `AccessPolicy` contract (slice S6 of § 11; row 3 comes with S11), on the memory adapter and on PostgreSQL.

## 5. External sharing (K2)

### 5.1 A link is a principal

A `share_link` is its own principal on **one** node (a folder, a dossier or a document). Its token is shown once; only its keyed hash
is kept. It never inherits a member's rights and never sees above its node.

### 5.2 Rules

- **Expiry required.** No link without an expiry; its default and maximum are the organisation's policy, bounded by the
  installation's.
- **Password optional**, required when the policy says so. Downloads are on or off per link (default from the policy).
- **Checked against the current policy** on every use: a link made when the maximum was 30 days dies when the policy goes to 7 days
  and it is older; a link whose node is gone, whose maker lost `manage`, or whose organisation is closing is dead.
- **One refusal.** Unknown token, wrong password, expired, revoked, over the policy: the same typed error, the same answer, the same
  timing class; the reason is only in the audit line.
- **Every use is audited**: opened, refused (with the reason), downloaded, uploaded.

### 5.3 Identified recipient (decision 2)

As an option of a link, the maker names a recipient's e-mail address. Opening the link sends a short-lived code to that address; the
code opens the link for that browser session. The address is personal data of the organisation and is kept only as long as the link.

### 5.4 Drop links

A `drop` link lets someone upload into its folder or dossier. The uploader sees only the receipts of their own uploads through that
link (name, size, time, the digest), never a listing. The uploads go through the same intake as every upload (quarantine, size, type,
scan: `apps/web/lib/storage/document-intake.ts`) and become documents of the organisation, added by « the link ».

## 6. Authorization: PostgreSQL behind an `AccessPolicy` port

### 6.1 The choice

Rights are computed **in Kridoc's own PostgreSQL**, behind one port the services call. No other service is added.

```ts
// apps/web/lib/access/access-port.ts (to build, slice S6)
export const NODE_LEVEL = { view: "view", contribute: "contribute", edit: "edit", manage: "manage" } as const;
export type NodeLevel = (typeof NODE_LEVEL)[keyof typeof NODE_LEVEL];

export interface AccessPolicy {
  /** The person's level on the node, or null when they may not even see it. */
  levelOn(actor: Actor, node: NodeRef): Promise<NodeLevel | null>;
  /** @throws AccessError `ACCESS_NOT_FOUND` (cannot view) or `ACCESS_LEVEL_TOO_LOW` (can view, not this) */
  require(actor: Actor, node: NodeRef, level: NodeLevel): Promise<void>;
  /** The children of a folder the person may view, one bounded page, filtered in the query. */
  visibleChildren(actor: Actor, folder: NodeRef, page: Page): Promise<NodePage>;
}
```

The PostgreSQL adapter walks a node's ancestors with one bounded recursive query (the tree depth is an installation setting) and
reads the grants of the person, their groups and « all members » in the same statement. A memory adapter runs the same contract.

### 6.2 Row-level security is a fence, not the rules

Row-level security fences every organisation-scoped table **by tenant and organisation**, as a second wall under the port:

- the runtime role is neither the tables' owner nor `BYPASSRLS` (migrations run as the owner role);
- the tenant and the organisation are **transaction-local** settings (`set_config(…, true)`) set at the start of each transaction
  (library gap 2, § 10);
- a missing setting reads as `NULL` and matches no row: the fence **fails closed**.

The node rules (§ 4) stay in the port's SQL, not in policies, so they are tested as code.

### 6.3 Why not OpenFGA or SpiceDB

OpenFGA (Apache-2.0, a CNCF project) and SpiceDB (Apache-2.0) are Zanzibar-style authorization stores. They are not adopted:

1. **One more service and database to run in Canada**, with its own backups, upgrades and on-call, for one product.
2. **Grants written twice**: in Kridoc's database (the documents, the folders) and in the store (the relations). They drift, and a
   database restore without the same point in the store brings back rights that were revoked, or loses ones that were given.
3. **Filtered lists go through a second call**: OpenFGA's `ListObjects` returns at most 1,000 results within a 3-second deadline by
   default (its server configuration, `openfga.dev` « Configuring OpenFGA »); SpiceDB's `LookupResources` streams them. A folder
   listing or a search would join two systems instead of one query.

### 6.4 Revisit triggers

The choice is revisited, **OpenFGA first**, when one of these happens:

- **cross-tenant sharing**: a node of one installation shared with a person of another;
- **nested groups**: a group that contains groups;
- **a second product** needs the same rights model on its own data;
- the filtered list or the check misses its SLO on real data, after the query is tuned.

## 7. Processor outputs

### 7.1 Derivatives belong to a version

A preview, a PDF/A, an OCR result or an extracted text is a `derivative` of one `document_version`. It has **no rights of its own**:
whoever may open the version may open its derivatives, nobody else. It is sealed in the organisation's store and dies with the
version, the document or the organisation's key.

### 7.2 Only a clean version exists for anyone

A version whose scan status is not `clean` is served to nobody and processed by nothing. That is today's intake rule (nothing is a
document before the scan, `document-intake.ts`) carried to every version.

### 7.3 Search (decision 4)

- Full-text search reads a text index of the versions (PostgreSQL `tsvector`). **Its lexemes are readable words in the database**:
  the founder accepted this, so search is **off by default** per organisation (a policy value) and an organisation turns it on.
- Every search goes through the caller's rights filter (§ 4.6) in the same query; an index row never answers a person who may not
  view its version.
- Crypto-shredding does not reach readable lexemes: closing an organisation or destroying a document **deletes** its index rows in
  the same transaction; a database backup keeps them until that backup expires (to state in the privacy record, krizaka-internal#3720).

## 8. Retention, legal hold and shredding

### 8.1 Retention

A document keeps its retention class whoever it is shared with: a share never shortens or lengthens it. The retention sweep
(`apps/web/lib/storage/retention-sweep.ts`) moves from owners to organisations.

### 8.2 Legal hold

A `legal_hold` on a node or an organisation blocks every purge, every trash expiry and every shred **under it**, including an
erasure request, which is refused with the hold's reason (`HOLD_ACTIVE`). Placing and releasing a hold is an `owner` act, audited.

### 8.3 Keys

- **One KEK per organisation** (`vault_tenant`, through `@krizaka/storage`'s `tenantVault`). Closing an organisation offers an
  export, then shreds its key: its documents, derivatives and links die at once, backups included.
- **One KEK per dossier at K2 (decision 3)**: a dossier gets its own key (`dossier-<id>`) while its objects stay under the
  organisation's prefix, so destroying one dossier makes it unreadable in backups too, without touching the rest. That needs a
  `tenantStore` whose keyring differs from its prefix (library gap 3, § 10).

## 9. Migration from today's model

Today (`main`): `document.owner_id` is an account; bytes are at `t/<installation>/t/account-<accountId>/documents/<documentId>`, sealed
under the keyring `account-<accountId>` with the full key as associated data (`document-vault.ts`, `document-address.ts`).

Expand, then contract (`krizaka-sql`): every step is a new dated migration, each one reversible until the contract.

1. **Personal organisations** (S1): `organisation` and `organisation_member`; one `personal` organisation per account, `owner` role,
   `vault_tenant = 'account-' || account.id`; `document.organisation_id` added, filled, then `NOT NULL`. `owner_id` stays.
2. **Versions** (S2): `document_version`; each document becomes version 1 with `object_key = 'documents/' || id` (its key today), its
   media type and size. The tenant, the prefix and the associated data do not change: **no byte moves, nothing is re-encrypted.**
2b. **The personal tree** (krizaka-internal#8592, done): `folder` (`owner_id` → `account` ON DELETE CASCADE, `parent_id`, `name`, `UNIQUE (owner_id, id)`) and
   `document.folder_id`, both through composite `(owner_id, …)` foreign keys, so a node never sits under another account's folder. No document is moved
   (empty `folder_id` is the root). Loops and depth are the store's rules (`lib/db/folder-store.ts`), held by one advisory lock per account; S1, S2 and S5 build on it.
3. **Spaces and folders** (S5): each personal organisation gets one space and its root folder; every document goes in it.
4. **Services switch** from `owner_id` to the `AccessPolicy` (S6): one request at a time, the same answers for a personal
   organisation as today.
5. **Contract** (a later release, once every reader has moved): drop `document.owner_id` and the columns moved to the version.

Untouched: the storage API v1 (`/api/storage/v1`), its `storage_client` tenants, `api_keys`, and Verikora (krizaka-internal#3638).

## 10. Library gaps (krizaka-ts first)

| #   | Gap                                                               | Evidence on `main` of krizaka-ts                                                                                         |
| :-- | :---------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- |
| 1   | `createRoles` over a configurable member table, with `expires_at` | `packages/auth/src/roles.ts:49,58`: the tables `memberships`, `invitations`, `accounts` are written in the SQL; no term. |
| 2   | A `transaction` with transaction-local settings                   | `packages/db/src/transaction.ts:21`: `BEGIN`, work, `COMMIT`; nothing sets `set_config(…, true)`.                        |
| 3   | A `tenantStore` whose keyring differs from its prefix (K2)        | `packages/storage/src/tenant-vault.ts:226`: the prefix `t/<tenantId>/` and the sealing tenant are the same argument.     |

## 11. The slices, in order

Each slice is one PR; a slice starts only when its blockers are merged. Tickets are linked from krizaka-internal#6455.

| Slice | What                                                                                   | Size | Blocked by | Ticket                                                           |
| :---- | :------------------------------------------------------------------------------------- | :--- | :--------- | :--------------------------------------------------------------- |
| L1    | krizaka-ts: `createRoles` over a configurable member table with `expires_at`           | M    | —          | [#6565](https://github.com/krizaka/krizaka-internal/issues/6565) |
| L2    | krizaka-ts: `transaction` with transaction-local settings                              | S    | —          | [#6566](https://github.com/krizaka/krizaka-internal/issues/6566) |
| L3    | krizaka-ts: `tenantStore` with a keyring apart from its prefix                         | S    | —          | [#6567](https://github.com/krizaka/krizaka-internal/issues/6567) |
| S1    | Personal organisations: every account becomes one, no byte moved                       | M    | —          | [#6569](https://github.com/krizaka/krizaka-internal/issues/6569) |
| S2    | Document versions: each document becomes version 1 with its object key                 | S    | S1         | [#6571](https://github.com/krizaka/krizaka-internal/issues/6571) |
| S3    | Organisation roles as data, members with a term                                        | M    | S1, L1     | [#6572](https://github.com/krizaka/krizaka-internal/issues/6572) |
| S4    | Row-level fence by tenant and organisation, transaction-local, fails closed            | M    | S1, L2     | [#6573](https://github.com/krizaka/krizaka-internal/issues/6573) |
| S5    | Spaces and the folder tree (folders and dossiers)                                      | M    | S2         | [#6574](https://github.com/krizaka/krizaka-internal/issues/6574) |
| S6    | `AccessPolicy`: node levels, inheritance, restricted folders, the four worked examples | M    | S3, S5     | [#6575](https://github.com/krizaka/krizaka-internal/issues/6575) |
| S7    | Groups and « all members » grants                                                      | S    | S6         | [#6576](https://github.com/krizaka/krizaka-internal/issues/6576) |
| S8    | Break-glass into a restricted folder                                                   | S    | S6         | [#6577](https://github.com/krizaka/krizaka-internal/issues/6577) |
| S9    | Derivatives attach to a version; only a clean version is served                        | S    | S2         | [#6578](https://github.com/krizaka/krizaka-internal/issues/6578) |
| S10   | External view links                                                                    | M    | S6         | [#6579](https://github.com/krizaka/krizaka-internal/issues/6579) |
| S11   | Drop links and their receipts                                                          | S    | S10        | [#6580](https://github.com/krizaka/krizaka-internal/issues/6580) |
| S12   | Identified recipient by e-mail code                                                    | S    | S10        | [#6581](https://github.com/krizaka/krizaka-internal/issues/6581) |
| S13   | Legal hold; retention by organisation                                                  | M    | S6         | [#6582](https://github.com/krizaka/krizaka-internal/issues/6582) |
| S14   | Full-text search through the rights filter, off by default                             | M    | S6, S9     | [#6583](https://github.com/krizaka/krizaka-internal/issues/6583) |
| S15   | One KEK per dossier (K2)                                                               | M    | S5, L3     | [#6584](https://github.com/krizaka/krizaka-internal/issues/6584) |

The inviting of a firm and its people (krizaka-internal#6362, #6368) builds on S3.

## 12. Open points and who decides

- **Legal readings** (decision 5): whether a link's identified recipient, the auditor's term and the readable lexemes meet Law 25 is
  the lawyer's reading, krizaka-internal#3231. TO VALIDATE by the lawyer; nothing here is a legal opinion.
- **Default and maximum values** (link expiry, guest term, break-glass term, tree depth): settings with bounds, set in their slice;
  the numbers are the founder's (TO VALIDATE in each slice's `## Admin`).
- **Older tickets on the same ground**: krizaka-internal#1932, #1933, #1984 and #1985 planned the same features as a `@krizaka/documents`
  library (ADR-020) with a blind search index; this model keeps them in Kridoc's database and makes search readable and off by
  default (decision 4). Whether those tickets close or are re-scoped is the CTO's call.
