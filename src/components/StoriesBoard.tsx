import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listSharedStories, sendReaction } from "@/lib/stories.functions";
import { Eye, EyeOff, AlertTriangle, Flag, Ban, BookOpen, FileText, RefreshCw } from "lucide-react";
import { reportStory, blockStoryAuthor, REPORT_REASONS } from "@/lib/moderation.functions";
import { Button } from "@/components/ui/button";
import { Pin, ChevronLeft, ChevronRight } from "lucide-react";
import { BOARD_TOPIC_OPTIONS, BOARD_PAGE_SIZE, storyDate, type BoardBrowseOptions } from "@/lib/board-browse";
import { getCoverStyle } from "@/lib/notebook-covers";

export function StoriesBoard({ options, onOptionsChange }: { options: BoardBrowseOptions; onOptionsChange: (next: BoardBrowseOptions) => void }) {
  const queryClient = useQueryClient();
  const fetchStories = useServerFn(listSharedStories);
  const react = useServerFn(sendReaction);
  const { board, topics: selectedTopics, sort, page } = options;
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["shared-stories", options],
    queryFn: () => fetchStories({ data: options }),
    refetchOnMount: "always",
  });
  const stories = data?.stories ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / BOARD_PAGE_SIZE));
  const topics = [...new Set([...BOARD_TOPIC_OPTIONS, ...selectedTopics, ...stories.flatMap((story) => story.topics)])].sort((a, b) => a.localeCompare(b));
  const change = (next: Partial<BoardBrowseOptions>) => onOptionsChange({ ...options, page: 1, ...next });
  const mutation = useMutation({
    mutationFn: react,
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["shared-stories"] }); },
  });

  return (
    <div>
      <div role="tablist" aria-label="Community boards" className="mb-6 grid grid-cols-2 gap-3">
        {(["pages", "notebooks"] as const).map((kind) => <Button key={kind} role="tab" id={`board-tab-${kind}`} aria-selected={board === kind} aria-controls="community-board-posts" variant={board === kind ? "default" : "outline"} className="h-auto min-h-14 gap-2 text-base" onClick={() => change({ board: kind })}>{kind === "pages" ? <FileText className="h-5 w-5" /> : <BookOpen className="h-5 w-5" />}{kind === "pages" ? "Pages" : "Notebooks"}</Button>)}
      </div>
      <section role="tabpanel" id="community-board-posts" aria-labelledby={`board-tab-${board}`}>
        <div className="mb-8 space-y-4 rounded-xl border border-border bg-background/95 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-serif text-2xl text-foreground">{board === "pages" ? "Pages cork board" : "Notebooks cork board"}</h2><p className="mt-1 text-sm text-muted-foreground">{board === "pages" ? "Individual shared pages, organized by their notebook’s topics." : "Shared notebooks, with only the pages their writers have made public."}</p></div>
            <Button variant="outline" size="sm" disabled={isFetching} onClick={() => { void refetch(); }}><RefreshCw className="mr-2 h-4 w-4" />Refresh board</Button>
          </div>
          <fieldset>
            <legend className="mb-2 font-semibold text-foreground">Topics of interest</legend>
            <div className="flex flex-wrap gap-2">
              <Button variant={selectedTopics.length ? "outline" : "default"} size="sm" aria-pressed={!selectedTopics.length} onClick={() => change({ topics: [] })}>All topics</Button>
              {topics.map((topic) => <Button key={topic} variant={selectedTopics.includes(topic) ? "default" : "outline"} size="sm" className="h-auto min-h-9 max-w-full whitespace-normal break-words" aria-pressed={selectedTopics.includes(topic)} onClick={() => change({ topics: selectedTopics.includes(topic) ? selectedTopics.filter((value) => value !== topic) : [...selectedTopics, topic] })}>{topic}</Button>)}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 font-semibold text-foreground">Sort by</legend>
            <div className="inline-flex gap-1 rounded-md border border-border bg-background p-1">
              <Button variant={sort === "newest" ? "default" : "ghost"} size="sm" aria-pressed={sort === "newest"} onClick={() => change({ sort: "newest" })}>Most recent</Button>
              <Button variant={sort === "oldest" ? "default" : "ghost"} size="sm" aria-pressed={sort === "oldest"} onClick={() => change({ sort: "oldest" })}>Oldest first</Button>
            </div>
          </fieldset>
          <p role="status" className="text-sm text-foreground">{isLoading ? "Loading posts…" : isError ? "Board could not load. Please try refreshing." : `${total} ${board} · ${selectedTopics.length ? selectedTopics.join(" or ") : "All topics"} · Up to ${BOARD_PAGE_SIZE} per screen`}</p>
        </div>
        {isLoading ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="note-card h-64 animate-pulse" />)}</div> : isError ? <div role="alert" className="note-card p-8 text-center"><p className="mb-4">We couldn’t load this board. Your posts have not been removed.</p><Button variant="outline" onClick={() => { void refetch(); }}>Try again</Button></div> : stories.length === 0 ? <div className="note-card p-8 text-center"><p className="mb-4 text-foreground">{selectedTopics.length ? "No posts match these topics." : `No shared ${board} on this screen yet.`}</p><Button variant="outline" onClick={() => change({ topics: [], page: 1 })}>Clear topic filters</Button></div> : <div className="grid items-start gap-x-10 gap-y-14 px-2 pt-4 pb-6 sm:grid-cols-2 lg:grid-cols-3">{stories.map((story, i) => <StoryCard key={`${board}:${story.id}`} story={story} index={i} onReact={(reaction) => mutation.mutate({ data: { notebookId: story.notebookId, reaction } })} />)}</div>}
        {!isLoading && !isError && total > 0 && <nav aria-label="Board pagination" className="mt-10 flex flex-wrap items-center justify-center gap-4 rounded-lg bg-background/95 p-4"><Button variant="outline" disabled={page <= 1} onClick={() => change({ page: page - 1 })}>Previous posts</Button><span className="text-sm text-foreground">Screen {page} of {pageCount}</span><Button variant="outline" disabled={page >= pageCount} onClick={() => change({ page: page + 1 })}>Next posts</Button></nav>}
      </section>
    </div>
  );
}

function StoryModeration({ notebookId }: { notebookId: string }) {
  const queryClient = useQueryClient();
  const submitReport = useServerFn(reportStory);
  const blockAuthor = useServerFn(blockStoryAuthor);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [done, setDone] = useState<string | null>(null);

  if (done) {
    return <p className="mt-4 text-xs text-ink-500">{done}</p>;
  }

  return (
    <div className="mt-4 border-t border-ink-200 pt-3">
      {!open ? (
        <div className="flex flex-wrap gap-4">
          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1 text-xs text-ink-500 hover:text-rose-600"
          >
            <Flag className="h-3.5 w-3.5" /> Report
          </button>
          <button
            onClick={async () => {
              await blockAuthor({ data: { notebookId } });
              await queryClient.invalidateQueries({ queryKey: ["shared-stories"] });
              setDone("You will no longer see stories from this person.");
            }}
            className="inline-flex items-center gap-1 text-xs text-ink-500 hover:text-rose-600"
          >
            <Ban className="h-3.5 w-3.5" /> Block this person
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-ink-700">Why are you reporting this?</label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm"
          >
            {REPORT_REASONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={2}
            placeholder="Anything else we should know? (optional)"
            className="w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              onClick={async () => {
                await submitReport({ data: { notebookId, reason, details: details || undefined } });
                await queryClient.invalidateQueries({ queryKey: ["shared-stories"] });
                setDone("Thank you. Our team reviews reports within 24 hours.");
              }}
              className="rounded-full bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-600"
            >
              Send report
            </button>
            <button onClick={() => setOpen(false)} className="text-xs text-ink-500 hover:text-ink-700">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const PIN_COLORS = [
  { head: "#dc2626", shine: "#fca5a5" },
  { head: "#111111", shine: "#6b7280" },
  { head: "#ffffff", shine: "#e5e7eb" },
];

function PushPin({ index }: { index: number }) {
  const c = PIN_COLORS[index % PIN_COLORS.length];
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute -top-3 left-1/2 z-10 h-7 w-7 -translate-x-1/2 rounded-full border border-black/25 shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
      style={{ background: `radial-gradient(circle at 32% 30%, ${c.shine}, ${c.head} 65%)` }}
    />
  );
}

function StoryCard({
  story,
  index,
  onReact,
}: {
  story: Awaited<ReturnType<typeof listSharedStories>>["stories"][number];
  index: number;
  onReact: (reaction: string) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const page = story.pages[pageIndex];
  const tilt = [-1.5, 1.2, -0.8, 1.8][index % 4];
  const cover = getCoverStyle(story.color);

  return (
    <article
      data-testid={`board-post-${story.id}`}
      className="relative isolate min-w-0"
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      <PushPin index={index} />
      <div className="torn-page flex min-w-0 flex-col pt-4">
      {story.kind === "notebooks" && <div className={`marble-base ${cover.className} relative mx-5 mb-4 mt-4 flex h-36 flex-col justify-between rounded-r-md border-l-8 border-ink-900 p-4 text-primary-foreground shadow-md`} style={cover.style}><BookOpen className="h-6 w-6" aria-hidden="true" /><span className="rounded-sm bg-paper px-3 py-2 text-center font-serif text-ink-900">Shared notebook · {story.pages.length} {story.pages.length === 1 ? "page" : "pages"}</span></div>}
      <div className="safety-callout flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <p className="text-sm text-ink-700">
          <strong>Trigger warnings</strong><br />{story.trigger_warnings.length ? story.trigger_warnings.join(" · ") : "Abuse-related content; no specific triggers selected."}
        </p>
      </div>
      <div className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-500">
            {story.author}
          </span>
          <Button variant="ghost" size="sm"
            onClick={() => setRevealed((r) => !r)}
            className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700"
            aria-label={revealed ? "Blur story" : "Reveal story"}
          >
            {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {revealed ? "Blur" : "Reveal"}
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {story.shared_at ? "Posted" : "Created"} <time dateTime={storyDate(story)}>{new Date(storyDate(story)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}</time>
        </p>
        {revealed ? <div data-revealed="true"><h3 className="mt-3 break-words font-serif text-xl text-ink-900">{story.title}</h3>
          {page?.pinned_at && <span className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground"><Pin className="h-3 w-3" />Pinned page</span>}
          <p className="mt-3 max-h-96 overflow-y-auto whitespace-pre-wrap break-words leading-relaxed text-foreground">{page?.content || "No shared pages yet."}</p>
          {story.pages.length > 1 && <div className="mt-4 flex items-center justify-between gap-2"><Button variant="outline" size="icon" aria-label="Previous page" disabled={pageIndex === 0} onClick={() => setPageIndex((value) => value - 1)}><ChevronLeft /></Button><span className="text-xs text-muted-foreground">Page {pageIndex + 1} of {story.pages.length}</span><Button variant="outline" size="icon" aria-label="Next page" disabled={pageIndex >= story.pages.length - 1} onClick={() => setPageIndex((value) => value + 1)}><ChevronRight /></Button></div>}
        </div> : <div data-revealed="false" className="mt-3 border-y border-border py-6 text-center text-sm text-muted-foreground">Story hidden · {story.pages.length} shared {story.pages.length === 1 ? "page" : "pages"}</div>}

        {story.topics.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {story.topics.map((topic) => (
              <span
                key={topic}
                className="rounded-full border border-ink-300 bg-cream-100 px-2.5 py-1 text-xs text-ink-700"
              >
                {topic}
              </span>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {story.reactions.map((r) => (
            <button
              key={r.key}
              onClick={() => onReact(r.key)}
              className="reaction-chip"
              data-active={r.active}
              aria-pressed={r.active}
            >
              <span>{r.emoji}</span>
              <span>{r.label}</span>
              <span className="text-ink-500">{r.count}</span>
            </button>
          ))}
        </div>

        <StoryModeration notebookId={story.notebookId} />
      </div>
      </div>
      {story.pages.length > 1 && <><span aria-hidden className="pointer-events-none absolute inset-x-1 -bottom-2 -z-10 h-full rounded-sm border border-border bg-card" /><span aria-hidden className="pointer-events-none absolute inset-x-2 -bottom-4 -z-20 h-full rounded-sm border border-border bg-card" /></>}
    </article>
  );
}
