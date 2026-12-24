import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { visibleAdminNav } from "@/components/layout/nav-config";

export const metadata = { title: "Dashboard" };

export default async function AdminHomePage() {
  const user = await getCurrentUser();
  const groups = user ? visibleAdminNav(user.permissions, user.roles, user.isSuperAdmin) : [];
  return (
    <div className="space-y-8">
      <div>
        <p className="font-display text-sm font-bold uppercase tracking-[0.2em] text-gold-700">Operations</p>
        <h1 className="text-4xl font-extrabold uppercase text-forest-900">Welcome, {user?.name}</h1>
        <p className="mt-2 text-charcoal-500">Choose an area to manage.</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((group) => (
          <section key={group.label} className="rounded-xl border border-sand-300 bg-white p-5">
            <h2 className="text-lg font-bold uppercase text-forest-900">{group.label}</h2>
            <ul className="mt-3 space-y-1.5">
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-sm font-medium text-forest-700 hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
