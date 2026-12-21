/** Browser-safe rules for organising journal evidence into folders. */

export const MAX_FOLDER_NAME = 60;
export const MAX_EVIDENCE_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_FILES_PER_BATCH = 50;

export type StoredAttachment = {
  path: string;
  name: string;
  type?: string;
  size?: number;
  folder?: string;
};

export type EvidenceItem = {
  entryId: string;
  createdAt: string;
  path: string;
  name: string;
  type: string;
  size: number;
  folder: string;
};

export type EvidenceSource = {
  id: string;
  created_at: string;
  attachments?: StoredAttachment[] | null;
};

/** A folder name a person typed: one line, no path separators, bounded length. */
export function cleanFolderName(raw: string | null | undefined): string {
  return (raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[\\/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_FOLDER_NAME)
    .trim();
}

/** The top folder of a file picked through a whole-folder upload. */
export function folderFromRelativePath(relativePath: string | null | undefined): string {
  const parts = (relativePath ?? "").split("/").filter(Boolean);
  return parts.length > 1 ? cleanFolderName(parts[0]) : "";
}

export function collectEvidence(entries: EvidenceSource[]): EvidenceItem[] {
  const items: EvidenceItem[] = [];
  for (const entry of entries) {
    for (const a of entry.attachments ?? []) {
      if (!a?.path) continue;
      items.push({
        entryId: entry.id,
        createdAt: entry.created_at,
        path: a.path,
        name: a.name || "file",
        type: a.type ?? "",
        size: a.size ?? 0,
        folder: cleanFolderName(a.folder),
      });
    }
  }
  return items;
}

/** Named folders A–Z, then files with no folder last. */
export function groupByFolder(items: EvidenceItem[]): { folder: string; items: EvidenceItem[] }[] {
  const map = new Map<string, EvidenceItem[]>();
  for (const item of items) {
    const list = map.get(item.folder) ?? [];
    list.push(item);
    map.set(item.folder, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => {
      if (a === b) return 0;
      if (a === "") return 1;
      if (b === "") return -1;
      return a.localeCompare(b, undefined, { sensitivity: "base" });
    })
    .map(([folder, list]) => ({ folder, items: list }));
}

/** A file name that is safe to hand to another app or put inside an archive. */
export function safeFileName(name: string | null | undefined): string {
  const cleaned = (name ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "");
  return cleaned.slice(-120) || "file";
}

/** Two files with the same name must not overwrite each other when exported together. */
export function uniqueFileNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((raw) => {
    const name = safeFileName(raw);
    const dot = name.lastIndexOf(".");
    const base = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : "";
    let candidate = name;
    let n = 2;
    while (used.has(candidate.toLowerCase())) {
      candidate = `${base} (${n})${ext}`;
      n += 1;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

/** Archive names stay neutral: nothing about the app or about evidence. */
export function archiveName(folder: string): string {
  const base = safeFileName(cleanFolderName(folder)) ;
  return `${folder && base !== "file" ? base : "files"}.zip`;
}

export function formatBytes(size: number): string {
  if (!Number.isFinite(size) || size <= 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
