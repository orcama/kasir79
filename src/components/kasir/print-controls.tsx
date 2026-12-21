"use client";

import { useEffect } from "react";

export function PrintControls({ autoPrint }: { autoPrint: boolean }) {
  useEffect(() => {
    if (autoPrint) window.print();
  }, [autoPrint]);

  return (
    <div className="mt-4 print:hidden">
      <button
        onClick={() => window.print()}
        className="h-12 w-full rounded bg-emerald-600 font-semibold text-white"
      >
        Cetak struk
      </button>
    </div>
  );
}