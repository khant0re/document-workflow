# Document workflow

An internal register for reviewing policies, procedures and spreadsheets. A document can pass through several departments, with one or more reviewers at each stage.

[Live Demo](https://khant0re.github.io/document-workflow/)

![Reviewing a revised equipment handover procedure](docs/review.png)

## Try a review

Open **Equipment handover procedure** as Mira Sapar. Arman returned the original because the team had five business days to report a transfer. Select **Compare** to see the new one-day deadline.

1. Approve as Mira. The document stays at stage two because Timur also needs to review it.
2. Open the account menu and switch to Timur Omarov. Approve the same version.
3. Switch to Aliya Bek. Return the document with a reason.
4. Switch to Dana Ilyas, submit a corrected file and check the history. Arman now needs to approve the new version again.

The demo has five fictional staff accounts. Anyone with access to the demo can switch accounts. Use sample files only.

## Run locally

The application serves the React interface and API on [127.0.0.1:8080](http://127.0.0.1:8080). Pick either setup below.

### Java 21, Maven and Node.js 22

```sh
(cd web && npm ci && npm run build)
mvn verify
java -jar target/document-workflow-1.0.0.jar
```

This setup uses file-backed H2 and stores uploads in `data/files`. If you already have the built JAR, only the last command is needed. Start from the same directory each time to reuse the register. For Unicode PDF reports, set `REPORT_FONT` to a local TrueType font with the required glyphs. The Docker image includes DejaVu Sans.

### Docker Compose

Run `sh start.sh` with Docker Compose v2, OpenSSL and curl available. The script generates local credentials in a private .env file on the first run. It starts the app, PostgreSQL 16 and MinIO. Only the web app publishes a port, bound to localhost. Stop it with `docker compose down`. Keep the .env file with your local volumes.

### Standalone preview

```sh
(cd web && npm ci && npm run demo)
```

Open `web/demo/register.html` directly in a browser. It runs in memory, accepts typed sample text and uses the browser print dialog for history. Reloading resets the preview. Use the Java app for file uploads, server-side permissions, persistence and PDF export.

## Review rules

- The author chooses a due date and a sequence of stages. Reviewers within a stage work in parallel. A person can appear only once and cannot review their own submission.
- Only participants can read the document, its files and the history. Only a pending reviewer in the active stage can decide.
- Returning a document requires a comment and lets the author submit another version. Rejection closes the review permanently. The deadline flags overdue work without closing it.
- File version and record revision are separate. Every decision changes the revision. The server locks the document row and checks the revision sent by the browser. If two reviewers act on the same snapshot, one gets HTTP 409 and must refresh before retrying.

## File handling

Upload a text-based PDF, DOCX or XLSX up to 8 MB. The service extracts up to 150,000 characters using PDFBox and Apache POI. PDFs are limited to 100 pages. Search covers current text, titles, reference numbers, dates, departments and participants.

The reader displays text and spreadsheet cells. Compare highlights word changes between adjacent versions. Download the original to inspect layout, formulas, charts and signatures. Image-only scans need OCR before upload. Sample PDFs are generated from the fixture text on demand.

## Implementation

React and TypeScript call a same-origin Spring Boot API. Spring Security uses session cookies and CSRF tokens. Flyway creates the register and event tables. Each update writes the document snapshot and a new history row in one database transaction. Original file bytes use unique object keys.

| Endpoint | Purpose |
| --- | --- |
| GET /session | Current account and CSRF token |
| GET /api/documents | List documents visible to the signed-in user |
| POST /api/documents | Submit multipart metadata and file |
| POST /api/documents/{id}/decisions | Record a decision against a revision |
| POST /api/documents/{id}/versions | Replace a returned file and restart review |
| GET /api/documents/{id}/files/{number} | Download a version, starting at 1 |
| GET /api/documents/{id}/events | Read the approval history |
| GET /api/documents/{id}/audit.pdf | Export the history as a PDF |

See [configuration and design notes](docs/design.md) for directory authentication and deployment limits.

## Tests

`mvn verify` runs the workflow tests, concurrent decision test, request authorization checks, file round trips and PDF report assertions. Testcontainers adds a PostgreSQL smoke test when Docker is available. The CI workflow also builds the web client and checks the Compose configuration.
