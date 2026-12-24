import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { CardGridSkeleton } from "@/components/public/skeletons";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { formatDateLong } from "@/lib/format";
import { getPublishedGallery, type PublicGalleryItem } from "@/services/public/content";

export async function generateMetadata({ params }: PageProps<"/gallery/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const gallery = await getPublishedGallery(slug);
  if (!gallery.ok || !gallery.data) return { title: "Gallery" };
  return { title: gallery.data.title, description: gallery.data.description ?? undefined };
}

function Caption({ item }: { item: PublicGalleryItem }) {
  if (!item.caption && !item.credit) return null;
  return (
    <figcaption className="px-1 pt-2 text-sm text-charcoal-500">
      {item.caption}
      {item.credit ? <span className="block text-xs text-charcoal-500/80">Photo: {item.credit}</span> : null}
    </figcaption>
  );
}

function GalleryItem({ item }: { item: PublicGalleryItem }) {
  if (item.mediaType === "VIDEO") {
    if (!item.videoEmbedUrl) return null;
    return (
      <figure className="sm:col-span-2">
        <div className="relative aspect-video overflow-hidden rounded-xl bg-forest-950">
          <iframe
            src={item.videoEmbedUrl}
            title={item.caption ?? "Tournament video"}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full border-0"
          />
        </div>
        <Caption item={item} />
      </figure>
    );
  }
  if (!item.imageUrl) return null;
  return (
    <figure>
      <a href={item.imageUrl} target="_blank" rel="noopener noreferrer" className="group relative block aspect-[4/3] overflow-hidden rounded-xl bg-forest-900">
        <Image
          src={item.imageUrl}
          alt={item.caption ?? "Tournament photo"}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <span className="sr-only">(opens full size in a new tab)</span>
      </a>
      <Caption item={item} />
    </figure>
  );
}

async function Album({ params }: Pick<PageProps<"/gallery/[slug]">, "params">) {
  const { slug } = await params;
  const result = await getPublishedGallery(slug);
  if (!result.ok) return <DataUnavailable what="This album" />;
  const gallery = result.data;
  if (!gallery) notFound();
  return (
    <>
      <h1 className="text-4xl font-extrabold uppercase leading-none text-forest-950 sm:text-5xl">{gallery.title}</h1>
      {gallery.eventDate ? <p className="mt-3 text-sm font-semibold text-gold-700">{formatDateLong(gallery.eventDate)}</p> : null}
      {gallery.description ? <p className="mt-4 max-w-2xl text-charcoal-700">{gallery.description}</p> : null}
      <div className="mt-10">
        {gallery.items.length === 0 ? (
          <EmptyState title="This album is empty" description="Photos will be added soon." />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.items.map((item) => (
              <GalleryItem key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default function AlbumPage({ params }: PageProps<"/gallery/[slug]">) {
  return (
    <div>
      <div className="h-3 bg-forest-900 pattern-sirigu" aria-hidden />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Link href="/gallery" className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 hover:text-gold-700">
          <ArrowLeft className="size-4" aria-hidden /> All albums
        </Link>
        <div className="mt-8">
          <Suspense fallback={<CardGridSkeleton />}>
            <Album params={params} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
