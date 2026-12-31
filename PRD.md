# Mediatheka PRD

## Product

Mediatheka is a REST API where a person keeps a personal list of books, movies, series and games: what they plan to consume, what they are on now, and what they finished, with a rating. Each user sees only their own list. There is no frontend; clients use `curl` or any HTTP client.

Audience: individuals who track their own media. This is a learning project, and all data is fictional.

## Features

- Accounts: register with email and password, log in, log out, get the current user.
- Sessions: an httpOnly cookie `session` that lasts 7 days.
- Media items: create, read one, update, delete.
- Media list: newest first or by rating, filter by status and type, paginated.
- API documentation at `/docs`.

## Business rules

Accounts and sessions:

- Email is unique and compared in lower case.
- Password has at least 8 characters on register.
- A wrong email and a wrong password give the same error: 401 "Invalid email or password".
- Registering a taken email gives 409.
- A session expires 7 days after login. An expired session gives 401.
- Logout always answers 204, with or without a session.

Media items:

- Each item belongs to one user. Another user's item answers 404, the same as a missing item.
- Title: trimmed, 1 to 100 characters.
- Type: `book`, `movie`, `series` or `game`.
- Status: `planned`, `in_progress` or `completed`. Default: `planned`.
- Duplicates are allowed, including the same title and the same type.
- Request bodies reject unknown fields. An update needs at least one field.

Completion rule (status, rating, completion date):

- A rating is an integer from 1 to 5.
- A rating is allowed only when the status is `completed`. A rating with any other status is rejected with 400, on create and on update.
- A rating is optional for `completed` items.
- When an item becomes `completed`, the server sets the completion date to the current time. Clients cannot set the completion date.
- While an item stays `completed`, it keeps its completion date and keeps its rating unless a new rating is sent. A rating cannot be removed while the item stays `completed`.
- When an item leaves `completed`, its rating and completion date are cleared. If it becomes `completed` again, it gets a new completion date.

Media list:

- Sort: the `sort` parameter, `createdAt` (default) or `rating`. Both orders are descending; the client cannot choose a direction. An unknown value gives 400.
- `createdAt`: by creation time, newest first (ties by id, highest first).
- `rating`: rated items from 5 down to 1, then items without a rating. Inside one rating, and among items without a rating, newest first (ties by id, highest first). Items without a rating stay in the list and in the totals.
- Filter: `status` and `type`, one value each, optional. Together, an item must match both. A repeated parameter or an unknown value gives 400; values are case-sensitive. Unknown query parameters are ignored.
- Pagination: `page` from 1 (default 1), `perPage` from 1 to 100 (default 20). The response has `items`, `page`, `perPage`, `totalItems`, `totalPages`.

Errors:

- Validation errors are 400 with `{ message, errors: { field: [messages] } }`.
- All API messages are in English.

## Open questions

- What are the next priorities for the product?
- Not discussed yet, and not built today: rate limiting on login and register, password change, account deletion, "log out everywhere", cleanup of expired sessions, search by title.
