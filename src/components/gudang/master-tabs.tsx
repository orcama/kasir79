import Link from "next/link";

const TABS = [
  ["pemasok", "Pemasok"],
  ["satuan", "Satuan"],
  ["kategori", "Kategori"],
] as const;

export function MasterTabs({ active }: { active: (typeof TABS)[number][0] }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Jenis data master">
      {TABS.map(([key, label]) => (
        <Link
          key={key}
          href={`/gudang/${key}`}
          aria-current={active === key ? "page" : undefined}
          className={`flex h-11 items-center rounded-full border px-5 text-sm font-medium ${
            active === key ? "border-emerald-600 bg-emerald-600 text-white" : "bg-white text-gray-900"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}