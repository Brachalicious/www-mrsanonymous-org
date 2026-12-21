import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
  archiveName,
  cleanFolderName,
  collectEvidence,
  folderFromRelativePath,
  groupByFolder,
  safeFileName,
  uniqueFileNames,
} from "./evidence-files";

test("folder names are one bounded line without path separators", () => {
  assert.equal(cleanFolderName("  Court /  2026\n"), "Court 2026");
  assert.equal(cleanFolderName("a".repeat(200)).length, 60);
  assert.equal(cleanFolderName(null), "");
});

test("a whole-folder upload keeps its top folder name", () => {
  assert.equal(folderFromRelativePath("Texts from him/2026/a.png"), "Texts from him");
  assert.equal(folderFromRelativePath("a.png"), "");
});

test("evidence groups by folder with unfiled files last", () => {
  const items = collectEvidence([
    {
      id: "e1",
      created_at: "2026-12-01T00:00:00Z",
      attachments: [
        { path: "u/1.png", name: "one.png" },
        { path: "u/2.png", name: "two.png", folder: "Medical" },
      ],
    },
    { id: "e2", created_at: "2026-12-02T00:00:00Z", attachments: [{ path: "u/3.pdf", name: "c.pdf", folder: "court" }] },
    { id: "e3", created_at: "2026-12-03T00:00:00Z", attachments: null },
  ]);
  assert.deepEqual(
    groupByFolder(items).map((g) => [g.folder, g.items.map((i) => i.path)]),
    [
      ["court", ["u/3.pdf"]],
      ["Medical", ["u/2.png"]],
      ["", ["u/1.png"]],
    ],
  );
});

test("exported files never overwrite each other or carry path characters", () => {
  assert.deepEqual(uniqueFileNames(["a.png", "a.png", "A.PNG", "b"]), ["a.png", "a (2).png", "A (3).PNG", "b"]);
  assert.equal(safeFileName("../secret/..\\x.txt"), "-secret-..-x.txt");
  assert.equal(safeFileName(""), "file");
});

test("archive names stay neutral", () => {
  assert.equal(archiveName("Court 2026"), "Court 2026.zip");
  assert.equal(archiveName(""), "files.zip");
});
