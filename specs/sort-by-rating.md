# Spec: Sort the media list by rating

Roadmap task: "Sort the media list by rating". Sources: `PRD.md` and the owner's answers. This spec says what the feature does, not how to build it.

## Goal

A user can get their media list with the best-rated items first, so they see what they liked most. The default order of the list stays as it is today.

## Done when

### The `sort` parameter

- `GET /media` accepts an optional query parameter `sort` with two values: `createdAt` and `rating`.
- Without `sort`, the list is in the same order as today: by creation time, newest first, ties by id, highest first.
- `sort=createdAt` gives the same order as no `sort`.
- Both orders are descending. The client cannot choose a direction.

### Order with `sort=rating`

- Items with a rating come first, from 5 down to 1.
- Items without a rating come after all rated items. They stay in the list: `totalItems` and `totalPages` are the same as for `sort=createdAt` with the same filter.
- Inside one rating, and inside the group without a rating, items are by creation time, newest first, ties by id, highest first.
- The same request on unchanged data gives the same order, so pages do not overlap and no item is skipped between pages.

### With the filter and pagination

- `sort` works together with `status`, `page` and `perPage`. For example, `status=completed&sort=rating` gives completed items, highest rating first.
- The response shape does not change: `items`, `page`, `perPage`, `totalItems`, `totalPages`.

### Invalid values

- An unknown value of `sort` gives 400 `{ message, errors: { sort: [messages] } }`, the same way an unknown `status` does.
- Values are case-sensitive: `sort=Rating` and `sort=CREATEDAT` give 400.

### Project docs

- `docs/openapi.yaml` describes `sort` on `GET /media`: its two values, the default `createdAt`, the order for each value, the place of items without a rating, and the 400 for an unknown value.
- The "Media list" section of `PRD.md` states the two sort orders and the default.
- "sorting options" is removed from the "Open questions" section of `PRD.md`.

## Edge cases

- A user with no items: `sort=rating` gives an empty `items` list, as `sort=createdAt` does.
- No item has a rating (for example, `status=planned` or `status=in_progress`): `sort=rating` gives the same order as `sort=createdAt`.
- A `completed` item without a rating is in the group without a rating, after all rated items.
- A page that holds the last rated items and the first unrated items shows them in that order on the same page.
- `sort` with an empty value (`sort=`) is an unknown value and gives 400, as `status=` does.
- Another user's items never appear in the list, with any `sort` value.

## Out of scope

- Ascending order and any choice of direction.
- Sorting by other fields: title, type, status, `completedAt`, `updatedAt`.
- Sorting by several fields chosen by the client.
- Any change to the default order of the list.
- Filter by type. It is a separate roadmap task.

## Open questions

- A repeated parameter, such as `sort=rating&sort=createdAt`: should it give 400, or should one of the values win? Current behavior: 400, as for `status`.
- The text of the 400 message for an unknown `sort` value: is the standard validation text enough, or should it list the allowed values?
- Should the response tell the client which sort order it used?
- When items are added, changed or deleted between two page requests, items can move between pages. Is that acceptable, as it is today for the default order?
