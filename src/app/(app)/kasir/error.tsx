"use client";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="space-y-3 p-6">
      <p className="text-red-700">Halaman kasir gagal dimuat.</p>
      <button onClick={reset} className="h-11 rounded border bg-white px-4">
        Coba lagi
      </button>
    </div>
  );
}