"use client";

import { preservedSubmit } from "@/hooks/use-preserved-form-action";
import Link from "next/link";
import { Loader2, Upload } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { saveProduct, type FormState } from "@/app/actions/admin";
import { ALL_SIZES, CATEGORIES, CONDITIONS, GENDERS, LISTING_TYPES, type ListingType, type Product } from "@/lib/catalog";
import { ProductImage } from "@/components/ui/product-image";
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
  const [listingType, setListingType] = useState<ListingType>(product?.listingType ?? "ny");
  const [stock, setStock] = useState(String(product?.stock ?? 0));
  const err = state.fieldErrors ?? {};
  const isUsed = listingType === "brukt";
  const imageList = images.split("\n").map((l) => l.trim()).filter((l) => /^(\/|https:\/\/)\S+$/.test(l));

  function chooseType(type: ListingType) {
    setListingType(type);
    // A second-hand listing is usually one unique piece.
    if (type === "brukt" && !product && (stock === "0" || stock === "")) setStock("1");
  }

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

      <section className="space-y-5 border border-line bg-paper p-6">
        <fieldset>
          <legend className={label}>Type plagg</legend>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
            {LISTING_TYPES.map((t) => (
              <label
                key={t.slug}
                className={cn(
                  "flex cursor-pointer items-start gap-3 border p-4 transition-colors",
                  listingType === t.slug ? "border-ink bg-cream" : "border-line hover:border-stone",
                )}
              >
                <input
                  type="radio"
                  name="listingType"
                  value={t.slug}
                  checked={listingType === t.slug}
                  onChange={() => chooseType(t.slug)}
                  className="mt-1 accent-ink"
                />
                <span>
                  <span className="block text-sm font-medium">{t.slug === "ny" ? "Nytt plagg" : "Brukt plagg (second hand)"}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {t.slug === "ny" ? "Vises i de vanlige kolleksjonene." : "Vises også under «Gjenbruk», med tydelig stand."}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {isUsed && (
          <div className="grid gap-5 border-t border-line pt-5 sm:grid-cols-2">
            <label className="block">
              <span className={label}>Stand</span>
              <select
                name="condition"
                defaultValue={product?.condition ?? ""}
                className={cn("input-luxe", err.condition && "border-danger")}
              >
                <option value="" disabled>Velg stand …</option>
                {CONDITIONS.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.label}</option>
                ))}
              </select>
              <Error msg={err.condition} />
              <span className="mt-1.5 block text-xs text-muted">
                Som ny · Svært god stand · God stand · Akseptabel stand
              </span>
            </label>
            <label className="block">
              <span className={label}>Merknad om stand (valgfritt)</span>
              <textarea
                name="conditionNote"
                rows={3}
                maxLength={500}
                defaultValue={product?.conditionNote ?? ""}
                placeholder="F.eks. «Liten slitasje på mansjettene»"
                className="input-luxe resize-none"
              />
              <Error msg={err.conditionNote} />
            </label>
          </div>
        )}
      </section>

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
          <span className={label}>Fraktvekt i gram (valgfritt)</span>
          <input
            name="weightGrams"
            type="number"
            min={10}
            defaultValue={product?.weightGrams ?? ""}
            placeholder="Standard for kategorien"
            className={cn("input-luxe", err.weightGrams && "border-danger")}
          />
          <Error msg={err.weightGrams} />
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
          <span className={label}>{isUsed ? "Antall eksemplarer på lager" : "Lagerbeholdning"}</span>
          <input
            name="stock"
            type="number"
            min={0}
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            className={cn("input-luxe", err.stock && "border-danger")}
          />
          <Error msg={err.stock} />
          {isUsed && <span className="mt-1.5 block text-xs text-muted">Unike brukte plagg har vanligvis 1. Sett 0 når plagget er solgt.</span>}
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
          {imageList.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Forhåndsvisning av bilder">
              {imageList.map((src, i) => (
                <li key={src + i} className="relative aspect-[4/5] w-16 overflow-hidden bg-sand" title={src}>
                  <ProductImage src={src} alt={`Bilde ${i + 1}`} fill sizes="64px" className="object-cover" />
                  <span className="absolute bottom-0 left-0 bg-ink/70 px-1 text-[9px] text-paper">{i + 1}</span>
                </li>
              ))}
            </ul>
          )}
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
