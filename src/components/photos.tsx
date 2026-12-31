"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { addPhoto, deletePhoto, setCoverPhoto } from "@/app/guns/[id]/actions";
import { createClient } from "@/lib/supabase/client";

export type Photo = { id: string; is_cover: boolean; url: string; thumbUrl: string };

/**
 * Redraws a picture at a sensible size as a JPEG. Redrawing also drops the
 * hidden data phones add to photos, including the GPS position of the house.
 */
async function resize(bitmap: ImageBitmap, maxSide: number, quality: number) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("resize failed"))), "image/jpeg", quality),
  );
}

export function Photos({ gunId, userId, name, photos }: { gunId: string; userId: string; name: string; photos: Photo[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const shown = photos.find((photo) => photo.id === selected) ?? photos.find((p) => p.is_cover) ?? photos[0];

  async function upload(files: File[]) {
    const failed: string[] = [];
    const bucket = createClient().storage.from("gun-photos");
    for (const [index, file] of files.entries()) {
      setProgress(`Uploading photo ${index + 1} of ${files.length}…`);
      const bitmap = await createImageBitmap(file).catch(() => null);
      if (!bitmap) {
        failed.push(`${file.name} isn't a picture this browser can open. Try a JPEG or PNG.`);
        continue;
      }
      const base = `${userId}/${gunId}/${crypto.randomUUID()}`;
      const paths = [`${base}.jpg`, `${base}-thumb.jpg`];
      try {
        const blobs = [await resize(bitmap, 2400, 0.86), await resize(bitmap, 480, 0.8)];
        for (const [i, path] of paths.entries()) {
          const { error } = await bucket.upload(path, blobs[i], {
            contentType: "image/jpeg",
            cacheControl: "31536000",
          });
          if (error) throw error;
        }
        const result = await addPhoto(gunId, paths[0], paths[1]);
        if (result?.error) throw new Error(result.error);
      } catch (error) {
        console.error(error);
        await bucket.remove(paths);
        failed.push(`${file.name} didn't upload. Try it again.`);
      } finally {
        bitmap.close();
      }
    }
    setProgress(null);
    setProblems(failed);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  function run(action: () => Promise<{ error?: string } | null>) {
    startTransition(async () => {
      const result = await action();
      setProblems(result?.error ? [result.error] : []);
      setConfirming(false);
    });
  }

  return (
    <section aria-label="Photos">
      {shown ? (
        <a href={shown.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg bg-line/50">
          {/* eslint-disable-next-line @next/next/no-img-element -- private signed URLs, already resized */}
          <img src={shown.url} alt={name} className="aspect-[4/3] w-full object-contain" />
        </a>
      ) : (
        <div className="grid aspect-[4/3] place-items-center rounded-lg border border-dashed border-line text-muted">
          No photos yet
        </div>
      )}

      {photos.length > 1 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <button
                onClick={() => {
                  setSelected(photo.id);
                  setConfirming(false);
                }}
                aria-pressed={photo.id === shown?.id}
                className="block size-16 overflow-hidden rounded-md border-2 border-transparent aria-pressed:border-accent"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.thumbUrl} alt={`Photo ${index + 1}`} className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          ref={input}
          id="photo-upload"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="peer sr-only"
          disabled={progress !== null}
          onChange={(event) => upload(Array.from(event.target.files ?? []))}
        />
        <label
          htmlFor="photo-upload"
          className="btn cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
        >
          {progress ?? "Add photos"}
        </label>
        {shown && !shown.is_cover && (
          <button className="btn" disabled={pending} onClick={() => run(() => setCoverPhoto(gunId, shown.id))}>
            Use as main photo
          </button>
        )}
        {shown &&
          (confirming ? (
            <>
              <button
                className="btn btn-danger"
                disabled={pending}
                onClick={() => run(() => deletePhoto(gunId, shown.id))}
              >
                {pending ? "Deleting…" : "Yes, delete this photo"}
              </button>
              <button className="btn" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </>
          ) : (
            <button className="min-h-11 px-2 text-muted hover:text-danger" onClick={() => setConfirming(true)}>
              Delete photo
            </button>
          ))}
      </div>
      <div aria-live="polite">
        {problems.map((problem) => (
          <p key={problem} className="mt-2 text-danger">
            {problem}
          </p>
        ))}
      </div>
    </section>
  );
}
