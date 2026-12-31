import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media?sort", () => {
  async function addItems(
    items: { title: string; status?: string; rating?: number }[],
  ): Promise<void> {
    for (const item of items) {
      await agent.post("/media").send({ type: "book", ...item });
    }
  }

  function titles(res: { body: { items: { title: string }[] } }): string[] {
    return res.body.items.map((item) => item.title);
  }

  it("lists rated items from 5 to 1, then unrated items, newest first", async () => {
    await addItems([
      { title: "Three", status: "completed", rating: 3 },
      { title: "Planned" },
      { title: "Five old", status: "completed", rating: 5 },
      { title: "Completed unrated", status: "completed" },
      { title: "One", status: "completed", rating: 1 },
      { title: "Five new", status: "completed", rating: 5 },
      { title: "In progress", status: "in_progress" },
    ]);

    const res = await agent.get("/media?sort=rating");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual([
      "Five new",
      "Five old",
      "Three",
      "One",
      "In progress",
      "Completed unrated",
      "Planned",
    ]);
    expect(res.body).toMatchObject({ totalItems: 7, totalPages: 1 });
  });

  it("orders items with the same rating and creation time by id, highest first", async () => {
    await addItems([
      { title: "Lower id", status: "completed", rating: 4 },
      { title: "Higher id", status: "completed", rating: 4 },
    ]);
    await prisma.mediaItem.updateMany({
      data: { createdAt: new Date("2026-01-01T00:00:00Z") },
    });

    const res = await agent.get("/media?sort=rating");

    expect(titles(res)).toEqual(["Higher id", "Lower id"]);
  });

  it("gives the default order for sort=createdAt", async () => {
    await addItems([
      { title: "First", status: "completed", rating: 5 },
      { title: "Second" },
      { title: "Third", status: "completed", rating: 1 },
    ]);

    const byDefault = await agent.get("/media");
    const byCreatedAt = await agent.get("/media?sort=createdAt");

    expect(titles(byCreatedAt)).toEqual(["Third", "Second", "First"]);
    expect(byCreatedAt.body).toEqual(byDefault.body);
  });

  it("combines sort=rating with the status filter and pagination", async () => {
    await addItems([
      { title: "Two", status: "completed", rating: 2 },
      { title: "Planned" },
      { title: "Unrated", status: "completed" },
      { title: "Four", status: "completed", rating: 4 },
    ]);

    const res = await agent.get(
      "/media?status=completed&sort=rating&page=2&perPage=2",
    );
    const byCreatedAt = await agent.get(
      "/media?status=completed&page=2&perPage=2",
    );

    expect(titles(res)).toEqual(["Unrated"]);
    expect(res.body).toMatchObject({
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
    expect(byCreatedAt.body).toMatchObject({ totalItems: 3, totalPages: 2 });
  });

  it.each(["title", "Rating", ""])("rejects sort=%s", async (value) => {
    const res = await agent.get(`/media?sort=${value}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.sort");
  });
});

describe("GET /media?type", () => {
  async function addItems(
    items: {
      title: string;
      type: string;
      status?: string;
      rating?: number;
    }[],
  ): Promise<void> {
    for (const item of items) {
      await agent.post("/media").send(item);
    }
  }

  function titles(res: { body: { items: { title: string }[] } }): string[] {
    return res.body.items.map((item) => item.title);
  }

  beforeEach(async () => {
    await addItems([
      { title: "Dune", type: "book", status: "completed", rating: 5 },
      { title: "Alien", type: "movie" },
      { title: "1984", type: "book" },
      { title: "Hades", type: "game", status: "completed", rating: 4 },
      { title: "Dark", type: "series" },
      { title: "Emma", type: "book", status: "completed", rating: 3 },
    ]);
  });

  it("lists only items of the requested type", async () => {
    const res = await agent.get("/media?type=book");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["Emma", "1984", "Dune"]);
    expect(res.body).toMatchObject({
      page: 1,
      perPage: 20,
      totalItems: 3,
      totalPages: 1,
    });
  });

  it("lists items of all types without type", async () => {
    const res = await agent.get("/media");

    expect(res.body).toMatchObject({ totalItems: 6 });
  });

  it("combines type with status, sort and pagination", async () => {
    const res = await agent.get(
      "/media?type=book&status=completed&sort=rating&page=2&perPage=1",
    );

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["Emma"]);
    expect(res.body).toMatchObject({
      page: 2,
      perPage: 1,
      totalItems: 2,
      totalPages: 2,
    });
  });

  it.each(["music", "Book", "BOOK", "", "book&type=movie"])(
    "rejects type=%s",
    async (value) => {
      const res = await agent.get(`/media?type=${value}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("errors.type");
    },
  );

  it("gives an empty list when no item matches", async () => {
    const res = await agent.get("/media?type=game&status=planned");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("gives an empty page past the last page", async () => {
    const res = await agent.get("/media?type=book&page=5");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], totalItems: 3 });
  });

  it("does not list another user's items of the type", async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Other", type: "book" });

    const res = await agent.get("/media?type=book");

    expect(titles(res)).toEqual(["Emma", "1984", "Dune"]);
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});
