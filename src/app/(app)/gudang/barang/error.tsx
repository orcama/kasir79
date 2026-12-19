"use client";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="space-y-3 p-4">
      <p className="text-red-700">Data barang gagal dimuat.</p>
      <button onClick={reset} className="h-11 rounded border px-4">
        Coba lagi
      </button>
    </div>
  );
}