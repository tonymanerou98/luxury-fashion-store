"use client";

import { preservedSubmit } from "@/hooks/use-preserved-form-action";
import Link from "next/link";
import { Loader2, Upload } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { saveProduct, type FormState } from "@/app/actions/admin";
import { ALL_SIZES, CATEGORIES, GENDERS, type Product } from "@/lib/catalog";
import { Button, buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const label = "mb-2 block text-xs tracking-[0.12em] text-stone uppercase";

function Error({ msg }: { msg?: string }) {
  return msg ? <span className="mt-1 block text-xs text-danger">{msg}</span> : null;
}

export function ProductForm({ product }: { product?: Product }) {
  const action = saveProduct.bind(null, product?.id ?? null);
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const [images, setImages] = useState((product?.images ?? []).join("\n"));
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const err = state.fieldErrors ?? {};

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setUploadError(null);
    const urls: string[] = [];
    for (const file of Array.from(files)) {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body });
      const data = (await res.json()) as { url?: string; error?: string };
      if (data.url) urls.push(data.url);
      else setUploadError(data.error ?? "Opplasting feilet");
    }
    setImages((prev) => [prev.trim(), ...urls].filter(Boolean).join("\n"));
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <form onSubmit={preservedSubmit(formAction)} className="space-y-8">
      {state.error && <p className="border border-red-200 bg-red-50 p-3 text-sm text-danger">{state.error}</p>}

      <section className="grid gap-5 border border-line bg-paper p-6 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className={label}>Produktnavn</span>
          <input name="name" defaultValue={product?.name} className={cn("input-luxe", err.name && "border-danger")} />
          <Error msg={err.name} />
        </label>
        <label className="block sm:col-span-2">
          <span className={label}>URL-navn (slug) – genereres fra navnet hvis tomt</span>
          <input name="slug" defaultValue={product?.slug} className={cn("input-luxe", err.slug && "border-danger")} />
          <Error msg={err.slug} />
        </label>
        <label className="block sm:col-span-2">
          <span className={label}>Beskrivelse</span>
          <textarea name="description" rows={5} defaultValue={product?.description} className={cn("input-luxe", err.description && "border-danger")} />
          <Error msg={err.description} />
        </label>
        <label className="block">
          <span className={label}>Pris (NOK, inkl. mva.)</span>
          <input name="price" type="number" min={1} defaultValue={product?.price} className={cn("input-luxe", err.price && "border-danger")} />
          <Error msg={err.price} />
        </label>
        <label className="block">
          <span className={label}>Førpris (valgfritt, for salg)</span>
          <input name="compareAtPrice" type="number" min={1} defaultValue={product?.compareAtPrice ?? ""} className="input-luxe" />
          <Error msg={err.compareAtPrice} />
        </label>
        <label className="block">
          <span className={label}>Kategori</span>
          <select name="category" defaultValue={product?.category ?? ""} className={cn("input-luxe", err.category && "border-danger")}>
            <option value="" disabled>Velg …</option>
            {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
          </select>
          <Error msg={err.category} />
        </label>
        <label className="block">
          <span className={label}>Herre / Dame</span>
          <select name="gender" defaultValue={product?.gender ?? ""} className={cn("input-luxe", err.gender && "border-danger")}>
            <option value="" disabled>Velg …</option>
            {GENDERS.map((g) => <option key={g.slug} value={g.slug}>{g.label}</option>)}
          </select>
          <Error msg={err.gender} />
        </label>
        <label className="block">
          <span className={label}>Lagerbeholdning</span>
          <input name="stock" type="number" min={0} defaultValue={product?.stock ?? 0} className={cn("input-luxe", err.stock && "border-danger")} />
          <Error msg={err.stock} />
        </label>
        <div className="flex flex-col justify-end gap-3 pb-1">
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="accent-ink" /> Publisert i butikken
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} className="accent-ink" /> Fremhevet på forsiden
          </label>
        </div>
      </section>

      <section className="grid gap-5 border border-line bg-paper p-6 sm:grid-cols-2">
        <fieldset className="sm:col-span-2">
          <legend className={label}>Størrelser</legend>
          <div className="flex flex-wrap gap-3">
            {ALL_SIZES.map((s) => (
              <label key={s} className="flex items-center gap-2 border border-line px-3 py-2 text-sm">
                <input type="checkbox" name="sizes" value={s} defaultChecked={product?.sizes.includes(s)} className="accent-ink" /> {s}
              </label>
            ))}
          </div>
          <Error msg={err.sizes} />
        </fieldset>
        <label className="block">
          <span className={label}>Farger – én per linje: «Navn #RRGGBB»</span>
          <textarea
            name="colors"
            rows={5}
            defaultValue={product?.colors.map((c) => `${c.name} ${c.hex}`).join("\n")}
            placeholder={"Svart #151515\nKamel #B5875A"}
            className={cn("input-luxe font-mono text-xs", err.colors && "border-danger")}
          />
          <Error msg={err.colors} />
        </label>
        <div>
          <label className="block">
            <span className={label}>Bilder – én URL per linje (samme rekkefølge som fargene)</span>
            <textarea
              name="images"
              rows={5}
              value={images}
              onChange={(e) => setImages(e.target.value)}
              placeholder="/uploads/bilde.jpg"
              className={cn("input-luxe font-mono text-xs", err.images && "border-danger")}
            />
          </label>
          <Error msg={err.images} />
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className={buttonClasses("outline", "sm")}
            >
              {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Last opp bilder
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => upload(e.target.files)} />
            {uploadError && <span className="text-xs text-danger">{uploadError}</span>}
          </div>
        </div>
      </section>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />} {product ? "Lagre endringer" : "Opprett produkt"}
        </Button>
        <Link href="/admin/produkter" className={buttonClasses("outline")}>Avbryt</Link>
      </div>
    </form>
  );
}
