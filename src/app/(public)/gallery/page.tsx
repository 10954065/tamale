import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Images } from "lucide-react";
import { NewsCover } from "@/components/public/news-card";
import { PageHero } from "@/components/public/page-hero";
import { CardGridSkeleton } from "@/components/public/skeletons";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { formatDate, pluralize } from "@/lib/format";
import { listPublishedGalleries } from "@/services/public/content";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Photos and videos from the tournament.",
};

async function Albums() {
  const galleries = await listPublishedGalleries();
  if (!galleries.ok) return <DataUnavailable what="The gallery" />;
  if (galleries.data.length === 0) {
    return <EmptyState icon={<Images className="size-6" aria-hidden />} title="No albums yet" description="Photos and videos are added by the media team during the tournament." />;
  }
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {galleries.data.map((album) => (
        <Link
          key={album.id}
          href={`/gallery/${album.slug}`}
          className="group overflow-hidden rounded-xl border border-sand-400/70 bg-white transition-shadow hover:shadow-lg hover:shadow-forest-900/10 focus-visible:ring-2 focus-visible:ring-gold-500"
        >
          <NewsCover url={album.coverUrl} className="aspect-[4/3]" />
          <div className="p-5">
            <h2 className="font-display text-xl font-extrabold uppercase leading-tight text-forest-950 group-hover:text-forest-700">{album.title}</h2>
            <p className="mt-1 text-sm text-charcoal-500">
              {album.eventDate ? `${formatDate(album.eventDate)} · ` : ""}
              {pluralize(album.itemCount, "item")}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}

export default function GalleryPage() {
  return (
    <>
      <PageHero eyebrow="Media" title="Gallery" description="Moments from the court, the bench and the stands." />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Suspense fallback={<CardGridSkeleton />}>
          <Albums />
        </Suspense>
      </div>
    </>
  );
}
