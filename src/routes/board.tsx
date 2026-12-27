import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { StoriesBoard } from "@/components/StoriesBoard";
import cork from "@/assets/corkboard.png.asset.json";
import { boardBrowseOptions, validateBoardSearch } from "@/lib/board-browse";

export const Route = createFileRoute("/board")({
  staticData: { sitemap: true },
  validateSearch: validateBoardSearch,
  head: () => ({
    meta: [
      { title: "The Board — MrsANONymous.org" },
      { name: "description", content: "Read anonymous, blurred stories from women and girls. No identifying details, no comments, just community." },
      { property: "og:title", content: "The Board — MrsANONymous.org" },
      { property: "og:description", content: "Read anonymous, blurred stories from women and girls. No identifying details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BoardPage,
});

function BoardPage() {
  const { isAdmin } = useAuth();
  const options = boardBrowseOptions(Route.useSearch());
  const navigate = Route.useNavigate();
  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${cork.url})` }}
    >
      <div className="mx-auto max-w-[1600px] px-6 py-14 lg:px-16">
        <div className="mb-10 text-center">
          <span className="hand-note text-2xl text-ink-900">you are not alone</span>
          <h1 className="mt-2 font-serif text-4xl text-ink-900 drop-shadow-sm">The Boards</h1>
          <p className="mx-auto mt-4 max-w-2xl text-ink-800">
            Two cork boards for shared pages and notebooks. Browse by topic and reveal a post only when you feel ready.
            Posts are anonymous unless the writer chooses their nickname. React only if it feels safe.
          </p>
        </div>
        <StoriesBoard options={options} onOptionsChange={(next) => { void navigate({ search: next, replace: true }); }} />
        {isAdmin && <div className="mt-6 text-center"><Button asChild><Link to="/admin/moderation">Moderate board posts</Link></Button></div>}
      </div>
    </div>
  );
}
