"use client";
/** Photos for real stays: shrunk in the browser, stored under their SHA-256, fingerprint sent on-chain. */
export interface Photo { hash: string; url: string }

async function jpeg(src: CanvasImageSource & { width: number; height: number }): Promise<Blob> {
  const scale = Math.min(1, 900 / src.width);
  const c = document.createElement("canvas");
  c.width = Math.round(src.width * scale); c.height = Math.round(src.height * scale);
  c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.78));
}

async function upload(blob: Blob): Promise<Photo> {
  const r = await fetch("/api/photo", { method: "POST", body: blob, headers: { "content-type": "image/jpeg" } });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? "Upload failed");
  // Check the server stored exactly these bytes.
  const local = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))).map((b) => b.toString(16).padStart(2, "0")).join("");
  if (local !== j.hash) throw new Error("Upload changed the photo");
  return { hash: j.hash, url: URL.createObjectURL(blob) };
}

export async function fromFile(f: File): Promise<Photo> {
  return upload(await jpeg(await createImageBitmap(f)));
}

/** A labelled stand-in, for testing on a laptop with no camera. */
export async function sample(item: string, label: string, broken = false): Promise<Photo> {
  const c = document.createElement("canvas"); c.width = 720; c.height = 540;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 720, 540); g.addColorStop(0, "#2338ff"); g.addColorStop(1, "#0e1240");
  x.fillStyle = g; x.fillRect(0, 0, 720, 540);
  x.fillStyle = broken ? "#ff5a4e" : "#ffd23f"; x.font = "800 42px sans-serif"; x.fillText(item, 40, 250);
  x.fillStyle = "rgba(255,255,255,.78)"; x.font = "24px sans-serif";
  x.fillText(`${label}${broken ? ", damaged" : ""}`, 40, 296); x.fillText(new Date().toLocaleString(), 40, 332);
  x.fillStyle = "rgba(255,255,255,.5)"; x.font = "20px sans-serif"; x.fillText("Sample photo", 40, 500);
  return upload(await jpeg(c));
}

/** Photos sit at a fixed address made from their fingerprint, so they load straight from storage. */
const BLOB = "https://s9baaobpy1jarko3.public.blob.vercel-storage.com";
export const photoUrl = (hash: string) => `${BLOB}/photos/${hash}.jpg`;
export const hexOf = (b: unknown) => (typeof b === "string" ? b : Array.from(b as Uint8Array).map((x) => x.toString(16).padStart(2, "0")).join(""));
