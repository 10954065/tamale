import Link from "next/link";
import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Access denied", robots: { index: false } };

export default function ForbiddenPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-cream px-4 py-24">
      <div className="max-w-md text-center">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-forest-900 text-gold-400">
          <ShieldAlert className="size-8" aria-hidden />
        </span>
        <h1 className="mt-6 text-4xl font-extrabold uppercase text-forest-900">Access denied</h1>
        <p className="mt-3 text-charcoal-500">
          Your account does not have permission to open this page. If you believe this is a mistake, ask a tournament
          administrator to review your role.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild>
            <Link href="/portal/dashboard">Go to my portal</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Public website</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
