# Design notes

## Decision lifecycle

```mermaid
stateDiagram-v2
    [*] --> InReview : Submit version 1
    InReview --> InReview : Record vote or advance stage
    InReview --> Returned : Request revision
    Returned --> InReview : Author submits next version
    InReview --> Approved : Final stage complete
    InReview --> Rejected : Reject with reason
    Approved --> [*]
    Rejected --> [*]
```

The API takes the actor from the authenticated session. A decision has three fields, for example `{"revision":4,"action":"Returned","note":"Please name the weekend contact."}`. Register locks the row with SELECT FOR UPDATE. Document validates the revision, stage, reviewer and reason. The transaction updates the snapshot and inserts a numbered event. No API edits or deletes an event.

A file version changes only on submission. For example, if a reviewer returns v1 and the author submits v2, the event sequence is 1, 2, 3. The next reviewer sends revision 3. Approvals from v1 are still in the history and have no effect on v2.

## Configuration

Local defaults are suitable for fictional demo data. The database and storage modes are independent.

| Setting | Effect |
| --- | --- |
| DATABASE_URL, DATABASE_USER, DATABASE_PASSWORD | JDBC connection. Compose supplies PostgreSQL. The bare JAR defaults to local H2. |
| FILE_DIR | Local object directory, default ./data/files |
| MINIO_ENDPOINT, MINIO_USER, MINIO_PASSWORD | Set all three to store originals in the documents bucket. The app checks and creates the bucket on startup. |
| REPORT_FONT | Absolute path to a TrueType font readable by the Java process |
| LDAP_URL | Set an LDAPS URL with the directory base to replace demo accounts and disable seeding. |
| LDAP_PATTERN | Relative user DN pattern. Default is uid={0},ou=people. |
| STAFF_JSON | JSON object mapping permitted logins to display names. Required in directory mode. |

Use a separate empty database and object store for directory mode. Do not reuse demo storage. Example shell settings for a directory with two reviewers and an author follow.

```sh
export LDAP_URL='ldaps://directory.example.org:636/dc=example,dc=org'
export LDAP_PATTERN='uid={0},ou=people'
export STAFF_JSON='{"lee":"Lee Park","omar":"Omar Ali","ana":"Ana Ruiz"}'
```

The JVM must trust the directory certificate. The directory must support direct binds using the configured DN pattern. The staff mapping controls membership and display names. It does not synchronize groups. Keep identifiers stable because past events reference them.

## Scope and tradeoffs

- This is a portfolio implementation for a small team. The server deserializes snapshots to check membership and sends visible data to the browser for search. Larger registers should have indexed membership, paginated metadata and on-demand version retrieval.
- Object storage and SQL have different transaction boundaries. A failed SQL commit can leave an unreferenced file. Reconcile unused keys before adopting a retention policy. Back up both stores together.
- The history is append-only through the application. Database administrators can change it. The system does not provide legally binding digital signatures.
- Keep the demo on localhost. Before considering real records, isolate document parsing, scan uploads, use restricted storage credentials, review dependencies, configure TLS and verify authorization against the intended directory. The sample setup does not provide these operational controls.
