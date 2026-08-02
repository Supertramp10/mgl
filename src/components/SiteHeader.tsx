"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getBrowserSupabase } from "@/lib/supabase-browser";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/leagues", label: "Leagues" },
  { href: "/matches", label: "Matches" },
  { href: "/standings", label: "Standings" },
  { href: "/teams", label: "Teams" },
];

export type HeaderUser = {
  handle: string;
  display_name: string;
  avatar_url: string | null;
  is_admin: boolean;
};

export default function SiteHeader({ user }: { user: HeaderUser | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    const supabase = getBrowserSupabase();
    await supabase.auth.signOut();
    router.refresh();
    router.push("/");
  }

  return (
    <header className="site-header">
      <Link href="/" className="brand">
        <span className="brand-mark">★</span>
        <span className="brand-text">
          <strong>MGL</strong>
          <em>Mzansi Gaming League</em>
        </span>
      </Link>

      <nav className="site-nav">
        {LINKS.map((link) => {
          const active =
            link.href === "/"
              ? pathname === "/"
              : pathname.startsWith(link.href);

          return (
            <Link
              key={link.href}
              href={link.href}
              className={active ? "nav-link active" : "nav-link"}
            >
              {link.label}
            </Link>
          );
        })}
        {user?.is_admin && (
          <Link
            href="/admin"
            className={
              pathname.startsWith("/admin") ? "nav-link active" : "nav-link"
            }
          >
            Admin
          </Link>
        )}
      </nav>

      <div className="auth-actions">
        {user ? (
          <>
            <Link href="/account" className="account-chip">
              {user.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatar_url} alt="" className="account-avatar" />
              ) : (
                <span className="account-avatar placeholder" />
              )}
              <span className="account-name">{user.display_name}</span>
            </Link>
            <button className="btn btn-ghost small" onClick={signOut}>
              Sign out
            </button>
          </>
        ) : (
          <Link href="/login" className="btn btn-primary small">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
