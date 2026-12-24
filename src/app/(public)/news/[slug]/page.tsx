import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Markdown } from "@/components/public/markdown";
import { NewsCover } from "@/components/public/news-card";
import { DataUnavailable } from "@/components/public/states";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateLong, humanize } from "@/lib/format";
import { getPublishedArticle } from "@/services/public/content";

export async function generateMetadata({ params }: PageProps<"/news/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article.ok || !article.data) return { title: "News" };
  return {
    title: article.data.title,
    description: article.data.excerpt ?? undefined,
    openGraph: { type: "article", title: article.data.title, publishedTime: article.data.publishedAt.toISOString() },
  };
}

async function Article({ params }: Pick<PageProps<"/news/[slug]">, "params">) {
  const { slug } = await params;
  const result = await getPublishedArticle(slug);
  if (!result.ok) return <DataUnavailable what="This article" />;
  const article = result.data;
  if (!article) notFound();
  return (
    <article>
      <p className="font-display text-sm font-bold uppercase tracking-[0.25em] text-gold-700">{humanize(article.category)}</p>
      <h1 className="mt-3 text-4xl font-extrabold uppercase leading-[0.95] text-forest-950 sm:text-5xl">{article.title}</h1>
      <p className="mt-4 text-sm text-charcoal-500">
        <time dateTime={article.publishedAt.toISOString()}>{formatDateLong(article.publishedAt)}</time>
        {article.author ? ` · ${article.author}` : ""}
      </p>
      {article.coverUrl ? <NewsCover url={article.coverUrl} priority className="mt-8 aspect-[16/9] rounded-xl" /> : null}
      {article.excerpt ? <p className="mt-8 text-xl font-medium leading-relaxed text-forest-900">{article.excerpt}</p> : null}
      <Markdown className="mt-2">{article.body}</Markdown>
    </article>
  );
}

export default function ArticlePage({ params }: PageProps<"/news/[slug]">) {
  return (
    <div className="relative">
      <div className="h-3 bg-forest-900 pattern-sirigu" aria-hidden />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Link href="/news" className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 hover:text-gold-700">
          <ArrowLeft className="size-4" aria-hidden /> All news
        </Link>
        <div className="mt-8">
          <Suspense
            fallback={
              <div className="space-y-4" aria-busy="true">
                <Skeleton className="h-4 w-32 bg-sand-300/70" />
                <Skeleton className="h-12 w-full bg-sand-300/70" />
                <Skeleton className="h-64 w-full bg-sand-300/70" />
              </div>
            }
          >
            <Article params={params} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
