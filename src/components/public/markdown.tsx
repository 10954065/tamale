import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

const isExternal = (href: string | undefined) => Boolean(href && /^https?:\/\//.test(href));

const COMPONENTS: Components = {
  h1: ({ children }) => <h2 className="mt-10 text-3xl font-extrabold uppercase text-forest-900">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-10 text-2xl font-extrabold uppercase text-forest-900">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-8 text-xl font-bold uppercase text-forest-900">{children}</h3>,
  p: ({ children }) => <p className="mt-5 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="mt-5 list-disc space-y-2 pl-6 marker:text-gold-600">{children}</ul>,
  ol: ({ children }) => <ol className="mt-5 list-decimal space-y-2 pl-6 marker:font-semibold marker:text-gold-700">{children}</ol>,
  blockquote: ({ children }) => (
    <blockquote className="mt-6 border-l-4 border-gold-500 bg-cream-50 py-2 pl-5 pr-3 font-medium italic text-forest-900">{children}</blockquote>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      {...(isExternal(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="font-semibold text-forest-800 underline decoration-gold-500 decoration-2 underline-offset-2 hover:text-gold-700"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="mt-6 overflow-x-auto rounded-lg border border-sand-400/70">
      <table className="w-full text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="bg-forest-900 px-3 py-2 text-left font-semibold text-cream">{children}</th>,
  td: ({ children }) => <td className="border-t border-sand-300 px-3 py-2">{children}</td>,
  hr: () => <hr className="my-10 border-0 zigzag-rule opacity-60" />,
  // Images in articles are not supported (uploads go through the gallery), so drop them.
  img: () => null,
};

/**
 * Renders CMS markdown. Raw HTML is skipped and react-markdown's URL sanitiser removes
 * javascript: and other unsafe link targets, so editor content cannot inject scripts.
 */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("text-base text-charcoal-700 sm:text-lg", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS} skipHtml>
        {children}
      </ReactMarkdown>
    </div>
  );
}
