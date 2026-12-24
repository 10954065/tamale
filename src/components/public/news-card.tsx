import Image from "next/image";
import Link from "next/link";
import { LogoMark } from "@/components/brand/logo-mark";
import { formatDate, humanize } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PublicNewsSummary } from "@/services/public/content";

export function NewsCover({ url, className, priority = false }: { url: string | null; className?: string; priority?: boolean }) {
  return (
    <div className={cn("relative overflow-hidden bg-forest-900", className)}>
      {url ? (
        <Image
          src={url}
          alt=""
          fill
          priority={priority}
          sizes="(min-width: 1024px) 40vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      ) : (
        <>
          <div className="absolute inset-0 pattern-sirigu" aria-hidden />
          <LogoMark className="absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 opacity-40" aria-hidden />
        </>
      )}
    </div>
  );
}

export function NewsCard({ article, featured = false }: { article: PublicNewsSummary; featured?: boolean }) {
  return (
    <Link
      href={`/news/${article.slug}`}
      className={cn(
        "group flex overflow-hidden rounded-xl border border-sand-400/70 bg-white transition-shadow hover:shadow-lg hover:shadow-forest-900/10 focus-visible:ring-2 focus-visible:ring-gold-500",
        featured ? "flex-col lg:col-span-2 lg:flex-row" : "flex-col",
      )}
    >
      <NewsCover url={article.coverUrl} className={featured ? "aspect-[16/9] lg:aspect-auto lg:w-3/5" : "aspect-[16/9]"} priority={featured} />
      <div className={cn("flex flex-1 flex-col p-5", featured && "lg:p-8")}>
        <p className="text-xs font-bold uppercase tracking-wider text-gold-700">
          {humanize(article.category)} · <time dateTime={article.publishedAt.toISOString()}>{formatDate(article.publishedAt)}</time>
        </p>
        <h3
          className={cn(
            "mt-2 font-display font-extrabold uppercase leading-tight text-forest-950 group-hover:text-forest-700",
            featured ? "text-3xl" : "text-xl",
          )}
        >
          {article.title}
        </h3>
        {article.excerpt ? (
          <p className={cn("mt-3 text-sm text-charcoal-500", featured ? "line-clamp-4" : "line-clamp-3")}>{article.excerpt}</p>
        ) : null}
        <span className="mt-auto pt-4 font-display text-sm font-bold uppercase tracking-wider text-forest-800">Read more →</span>
      </div>
    </Link>
  );
}
