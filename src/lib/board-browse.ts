export type BoardSort = "newest" | "oldest";
export const BOARD_PAGE_SIZE = 12;
export function notebookBoardVisibility(board: "pages" | "notebooks"): { hidden: false; shared?: true } {
  return board === "notebooks" ? { hidden: false, shared: true } : { hidden: false };
}
export type BoardBrowseOptions = { board: "pages" | "notebooks"; topics: string[]; sort: BoardSort; page: number };
export function validateBoardSearch(search: Record<string, unknown>): { board?: string; topics?: string[]; sort?: string; page?: number } {
  return {
    ...(typeof search["board"] === "string" ? { board: search["board"] } : {}),
    ...(Array.isArray(search["topics"]) ? { topics: search["topics"].filter((v): v is string => typeof v === "string").slice(0, 30) } : {}),
    ...(typeof search["sort"] === "string" ? { sort: search["sort"] } : {}),
    ...(typeof search["page"] === "number" && Number.isFinite(search["page"]) ? { page: search["page"] } : {}),
  };
}
export function boardBrowseOptions(search: ReturnType<typeof validateBoardSearch>): BoardBrowseOptions {
  return { board: search.board === "notebooks" ? "notebooks" : "pages", topics: (search.topics ?? []).filter((v) => v.length <= 100), sort: search.sort === "oldest" ? "oldest" : "newest", page: Math.min(100000, Math.max(1, Math.floor(search.page ?? 1))) };
}
type SharedPage = { id: string; content: string; trigger_warnings: string[]; created_at: string; shared_at: string | null; share_as: string; pinned_at: string | null };
export function pageBoardStory<T extends { id: string; title: string; shared?: boolean; trigger_warnings: string[]; pages: SharedPage[] }>(notebook: T, page: SharedPage, nickname: string): Omit<T, "kind"> & { id: string; notebookId: string; kind: "pages"; pages: SharedPage[]; preview: string; created_at: string; shared_at: string | null; share_as: string; author: string; trigger_warnings: string[] } {
  return { ...notebook, title: notebook.shared === false ? "Shared page" : notebook.title, id: page.id, notebookId: notebook.id, kind: "pages" as const, pages: [page], preview: page.content.slice(0, 240), created_at: page.created_at, shared_at: page.shared_at, share_as: page.share_as, author: page.share_as === "nickname" ? nickname : "Anonymous", trigger_warnings: [...new Set([...notebook.trigger_warnings, ...page.trigger_warnings])] };
}
export const BOARD_TOPIC_OPTIONS = ["Sexual abuse", "Physical abuse", "Emotional / verbal abuse", "Financial abuse", "Neglect", "Abandonment", "Coercive control", "Stalking / harassment", "Childhood abuse", "Trafficking / exploitation", "Spiritual / religious abuse", "Other"];
type BrowseStory = { id: string; topics: string[]; shared_at: string | null; created_at: string };

export function storyDate(story: Pick<BrowseStory, "shared_at" | "created_at">) {
  return story.shared_at || story.created_at;
}

export function boardTopics(stories: BrowseStory[]) {
  return [...new Set([...BOARD_TOPIC_OPTIONS, ...stories.flatMap((story) => story.topics)])].sort((a, b) => a.localeCompare(b));
}

export function browseStories<T extends BrowseStory>(stories: T[], topics: string[], sort: BoardSort): T[] {
  return stories.filter((story) => !topics.length || topics.some((topic) => story.topics.includes(topic)))
    .sort((a, b) => {
      const difference = Date.parse(storyDate(a)) - Date.parse(storyDate(b));
      return (sort === "newest" ? -difference : difference) || a.id.localeCompare(b.id);
    });
}