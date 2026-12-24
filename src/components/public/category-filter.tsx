import Link from "next/link";
import { cn } from "@/lib/utils";

interface CategoryFilterProps {
  basePath: string;
  categories: { code: string; name: string }[];
  active: string | null;
  /** Extra query parameters to keep when switching category. */
  keep?: Record<string, string | undefined>;
}

function hrefFor(basePath: string, code: string | null, keep: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(keep)) if (value) params.set(key, value);
  if (code) params.set("category", code);
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

/** Category tabs as plain links, so filters are shareable URLs and work without JavaScript. */
export function CategoryFilter({ basePath, categories, active, keep = {} }: CategoryFilterProps) {
  if (categories.length < 2) return null;
  const options = [{ code: null, name: "All categories" }, ...categories];
  return (
    <nav aria-label="Filter by category" className="flex flex-wrap gap-2">
      {options.map((option) => {
        const isActive = (option.code ?? null) === active;
        return (
          <Link
            key={option.code ?? "all"}
            href={hrefFor(basePath, option.code, keep)}
            aria-current={isActive ? "page" : undefined}
            scroll={false}
            className={cn(
              "rounded-full border px-4 py-1.5 font-display text-sm font-bold uppercase tracking-wide transition-colors",
              isActive
                ? "border-forest-800 bg-forest-800 text-cream"
                : "border-sand-500/70 bg-cream-50 text-forest-900 hover:border-forest-700 hover:bg-forest-50",
            )}
          >
            {option.name}
          </Link>
        );
      })}
    </nav>
  );
}

/** Reads a category code from search params, accepting only known codes. */
export function pickCategory(value: string | string[] | undefined, categories: { code: string }[]): string | null {
  const code = Array.isArray(value) ? value[0] : value;
  return code && categories.some((category) => category.code === code) ? code : null;
}
