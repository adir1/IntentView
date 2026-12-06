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
    <main>
      <header>
        <h1>IntentView</h1>
        <p>Intentional YouTube curation.</p>
      </header>
      {loading && <p role="status">Loading recommendations…</p>}
      {error && <p role="alert">{error}</p>}
      {feed && (
        <>
          <p>Updated {new Date(feed.generatedAt).toLocaleString()}</p>
          {feed.categories.map((category) => (
            <section key={category.id} aria-labelledby={`category-${category.id}`}>
              <h2 id={`category-${category.id}`}>{category.title}</h2>
              {category.recommendations.length === 0 ? (
                <p>No recommendations in this category yet.</p>
              ) : (
                <ul>
                  {category.recommendations.map((video) => (
                    <li key={video.videoId}>
                      <a href={video.url} target="_blank" rel="noreferrer">
                        {video.title}
                      </a>
                      <p>{video.channelTitle}</p>
                      <p>{video.description}</p>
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
