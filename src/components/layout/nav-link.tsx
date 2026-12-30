"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Props = {
  href: string;
  children: React.ReactNode;
  /** Aktif hanya jika alamatnya persis sama (untuk halaman induk seperti Dashboard). */
  exact?: boolean;
  /** Alamat lain yang juga menandai menu ini sebagai aktif. */
  also?: string[];
};

export function NavLink({ href, children, exact = false, also = [] }: Props) {
  const pathname = usePathname();
  const under = (p: string) => pathname === p || pathname.startsWith(p + "/");
  const active = exact ? pathname === href : [href, ...also].some(under);

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`block rounded px-3 py-3 ${
        active
          ? "bg-emerald-50 font-semibold text-emerald-800 shadow-[inset_3px_0_0_#059669]"
          : "hover:bg-gray-100"
      }`}
    >
      {children}
    </Link>
  );
}