# Spec: API documentation

Roadmap task: "API documentation". Sources: `PRD.md`, the owner's answers, and the current behavior of the code where the owner asked to describe it as it is. This spec says what the feature does, not how to build it.

## Goal

A client can learn and try the whole Mediatheka API from one place: an OpenAPI description in `docs/openapi.yaml`, shown as a Swagger UI page served by the API itself. The description stays in step with the code.

## Done when

### Docs page

- `GET /docs` and `GET /docs/` answer with the same Swagger UI page, which shows the description from `docs/openapi.yaml`.
- The page works in every `NODE_ENV` (`development`, `test`, `production`) and needs no session.
- "Try it out" is on for every endpoint, and its requests go to the same server that serves the page.
- After `POST /auth/login` from the page, the browser keeps the `session` cookie, and the next requests from the page (for example `GET /media`) are authenticated by it. The user never pastes a token.
- The page tells the user to log in first with `POST /auth/login`, and names the demo user `demo@example.com` / `password123` as an example.
- The page has the sentence: "In production, Try it out keeps the session only over HTTPS."

### Description file

- `GET /docs/openapi.yaml` answers with the content of `docs/openapi.yaml`, byte for byte.
- It works in every `NODE_ENV` and needs no session.
- `docs/openapi.yaml` is a valid OpenAPI document.
- All text in the description and on the page is in English. The Swagger UI controls stay as they are.

### Content

Every endpoint of `/auth` and `/media` is described. `/docs` and `/docs/openapi.yaml` are not.

| Endpoint              | Success | Own errors    |
| --------------------- | ------- | ------------- |
| `POST /auth/register` | 201     | 400, 409      |
| `POST /auth/login`    | 200     | 400, 401      |
| `POST /auth/logout`   | 204     | none          |
| `GET /auth/me`        | 200     | 401           |
| `GET /media`          | 200     | 400, 401      |
| `POST /media`         | 201     | 400, 401      |
| `GET /media/{id}`     | 200     | 400, 401, 404 |
| `PATCH /media/{id}`   | 200     | 400, 401, 404 |
| `DELETE /media/{id}`  | 204     | 400, 401, 404 |

Every endpoint also has the four shared responses below. The table is the expected result; the real behavior of the code wins if they differ. Each endpoint lists every error status it can actually return.

- Shared responses, each described once and applied to all endpoints:
  - 400 for malformed JSON, with the sentence: "Malformed JSON is rejected before the session is checked, so it gives 400 even without a session."
  - 413 "request entity too large" for a JSON body over 100 kB. Like malformed JSON, it comes before the session check.
  - 415 for an unsupported charset or `Content-Encoding` of a JSON body. Like malformed JSON, it comes before the session check.
  - 500 "Internal server error".
- Each own error status has its body shape and one example:
  - 400: `{ message, errors: { field: [messages] } }`. The text covers unknown fields, field limits, a rating with a status other than `completed`, and an update with no fields.
  - 401: `{ message }`. "Unauthorized" for `/media` and `GET /auth/me`; "Invalid email or password" for login, the same text for a wrong email and a wrong password.
  - 404: "Media item not found". The text says that another user's item gives the same answer as a missing item.
  - 409: "Email is already taken".
- The `session` cookie is the auth method for `/media` and `GET /auth/me`. The text says the cookie is httpOnly and lasts 7 days, and that an expired session gives 401.
- Each field shows its limits:
  - title: trimmed, 1 to 100 characters.
  - rating: an integer from 1 to 5.
  - `type`: one of `book`, `movie`, `series`, `game`.
  - `status`: one of `planned`, `in_progress`, `completed`; default `planned`.
  - `id` in `/media/{id}`: an integer from 1 to 2147483647.
  - email: a valid email format on register and login; unique and compared in lower case.
  - password: at least 8 characters on register; not empty on login.
  - `page`: from 1, default 1. `perPage`: from 1 to 100, default 20.
- The media endpoints state the completion rule:
  - A rating is allowed only when the status is `completed`; otherwise 400, on create and on update. A rating is optional for `completed` items.
  - The server sets `completedAt` when an item becomes `completed`. A client cannot send it.
  - While an item stays `completed`, it keeps `completedAt` and its rating unless a new rating is sent; the rating cannot be removed.
  - When an item leaves `completed`, its rating and `completedAt` are cleared. Becoming `completed` again gives a new `completedAt`.
- The text also states: request bodies reject unknown fields; an update needs at least one field; duplicates are allowed; the list is sorted newest first (ties by id, highest first); the list filters by status only; unknown query parameters are ignored; the list response has `items`, `page`, `perPage`, `totalItems`, `totalPages`; logout answers 204 with or without a session.

### Keeping in sync

- `npm test` fails when an endpoint (method and path) of `/auth` or `/media` exists in the code but not in `docs/openapi.yaml`, or in `docs/openapi.yaml` but not in the code. `/docs` and `/docs/openapi.yaml` are outside this check.
- `npm test` fails when `docs/openapi.yaml` is not a valid OpenAPI document.

### Project docs and setup

- `CLAUDE.md` has the rule: "When you change an endpoint, update `docs/openapi.yaml` in the same change."
- `README.md` has one line: "API docs: `http://localhost:3000/docs`".
- The "Features" section of `PRD.md` has one line: "API documentation at `/docs`".
- `npm install` and `npm run setup` send no Scarf install analytics on any machine, with no setup by the person.

## Edge cases

- Other paths under `/docs`, such as `/docs/other`, answer like any unknown path: 404 `{ "message": "Route not found" }`. The files the Swagger UI page loads are not part of the API and are not described.
- The 404 "Route not found" for an unknown path belongs to no endpoint and is not described.
- `POST /auth/logout` answers 204 with or without a session, including an expired or unknown one.
- Known deviation: `POST /auth/logout` with malformed JSON answers 400, while `PRD.md` says "Logout always answers 204". The description shows the 400 as it is; this task does not fix it.
- In `production`, over plain HTTP on a host other than `localhost`, login from the page answers 200, but the browser drops the `secure` cookie, so the next requests answer 401. Browsers treat `http://localhost` as secure, so there the session works over HTTP too.
- The demo user exists only after `npm run db:reset`. On a database without the seed, logging in as the demo user from the page gives 401 "Invalid email or password".
- Another user's media item and a missing item give the same 404 from the page as from any other client.

## Out of scope

- Any change to the behavior of the API endpoints, including the logout deviation above.
- Changes to the business rules in `PRD.md`, including the limits that exist only in the code.
- Response examples generated from real data.
- A JSON version of the description.
- A description in any language other than English.
- Docs versioning or several API versions.
- A check that compares field rules or response bodies with the code. Field rules can drift without a failing test.
- The other roadmap tasks: sort by rating, filter by type.

## Open questions

None. All questions from the first draft are answered above.
