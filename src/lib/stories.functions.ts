import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getCookie, setCookie } from "@tanstack/react-start/server";
import type { Database } from "@/integrations/supabase/types";
import { orderPages } from "./board-options";
import { BOARD_PAGE_SIZE, pageBoardStory, notebookBoardVisibility } from "./board-browse";

const REACTIONS = [
  { key: "strong", label: "Strong", emoji: "🌿" },
  { key: "proud", label: "Proud", emoji: "🌸" },
  { key: "gotthis", label: "Got This", emoji: "💪" },
  { key: "thankyou", label: "Thank You", emoji: "🙏" },
  { key: "warrior", label: "Warrior", emoji: "🛡️" },
  { key: "love", label: "Love", emoji: "💜" },
  { key: "notalone", label: "Not Alone", emoji: "🤝" },
  { key: "brave", label: "Brave", emoji: "🔥" },
];

const SESSION_COOKIE = "mrsanon_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

const sendReactionSchema = z.object({
  notebookId: z.string().uuid(),
  reaction: z.string().min(1).max(32),
});

const storyIdSchema = z.object({ id: z.string().uuid() });

function getSessionId(): string {
  let sessionId = getCookie(SESSION_COOKIE);
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    setCookie(SESSION_COOKIE, sessionId, {
      maxAge: COOKIE_MAX_AGE,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
  }
  return sessionId;
}

export const listSharedStories = createServerFn({ method: "GET" })
.inputValidator((data) => z.object({
  board: z.enum(["pages", "notebooks"]),
  topics: z.array(z.string().max(100)).max(30),
  sort: z.enum(["newest", "oldest"]),
  page: z.number().int().min(1).max(100000),
}).parse(data))
.handler(async ({ data }) => {
  const sessionId = getSessionId();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: blocks } = await supabaseAdmin
    .from("story_blocks")
    .select("owner_id")
    .eq("session_id", sessionId);
  const blockedOwners = new Set((blocks || []).map((b: { owner_id: string }) => b.owner_id));

  const ascending = data.sort === "oldest";
  const start = (data.page - 1) * BOARD_PAGE_SIZE;
  let pageIds: string[] = [];
  let notebookIds: string[] = [];
  let total = 0;

  if (data.board === "pages") {
    // Pages are shared independently; hidden notebooks still suppress every page for moderation.
    let query = supabaseAdmin.from("entries")
      .select("id, notebook_id, notebooks!inner(id, shared, hidden, topics, owner_id)", { count: "exact" })
      .eq("shared", true).eq("notebooks.hidden", false);
    if (data.topics.length) query = query.overlaps("notebooks.topics", data.topics);
    if (blockedOwners.size) query = query.not("notebooks.owner_id", "in", `(${[...blockedOwners].join(",")})`);
    const { data: pages, error, count } = await query
      .order("shared_at", { ascending, nullsFirst: false })
      .order("created_at", { ascending }).order("id", { ascending })
      .range(start, start + BOARD_PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    total = count ?? 0;
    pageIds = (pages ?? []).map((page) => page.id);
    notebookIds = [...new Set((pages ?? []).map((page) => page.notebook_id))];
    if (!notebookIds.length) return { stories: [], total };
  }

  let query = supabaseAdmin.from("notebooks").select("*", { count: "exact" })
    .match(notebookBoardVisibility(data.board));
  if (data.board === "pages") query = query.in("id", notebookIds);
  else {
    if (data.topics.length) query = query.overlaps("topics", data.topics);
    if (blockedOwners.size) query = query.not("owner_id", "in", `(${[...blockedOwners].join(",")})`);
    query = query.order("shared_at", { ascending, nullsFirst: false })
      .order("created_at", { ascending }).order("id", { ascending })
      .range(start, start + BOARD_PAGE_SIZE - 1);
  }
  const { data: notebooks, error: nbError, count } = await query;
  if (nbError) throw new Error(nbError.message);
  if (data.board === "notebooks") total = count ?? 0;
  const stories = (notebooks ?? []).filter((s) => !blockedOwners.has(s.owner_id));
  if (!stories.length) return { stories: [], total };
  const ids = stories.map((s) => s.id);

  const { data: profileRows } = await supabaseAdmin
    .from("profiles")
    .select("id, nickname")
    .in("id", Array.from(new Set(stories.map((s) => s.owner_id))));
  const nicknameMap = new Map<string, string>(
    (profileRows || []).map((p: { id: string; nickname: string }) => [p.id, p.nickname]),
  );

  let entriesQuery = supabaseAdmin.from("entries")
    .select("id, notebook_id, content, trigger_warnings, pinned_at, created_at, shared_at, share_as")
    .in("notebook_id", ids).eq("shared", true);
  if (data.board === "pages") entriesQuery = entriesQuery.in("id", pageIds);
  const [{ data: entries, error: entriesError }, { data: reactionEvents, error: reactionsError }] = await Promise.all([
    entriesQuery,
    supabaseAdmin.from("reaction_events").select("notebook_id, reaction, session_id").in("notebook_id", ids),
  ]);

  if (entriesError) throw new Error(entriesError.message);
  if (reactionsError) throw new Error(reactionsError.message);

  const firstEntryMap = new Map<string, string>();
  (entries || []).forEach((row: { notebook_id: string; content: string }) => {
    if (!firstEntryMap.has(row.notebook_id)) {
      firstEntryMap.set(row.notebook_id, row.content.slice(0, 240));
    }
  });

  const countsMap = new Map<string, Map<string, number>>();
  const reactedMap = new Map<string, Set<string>>();
  (reactionEvents || []).forEach((row: { notebook_id: string; reaction: string; session_id: string }) => {
    if (!countsMap.has(row.notebook_id)) countsMap.set(row.notebook_id, new Map());
    const m = countsMap.get(row.notebook_id);
    m?.set(row.reaction, (m.get(row.reaction) || 0) + 1);

    if (row.session_id === sessionId) {
      if (!reactedMap.has(row.notebook_id)) reactedMap.set(row.notebook_id, new Set());
      reactedMap.get(row.notebook_id)?.add(row.reaction);
    }
  });

  const notebookStories = stories.map((s) => {
    const counts = countsMap.get(s.id);
    const myReactions = reactedMap.get(s.id);
    return {
      id: s.id,
      notebookId: s.id,
      kind: "notebooks" as const,
      shared: s.shared,
      title: s.title,
      color: s.color,
      topics: s.topics || [],
      share_as: s.share_as,
      author: s.share_as === "nickname" ? nicknameMap.get(s.owner_id) || "Anonymous" : "Anonymous",
      created_at: s.created_at,
      shared_at: s.shared_at,
      preview: firstEntryMap.get(s.id) || "",
      trigger_warnings: [...new Set([...(s.trigger_warnings ?? []), ...(entries ?? []).filter((page) => page.notebook_id === s.id).flatMap((page) => page.trigger_warnings ?? [])])],
      pages: orderPages((entries ?? []).filter((page) => page.notebook_id === s.id)).map((page) => ({ id: page.id, content: page.content, pinned_at: page.pinned_at, trigger_warnings: page.trigger_warnings, shared_at: page.shared_at, created_at: page.created_at, share_as: page.share_as })),
      reactions: REACTIONS.map((r) => ({
        ...r,
        count: counts?.get(r.key) || 0,
        active: myReactions?.has(r.key) || false,
      })),
    };
  });
  if (data.board === "notebooks") return { stories: notebookStories, total };
  const mapped = notebookStories.flatMap((story) => story.pages.map((page) =>
    pageBoardStory({ ...story, trigger_warnings: stories.find((s) => s.id === story.id)?.trigger_warnings ?? [] }, page, nicknameMap.get(stories.find((s) => s.id === story.id)?.owner_id ?? "") ?? "Anonymous"),
  ));
  // Preserve the database's global page ordering, independently of notebook pinning.
  const byId = new Map(mapped.map((story) => [story.id, story]));
  return { stories: pageIds.flatMap((id) => { const story = byId.get(id); return story ? [story] : []; }), total };
});

export const getSharedStory = createServerFn({ method: "GET" })
  .inputValidator((data) => storyIdSchema.parse(data))
  .handler(async ({ data }) => {
    const sessionId = getSessionId();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: notebook, error: nbError } = await supabaseAdmin
      .from("notebooks")
      .select("*")
      .eq("id", data.id)
      .eq("shared", true)
      .eq("hidden", false)
      .single();
    if (nbError || !notebook) throw new Error("Story not found");

    const story = notebook as Database["public"]["Tables"]["notebooks"]["Row"];

    let authorNickname: string | null = null;
    if (story.share_as === "nickname") {
      const { data: prof } = await supabaseAdmin
        .from("profiles")
        .select("nickname")
        .eq("id", story.owner_id)
        .maybeSingle();
      authorNickname = prof?.nickname ?? null;
    }

    const [{ data: entries }, { data: reactionEvents }] = await Promise.all([
      supabaseAdmin.from("entries").select("*").eq("notebook_id", data.id).eq("shared", true).order("created_at", { ascending: false }),
      supabaseAdmin.from("reaction_events").select("reaction, session_id").eq("notebook_id", data.id),
    ]);

    const counts = new Map<string, number>();
    const myReactions = new Set<string>();
    (reactionEvents || []).forEach((row: { reaction: string; session_id: string }) => {
      counts.set(row.reaction, (counts.get(row.reaction) || 0) + 1);
      if (row.session_id === sessionId) myReactions.add(row.reaction);
    });

    return {
      id: story.id,
      title: story.title,
      color: story.color,
      topics: story.topics || [],
      share_as: story.share_as,
      author: authorNickname || "Anonymous",
      created_at: story.created_at,
      shared_at: story.shared_at,
      trigger_warnings: story.trigger_warnings,
      entries: orderPages(entries || []).map((e) => ({
        id: e.id,
        content: e.content,
        mood: e.mood,
        created_at: e.created_at,
        trigger_warnings: e.trigger_warnings,
        pinned_at: e.pinned_at,
      })),
      reactions: REACTIONS.map((r) => ({
        ...r,
        count: counts.get(r.key) || 0,
        active: myReactions.has(r.key) || false,
      })),
    };
  });

export const sendReaction = createServerFn({ method: "POST" })
  .inputValidator((data) => sendReactionSchema.parse(data))
  .handler(async ({ data }) => {
    const sessionId = getSessionId();
    const reaction = data.reaction.trim().toLowerCase();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing } = await supabaseAdmin
      .from("reaction_events")
      .select("id")
      .eq("notebook_id", data.notebookId)
      .eq("session_id", sessionId)
      .eq("reaction", reaction)
      .maybeSingle();

    if (existing) {
      await supabaseAdmin.from("reaction_events").delete().eq("id", existing.id);
    } else {
      await supabaseAdmin.from("reaction_events").insert({
        notebook_id: data.notebookId,
        session_id: sessionId,
        reaction,
      });
    }

    const { data: reactionEvents } = await supabaseAdmin
      .from("reaction_events")
      .select("reaction, session_id")
      .eq("notebook_id", data.notebookId);

    const counts = new Map<string, number>();
    const myReactions = new Set<string>();
    (reactionEvents || []).forEach((row: { reaction: string; session_id: string }) => {
      counts.set(row.reaction, (counts.get(row.reaction) || 0) + 1);
      if (row.session_id === sessionId) myReactions.add(row.reaction);
    });

    return {
      notebookId: data.notebookId,
      reactions: REACTIONS.map((r) => ({
        ...r,
        count: counts.get(r.key) || 0,
        active: myReactions.has(r.key) || false,
      })),
    };
  });

export const storyReactions = REACTIONS;
