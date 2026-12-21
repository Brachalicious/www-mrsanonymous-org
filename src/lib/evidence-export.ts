import { supabase } from "@/integrations/supabase/client";
import { archiveName, uniqueFileNames } from "@/lib/evidence-files";

/** Upload one private evidence file under the signed-in owner's own storage folder. */
export async function uploadEvidence(userId: string, file: Blob, filename: string, contentType: string) {
  // Never put the original filename in a storage key.
  const dot = filename.lastIndexOf(".");
  const ext = (dot > 0 ? filename.slice(dot + 1) : "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 10);
  const path = `${userId}/${crypto.randomUUID()}${ext ? `.${ext}` : ""}`;
  const { error } = await supabase.storage.from("evidence").upload(path, file, {
    contentType,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return path;
}

export async function removeUploadedEvidence(paths: string[]) {
  if (paths.length) await supabase.storage.from("evidence").remove(paths);
}

/** Read saved evidence back as real files, ready to hand to another app. */
export async function loadEvidenceFiles(
  items: { path: string; name: string; type: string }[],
): Promise<File[]> {
  const names = uniqueFileNames(items.map((i) => i.name));
  const files: File[] = [];
  for (const [index, item] of items.entries()) {
    const { data, error } = await supabase.storage.from("evidence").download(item.path);
    if (error || !data) throw new Error(`Could not open "${item.name}".`);
    files.push(
      new File([data], names[index] ?? "file", {
        type: item.type || data.type || "application/octet-stream",
      }),
    );
  }
  return files;
}

function saveToDevice(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export type SendResult = "shared" | "downloaded" | "cancelled";

/**
 * Hand files to the device share menu (Drive, iCloud, Files, email…). Where sharing
 * files is unavailable, save a copy to the device instead: one file as itself,
 * several as a single archive.
 */
export async function sendEvidenceFiles(files: File[], folder: string): Promise<SendResult> {
  if (files.length === 0) return "cancelled";
  const nav = navigator as Navigator & {
    canShare?: (d: ShareData) => boolean;
    share?: (d: ShareData) => Promise<void>;
  };
  try {
    if (nav.share && nav.canShare?.({ files })) {
      await nav.share({ files });
      return "shared";
    }
  } catch (err) {
    if ((err as Error)?.name === "AbortError") return "cancelled";
    // Any other failure (for example the tap expired while files loaded): save a copy instead.
  }
  const first = files[0];
  if (files.length === 1 && first) {
    saveToDevice(first, first.name);
    return "downloaded";
  }
  const { zipSync } = await import("fflate");
  const input: Record<string, Uint8Array> = {};
  for (const f of files) input[f.name] = new Uint8Array(await f.arrayBuffer());
  const zipped = zipSync(input, { level: 0 });
  saveToDevice(new Blob([zipped as BlobPart], { type: "application/zip" }), archiveName(folder));
  return "downloaded";
}
