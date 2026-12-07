import { useEffect, useState } from "react";
import {
  fetchRecommendationFeed,
  type RecommendationFeed
} from "@intentview/core";

const feedUrl = import.meta.env.VITE_RECOMMENDATIONS_URL;

export default function App() {
  const [feed, setFeed] = useState<RecommendationFeed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!feedUrl) {
      setError("Set VITE_RECOMMENDATIONS_URL to the public recommendations.json URL.");
      setLoading(false);
      return;
    }

    let active = true;
    fetchRecommendationFeed(feedUrl)
      .then((result) => {
        if (active) setFeed(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load recommendations.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto max-w-4xl p-8 text-slate-900">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">IntentView</h1>
        <p className="mt-2 text-slate-600">Intentional YouTube curation.</p>
      </header>
      {loading && <p className="text-slate-600" role="status">Loading recommendations…</p>}
      {error && <p className="rounded-lg bg-red-50 p-4 text-red-700" role="alert">{error}</p>}
      {feed && (
        <>
          <p className="text-sm text-slate-500">
            Updated {new Date(feed.generatedAt).toLocaleString()}
          </p>
          {feed.categories.map((category) => (
            <section
              key={category.id}
              className="my-8"
              aria-labelledby={`category-${category.id}`}
            >
              <h2 className="mb-4 text-xl font-semibold" id={`category-${category.id}`}>
                {category.title}
              </h2>
              {category.recommendations.length === 0 ? (
                <p className="text-slate-600">No recommendations in this category yet.</p>
              ) : (
                <ul className="space-y-4">
                  {category.recommendations.map((video) => (
                    <li
                      key={video.videoId}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <a
                        className="font-semibold text-blue-700 hover:text-blue-900"
                        href={video.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {video.title}
                      </a>
                      <p className="mt-1 text-sm text-slate-600">{video.channelTitle}</p>
                      <p className="mt-3 text-slate-700">{video.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </>
      )}
    </main>
  );
}
