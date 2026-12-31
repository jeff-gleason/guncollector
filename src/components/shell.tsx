import Link from "next/link";
import { signOut } from "@/app/login/actions";

type Crumb = { href: string; label: string };

/** Page frame for signed-in pages: top bar, breadcrumbs and heading. */
export function Shell({
  title,
  crumbs = [],
  actions,
  children,
}: {
  title: string;
  crumbs?: Crumb[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2">
          <Link href="/" className="font-display text-xl font-semibold">
            Gun Collector
          </Link>
          <form action={signOut}>
            <button className="min-h-11 px-2 text-muted hover:text-ink">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-20 pt-6">
        {crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-x-2 text-muted">
            {crumbs.map((crumb) => (
              <span key={crumb.href} className="flex gap-2">
                <Link href={crumb.href} className="hover:text-ink hover:underline">
                  {crumb.label}
                </Link>
                <span aria-hidden>/</span>
              </span>
            ))}
          </nav>
        )}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <h1 className="min-w-0 break-words text-4xl">{title}</h1>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
        {children}
      </main>
    </>
  );
}
