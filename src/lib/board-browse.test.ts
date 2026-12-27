import { test } from "node:test";
import { strict as assert } from "node:assert";
import { boardTopics, browseStories, storyDate, boardBrowseOptions, validateBoardSearch, BOARD_PAGE_SIZE, pageBoardStory, notebookBoardVisibility } from "./board-browse";

test("removing notebook sharing leaves shared pages eligible but hidden notebooks stay excluded", () => {
  const notebooks = [{ id: "removed-cover", shared: false, hidden: false }, { id: "public-cover", shared: true, hidden: false }, { id: "moderated", shared: true, hidden: true }];
  const eligible = (board: "pages" | "notebooks") => notebooks.filter((notebook) => {
    const visibility = notebookBoardVisibility(board);
    return notebook.hidden === visibility.hidden && (visibility.shared === undefined || notebook.shared === visibility.shared);
  }).map((notebook) => notebook.id);
  assert.deepEqual(eligible("pages"), ["removed-cover", "public-cover"]);
  assert.deepEqual(eligible("notebooks"), ["public-cover"]);
});

const stories = [
  { id: "older", topics: ["Healing"], shared_at: "2026-11-01T12:00:00Z", created_at: "2026-10-01T12:00:00Z" },
  { id: "recent", topics: ["Safety", "Healing"], shared_at: "2026-11-08T12:00:00Z", created_at: "2026-09-01T12:00:00Z" },
  { id: "legacy", topics: ["Safety"], shared_at: null, created_at: "2026-11-04T12:00:00Z" },
];

test("posting date uses sharing date, falling back to creation for older records", () => {
  assert.equal(storyDate(stories[1]), "2026-11-08T12:00:00Z");
  assert.equal(storyDate(stories[2]), "2026-11-04T12:00:00Z");
});
test("most recent sorts by posting date rather than notebook creation or pinned pages", () => {
  assert.deepEqual(browseStories(stories, [], "newest").map((s) => s.id), ["recent", "legacy", "older"]);
  assert.deepEqual(browseStories(stories, [], "oldest").map((s) => s.id), ["older", "legacy", "recent"]);
  assert.equal(stories[0].id, "older");
});
test("topic filters match any selected interest and clearing restores all stories", () => {
  assert.deepEqual(browseStories(stories, ["Healing"], "newest").map((s) => s.id), ["recent", "older"]);
  assert.equal(browseStories(stories, ["Healing", "Safety"], "newest").length, 3);
  assert.equal(browseStories(stories, ["Unknown"], "newest").length, 0);
  assert.equal(browseStories(stories, [], "newest").length, 3);
  assert.ok(boardTopics(stories).includes("Healing"));
  assert.ok(boardTopics([]).includes("Financial abuse"));
  assert.equal(boardTopics(stories).filter((topic) => topic === "Safety").length, 1);
});
test("boards use safe defaults and bound screens without losing selected topics", () => {
  assert.deepEqual(boardBrowseOptions(validateBoardSearch({ board: "notebooks", topics: ["Sexual abuse"], sort: "oldest", page: 2 })), { board: "notebooks", topics: ["Sexual abuse"], sort: "oldest", page: 2 });
  assert.deepEqual(boardBrowseOptions(validateBoardSearch({ board: "wrong", topics: [5], page: -3 })), { board: "pages", topics: [], sort: "newest", page: 1 });
  assert.equal(BOARD_PAGE_SIZE, 12);
});

test("a page card uses its own identity, credit and posting date and preserves warnings", () => {
  const page = { id: "page", content: "Shared page", pinned_at: null, share_as: "anonymous", shared_at: "2026-12-27T07:40:00Z", created_at: "2026-11-01T00:00:00Z", trigger_warnings: ["Threats"] };
  const notebook = { id: "notebook", title: "Notebook", author: "Nickname", trigger_warnings: ["Physical violence"], pages: [page] };
  const card = pageBoardStory(notebook, page, "Nickname");
  assert.equal(card.id, "page");
  assert.equal(card.notebookId, "notebook");
  assert.equal(card.kind, "pages");
  assert.equal(card.author, "Anonymous");
  assert.equal(card.shared_at, page.shared_at);
  assert.deepEqual(card.trigger_warnings, ["Physical violence", "Threats"]);
  assert.equal(card.pages.length, 1);
  assert.equal(pageBoardStory(notebook, { ...page, share_as: "nickname" }, "Nickname").author, "Nickname");
  assert.equal(pageBoardStory({ ...notebook, shared: false, title: "Private notebook title" }, page, "Nickname").title, "Shared page");
});
