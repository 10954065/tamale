import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/logo-mark";

export default function NotFound() {
  return (
    <main className="relative flex flex-1 items-center justify-center overflow-hidden bg-forest-900 px-4 py-24 text-cream">
      <div className="pointer-events-none absolute inset-0 pattern-sirigu" aria-hidden />
      <div className="relative max-w-lg text-center">
        <LogoMark className="mx-auto size-20" />
        <p className="mt-6 font-display text-7xl font-extrabold text-gold-400">404</p>
        <h1 className="mt-2 text-3xl font-extrabold uppercase">Out of bounds</h1>
        <p className="mt-3 text-cream/75">The page you were looking for is not on this court. It may have moved or never existed.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild className="bg-gold-500 font-display font-bold uppercase text-forest-950 hover:bg-gold-400">
            <Link href="/">Back to the homepage</Link>
          </Button>
          <Button asChild variant="outline" className="border-cream/30 bg-transparent font-display font-bold uppercase text-cream hover:bg-cream/10 hover:text-cream">
            <Link href="/fixtures">See fixtures</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
