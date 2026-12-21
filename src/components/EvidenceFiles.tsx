import { useMemo, useRef, useState } from "react";
import {
  cleanFolderName,
  collectEvidence,
  folderFromRelativePath,
  formatBytes,
  groupByFolder,
  MAX_EVIDENCE_FILE_BYTES,
  MAX_FILES_PER_BATCH,
  type EvidenceItem,
  type EvidenceSource,
  type StoredAttachment,
} from "@/lib/evidence-files";
import {
  loadEvidenceFiles,
  removeUploadedEvidence,
  sendEvidenceFiles,
  uploadEvidence,
} from "@/lib/evidence-export";
import {
  createJournalEntry,
  moveJournalAttachments,
  removeJournalAttachment,
} from "@/lib/journal.functions";

type Props = {
  userId: string;
  audience: "women" | "girls";
  entries: EvidenceSource[];
  onChanged: () => void | Promise<void>;
};

const FOLDER_LIST_ID = "evidence-folder-names";

export function EvidenceFiles({ userId, audience, entries, onChanged }: Props) {
  const items = useMemo(() => collectEvidence(entries), [entries]);
  const groups = useMemo(() => groupByFolder(items), [items]);
  const folderNames = groups.map((g) => g.folder).filter(Boolean);

  const [targetFolder, setTargetFolder] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({});
  const [moving, setMoving] = useState<{ key: string; value: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  async function addFiles(list: FileList | null, wholeFolder: boolean) {
    const all = Array.from(list ?? []).filter((f) => !f.name.startsWith("."));
    if (all.length === 0) return;
    const allowed = all.filter((f) => f.size <= MAX_EVIDENCE_FILE_BYTES).slice(0, MAX_FILES_PER_BATCH);
    const skipped = all.length - allowed.length;
    if (allowed.length === 0) {
      setStatus("Those files are over 25MB each, so none were added.");
      return;
    }
    const pickedFolder = wholeFolder
      ? folderFromRelativePath((allowed[0] as File & { webkitRelativePath?: string }).webkitRelativePath)
      : "";
    const folder = cleanFolderName(targetFolder) || pickedFolder;

    setBusy(true);
    const uploaded: string[] = [];
    try {
      const attachments: StoredAttachment[] = [];
      for (const [index, f] of allowed.entries()) {
        setStatus(`Saving file ${index + 1} of ${allowed.length}…`);
        const path = await uploadEvidence(userId, f, f.name, f.type || "application/octet-stream");
        uploaded.push(path);
        attachments.push({
          path,
          name: f.name.slice(0, 200) || "file",
          type: (f.type || "").slice(0, 120),
          size: f.size,
          ...(folder ? { folder } : {}),
        });
      }
      await createJournalEntry({
        data: {
          audience,
          fields: {
            evidenceNote: folder ? `Evidence files added to folder "${folder}"` : "Evidence files added",
          },
          attachments,
          audioPath: null,
        },
      });
      await onChanged();
      if (folder) setOpenFolders((o) => ({ ...o, [folder]: true }));
      setTargetFolder("");
      setStatus(
        `Saved ${allowed.length} file${allowed.length === 1 ? "" : "s"}${folder ? ` to "${folder}"` : ""}.` +
          (skipped > 0 ? ` ${skipped} skipped (over 25MB, or more than ${MAX_FILES_PER_BATCH} at once).` : ""),
      );
    } catch (e) {
      // Nothing half-saved: remove uploads that never reached the journal.
      await removeUploadedEvidence(uploaded).catch(() => undefined);
      setStatus(e instanceof Error ? e.message : "Could not save those files. Please try again.");
    } finally {
      setBusy(false);
      if (filesInputRef.current) filesInputRef.current.value = "";
      if (folderInputRef.current) folderInputRef.current.value = "";
    }
  }

  async function send(list: EvidenceItem[], folder: string) {
    setBusy(true);
    setStatus(list.length === 1 ? "Getting the file ready…" : `Getting ${list.length} files ready…`);
    try {
      const files = await loadEvidenceFiles(list);
      const result = await sendEvidenceFiles(files, folder);
      setStatus(
        result === "shared"
          ? "Sent. The copy in your journal is still here."
          : result === "downloaded"
            ? "A copy was saved to this device's downloads. From there you can upload it to your drive or cloud."
            : "",
      );
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not send. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function move(list: EvidenceItem[], folder: string) {
    setBusy(true);
    try {
      const cleaned = cleanFolderName(folder);
      await moveJournalAttachments({
        data: { items: list.map((i) => ({ entryId: i.entryId, path: i.path })), folder: cleaned },
      });
      await onChanged();
      if (cleaned) setOpenFolders((o) => ({ ...o, [cleaned]: true }));
      setMoving(null);
      setStatus(cleaned ? `Moved to "${cleaned}".` : "Moved out of the folder.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not move. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: EvidenceItem) {
    setBusy(true);
    try {
      await removeJournalAttachment({ data: { entryId: item.entryId, path: item.path } });
      await onChanged();
      setConfirmDelete((current) => (current === item.path ? null : current));
      setStatus("File deleted.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not delete. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const pill =
    "rounded-full border border-ink-300 px-3 py-1 text-xs text-ink-700 hover:bg-cream-100 disabled:opacity-50";

  function moveForm(key: string, list: EvidenceItem[], label: string) {
    if (moving?.key !== key) return null;
    return (
      <form
        className="mt-2 flex flex-wrap items-center gap-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          void move(list, moving.value);
        }}
      >
        <label className="sr-only" htmlFor={`move-${key}`}>
          {label}
        </label>
        <input
          id={`move-${key}`}
          list={FOLDER_LIST_ID}
          value={moving.value}
          maxLength={60}
          onChange={(ev) => setMoving({ key, value: ev.target.value })}
          placeholder="Folder name (leave empty for no folder)"
          className="min-w-0 flex-1 rounded-lg border border-ink-300 bg-cream-50 px-3 py-1.5 text-sm text-ink-900"
        />
        <button type="submit" disabled={busy} className="btn-rose text-xs">
          Save
        </button>
        <button type="button" onClick={() => setMoving(null)} className={pill}>
          Cancel
        </button>
      </form>
    );
  }

  return (
    <section className="note-card p-6" aria-labelledby="evidence-files-heading">
      <span className="hand-note text-xl">kept private</span>
      <h2 id="evidence-files-heading" className="font-serif text-2xl text-ink-900">
        Evidence files
      </h2>
      <p className="mt-2 text-sm text-ink-600">
        Keep photos, screenshots, recordings and documents in folders. <strong>Add files</strong> opens
        your device's file menu, where you can also pick from Google Drive, iCloud, OneDrive or Dropbox
        if they are set up on this device.
      </p>

      <datalist id={FOLDER_LIST_ID}>
        {folderNames.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <div className="mt-4 rounded-xl border border-dashed border-ink-300 p-4">
        <label htmlFor="evidence-target-folder" className="text-sm font-semibold text-ink-900">
          Save into folder (optional)
        </label>
        <input
          id="evidence-target-folder"
          list={FOLDER_LIST_ID}
          value={targetFolder}
          maxLength={60}
          onChange={(ev) => setTargetFolder(ev.target.value)}
          placeholder="e.g. Court, Medical, Messages"
          className="mt-2 w-full rounded-lg border border-ink-300 bg-cream-50 px-3 py-2 text-sm text-ink-900"
        />
        <input
          ref={filesInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(ev) => void addFiles(ev.target.files, false)}
        />
        <input
          ref={(el) => {
            folderInputRef.current = el;
            el?.setAttribute("webkitdirectory", "");
          }}
          type="file"
          multiple
          className="hidden"
          onChange={(ev) => void addFiles(ev.target.files, true)}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => filesInputRef.current?.click()} className="btn-rose text-xs">
            Add files
          </button>
          <button type="button" disabled={busy} onClick={() => folderInputRef.current?.click()} className="btn-ghost text-xs">
            Add a whole folder
          </button>
        </div>
        <p className="mt-2 text-xs text-ink-500">
          Max 25MB each, up to {MAX_FILES_PER_BATCH} at a time. Picking a whole folder works on computers
          and some phones; if yours doesn't offer it, use Add files and select several.
        </p>
      </div>

      <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
        Sending a copy to a drive or cloud puts it outside this app's lock. Anyone who can open that
        account or shares it with you could see it — only use an account that is yours alone.
      </p>

      {status && (
        <p role="status" aria-live="polite" className="mt-3 text-sm font-medium text-ink-800">
          {status}
        </p>
      )}

      <div className="mt-5 space-y-3">
        {groups.length === 0 && <p className="text-sm text-ink-500">No evidence files saved yet.</p>}
        {groups.map((group) => {
          const key = group.folder || "__none";
          const isOpen = openFolders[group.folder] ?? false;
          return (
            <div key={key} className="rounded-xl border border-ink-200">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFolders((o) => ({ ...o, [group.folder]: !isOpen }))}
                  className="min-w-0 text-left"
                >
                  <span className="block truncate text-sm font-semibold text-ink-900">
                    <span aria-hidden="true">{isOpen ? "📂 " : "📁 "}</span>
                    {group.folder ? (
                      <span data-no-translate>{group.folder}</span>
                    ) : (
                      <span>Not in a folder</span>
                    )}
                  </span>
                  <span className="text-xs text-ink-500">
                    {group.items.length} file{group.items.length === 1 ? "" : "s"}
                  </span>
                </button>
                <span className="shrink-0 text-ink-400" aria-hidden="true">
                  {isOpen ? "▲" : "▼"}
                </span>
              </div>
              {isOpen && (
                <div className="border-t border-ink-200 p-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void send(group.items, group.folder)}
                      className={pill}
                    >
                      ↗ Send {group.folder ? "whole folder" : "all"} to drive / cloud
                    </button>
                    {group.folder && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setMoving({ key: `folder:${key}`, value: group.folder })}
                        className={pill}
                      >
                        Rename folder
                      </button>
                    )}
                  </div>
                  {moveForm(`folder:${key}`, group.items, "New folder name")}
                  <ul className="mt-3 divide-y divide-ink-200/70">
                    {group.items.map((item) => (
                      <li key={item.path} className="py-2">
                        <p className="break-words text-sm text-ink-800" data-no-translate>
                          📎 {item.name}
                        </p>
                        <p className="text-xs text-ink-500">
                          {new Date(item.createdAt).toLocaleDateString()}
                          {formatBytes(item.size) ? ` · ${formatBytes(item.size)}` : ""}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <button type="button" disabled={busy} onClick={() => void send([item], "")} className={pill}>
                            ↗ Send to drive / cloud
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setMoving({ key: `file:${item.path}`, value: item.folder })}
                            className={pill}
                          >
                            Move to folder
                          </button>
                          {confirmDelete === item.path ? (
                            <>
                              <span className="text-xs font-semibold text-rose-700">Delete forever?</span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void remove(item)}
                                className="rounded-full bg-rose-600 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
                              >
                                Yes, delete
                              </button>
                              <button type="button" onClick={() => setConfirmDelete(null)} className={pill}>
                                Keep
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(item.path)}
                              className="text-xs text-rose-600 underline"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        {moveForm(`file:${item.path}`, [item], "Folder for this file")}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
