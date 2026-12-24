import type { Metadata } from "next";
import { Suspense } from "react";
import { Newspaper } from "lucide-react";
import { NewsCard } from "@/components/public/news-card";
import { PageHero } from "@/components/public/page-hero";
import { CardGridSkeleton } from "@/components/public/skeletons";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { listPublishedNews } from "@/services/public/content";

export const metadata: Metadata = {
  title: "News",
  description: "Official news, announcements and match reports from the organisers.",
};

async function NewsList() {
  const news = await listPublishedNews();
  if (!news.ok) return <DataUnavailable what="News" />;
  if (news.data.length === 0) {
    return <EmptyState icon={<Newspaper className="size-6" aria-hidden />} title="No news yet" description="Official updates will be published here." />;
  }
  const featured = news.data.find((article) => article.isFeatured) ?? news.data[0];
  const rest = news.data.filter((article) => article.id !== featured.id);
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <NewsCard article={featured} featured />
      {rest.map((article) => (
        <NewsCard key={article.id} article={article} />
      ))}
    </div>
  );
}

export default function NewsPage() {
  return (
    <>
      <PageHero eyebrow="Newsroom" title="News" description="Announcements, match reports and features from the organising committee." />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Suspense fallback={<CardGridSkeleton />}>
          <NewsList />
        </Suspense>
      </div>
    </>
  );
}
