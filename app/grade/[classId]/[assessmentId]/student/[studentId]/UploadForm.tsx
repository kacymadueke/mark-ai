"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Page = { id: string; orderIndex: number };

export function UploadForm({ scriptId, initialPages }: { scriptId: string; initialPages: Page[] }) {
  const router = useRouter();
  const [pages, setPages] = useState<Page[]>(initialPages);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList) {
    setError(null);
    for (const file of Array.from(files)) {
      setUploading(true);
      try {
        const fd = new FormData();
        fd.append("photo", file);
        const res = await fetch(`/api/scripts/${scriptId}/pages`, { method: "POST", body: fd });
        if (!res.ok) throw new Error((await res.json()).error ?? "Upload failed");
        const data = (await res.json()) as { id: string };
        setPages((prev) => [...prev, { id: data.id, orderIndex: prev.length }]);
      } catch (err: any) {
        setError(err.message ?? "Upload failed");
        break;
      } finally {
        setUploading(false);
      }
    }
    router.refresh();
  }

  async function remove(id: string) {
    const res = await fetch(`/api/scripts/${scriptId}/pages/${id}`, { method: "DELETE" });
    if (res.ok) {
      setPages((prev) => prev.filter((p) => p.id !== id));
      router.refresh();
    }
  }

  return (
    <div className="space-y-4">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        className="hidden"
        onChange={(e) => {
          const fs = e.target.files;
          if (fs && fs.length) onFiles(fs);
          e.target.value = "";
        }}
      />

      {pages.length > 0 ? (
        <div className="grid grid-cols-2 gap-3">
          {pages.map((p, i) => (
            <div key={p.id} className="relative">
              <img
                src={`/api/pages/${p.id}/image`}
                alt={`Page ${i + 1}`}
                className="w-full aspect-[3/4] rounded-xl object-cover border border-paper-200"
              />
              <button
                type="button"
                onClick={() => remove(p.id)}
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white text-sm"
                aria-label="Remove"
              >
                ✕
              </button>
              <div className="absolute bottom-2 left-2 text-xs text-white px-2 py-0.5 rounded-full bg-black/60">
                Page {i + 1}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card border-dashed text-center text-ink-500">
          No photos yet.
        </div>
      )}

      {error ? <div className="text-warn-500 text-sm">{error}</div> : null}

      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        className="btn-primary w-full"
      >
        {uploading ? "Uploading…" : pages.length === 0 ? "📷 Add photo" : "Add another page"}
      </button>
    </div>
  );
}
