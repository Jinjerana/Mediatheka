# Spec: Filter the media list by type

Roadmap task: "Filter the media list by type". Sources: `PRD.md` and the owner's answers. This spec says what the feature does, not how to build it.

## Goal

A user can get only one type of media from their list, for example only books or only games, so they see the part of the list they care about now. A request without the filter gives the same list as today.

## Done when

### The `type` parameter

- `GET /media` accepts an optional query parameter `type` with four values: `book`, `movie`, `series` and `game`.
- With `type`, the list has only items of that type.
- Without `type`, the list has items of all types, the same as today.
- One request filters by one type.

### With the other parameters

- `type` works together with `status`, `sort`, `page` and `perPage`. An item is in the list only when it matches every filter. For example, `type=game&status=completed&sort=rating` gives completed games, highest rating first.
- `totalItems` and `totalPages` count only the items that match all filters.
- The response shape does not change: `items`, `page`, `perPage`, `totalItems`, `totalPages`.

### Invalid values

Each of these gives 400 `{ message, errors: { type: [messages] } }`:

- An unknown value, such as `type=music`.
- A value in another case, such as `type=Book` or `type=BOOK`. Values are case-sensitive.
- An empty value: `type=`.
- A repeated parameter, such as `type=book&type=movie`.

### Project docs

- `docs/openapi.yaml` describes `type` on `GET /media`: its four values, that it is optional, that it combines with the other filters, and the 400 for an invalid value.
- The "Media list" section of `PRD.md` states that the list filters by status and by type.
- "filter by type" is removed from the "Open questions" section of `PRD.md`.

## Edge cases

- No item matches, for example a user with no games asks for `type=game`: 200 with an empty `items`, `totalItems: 0` and `totalPages: 0`.
- `type` and `status` together match no item: 200 with an empty list, as above.
- A `page` past the last page of the filtered list: 200 with an empty `items`, as for the list without `type`.
- Another user's items never appear in the list, with any `type` value.

## Out of scope

- Several types in one request.
- Search by title.
- Counts per type, for example "12 books, 3 games".
- Filters on fields other than `type` and `status`.
- Changes to the shape of a media item or to the other `/media` endpoints.

## Open questions

- The text of the 400 message for an invalid `type`: is the standard validation text enough, or should it list the allowed values?
- Should the response tell the client which filters it used?
- When an item's type changes, or items are added or deleted between two page requests, items can move between pages of a filtered list. Is that acceptable, as it is today for the `status` filter?
