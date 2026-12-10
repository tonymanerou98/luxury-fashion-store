// Seed catalogue for LUXURY FASHION (Norwegian Bokmål copy).
export const COLORS = {
  svart: { name: "Svart", hex: "#151515" },
  hvit: { name: "Hvit", hex: "#F4F1EC" },
  krem: { name: "Krem", hex: "#E6DCCB" },
  kamel: { name: "Kamel", hex: "#B5875A" },
  gra: { name: "Grå melert", hex: "#8F8F8F" },
  marine: { name: "Marine", hex: "#1F2B3D" },
  sjokolade: { name: "Sjokolade", hex: "#4A3328" },
  oliven: { name: "Oliven", hex: "#5A5D3D" },
  sand: { name: "Sand", hex: "#D3C2A3" },
  burgunder: { name: "Burgunder", hex: "#5C1F2B" },
} as const;

export type ColorKey = keyof typeof COLORS;

export interface SeedProduct {
  slug: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  category: "t-skjorter" | "hettegensere" | "jakker" | "bukser";
  gender: "herre" | "dame" | "unisex";
  sizes: string[];
  colors: ColorKey[];
  stock: number;
  featured?: boolean;
}

export const SEED_PRODUCTS: SeedProduct[] = [
  {
    slug: "essensiell-t-skjorte-pimabomull",
    name: "Essensiell T-skjorte i pimabomull",
    description:
      "En tidløs T-skjorte i tettvevd peruansk pimabomull med silkemyk overflate. Klassisk passform, forsterket halsåpning og dobbeltsømmer som holder formen vask etter vask.",
    price: 499,
    category: "t-skjorter",
    gender: "herre",
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: ["hvit", "svart", "marine"],
    stock: 60,
    featured: true,
  },
  {
    slug: "oversized-t-skjorte-signatur",
    name: "Oversized T-skjorte Signatur",
    description:
      "Romslig snitt med senkede skuldre og et diskret brodert LF-monogram i gull på brystet. Tung 240 g jersey som faller vakkert.",
    price: 649,
    category: "t-skjorter",
    gender: "unisex",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: ["svart", "krem", "gra"],
    stock: 45,
    featured: true,
  },
  {
    slug: "silkeblandet-t-skjorte",
    name: "Silkeblandet T-skjorte",
    description:
      "Lett og elegant T-skjorte i en blanding av silke og bomull med en subtil glans. Rett snitt som kan styles opp eller ned.",
    price: 899,
    compareAtPrice: 1099,
    category: "t-skjorter",
    gender: "dame",
    sizes: ["XS", "S", "M", "L"],
    colors: ["krem", "svart", "sand"],
    stock: 30,
  },
  {
    slug: "ribbestrikket-t-skjorte",
    name: "Ribbestrikket T-skjorte",
    description:
      "Figursydd T-skjorte i fin ribbestrikk med stretch. Rund hals og kort erme – en elegant basis i garderoben.",
    price: 549,
    category: "t-skjorter",
    gender: "dame",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: ["hvit", "sjokolade", "svart"],
    stock: 50,
  },
  {
    slug: "hettegenser-tung-bomull",
    name: "Hettegenser i tung bomull",
    description:
      "Kraftig hettegenser i 420 g børstet bomull med dobbel hette, kengurulomme og ribbestrikkede kanter. Laget for å vare i mange sesonger.",
    price: 1299,
    category: "hettegensere",
    gender: "herre",
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: ["gra", "svart", "oliven"],
    stock: 40,
    featured: true,
  },
  {
    slug: "hettegenser-kasjmirblanding",
    name: "Hettegenser i kasjmirblanding",
    description:
      "Luksuriøst myk hettegenser i ull og kasjmir. Avslappet passform med detaljer i lær på snorene – komfort på sitt mest raffinerte.",
    price: 2499,
    category: "hettegensere",
    gender: "dame",
    sizes: ["XS", "S", "M", "L"],
    colors: ["krem", "kamel", "gra"],
    stock: 20,
    featured: true,
  },
  {
    slug: "zip-hettegenser-monogram",
    name: "Zip-hettegenser Monogram",
    description:
      "Hettegenser med glidelås i gullfarget metall og preget monogram. Myk innside og rett snitt som passer alle.",
    price: 1499,
    compareAtPrice: 1799,
    category: "hettegensere",
    gender: "unisex",
    sizes: ["S", "M", "L", "XL"],
    colors: ["svart", "marine"],
    stock: 35,
  },
  {
    slug: "cropped-hettegenser",
    name: "Cropped hettegenser",
    description:
      "Kort hettegenser med romslige ermer og ribbet linning. Perfekt sammen med høyt liv og vide bukser.",
    price: 1099,
    category: "hettegensere",
    gender: "dame",
    sizes: ["XS", "S", "M", "L"],
    colors: ["sand", "svart", "burgunder"],
    stock: 28,
  },
  {
    slug: "ullfrakk-oslo",
    name: "Ullfrakk Oslo",
    description:
      "Enkeltspent frakk i italiensk ull og kasjmir med hel silkefôr. Skarpe slag, skjulte knapper og et snitt som gir en ren silhuett over dress eller strikk.",
    price: 4999,
    category: "jakker",
    gender: "herre",
    sizes: ["S", "M", "L", "XL"],
    colors: ["kamel", "svart", "marine"],
    stock: 15,
    featured: true,
  },
  {
    slug: "trenchcoat-bergen",
    name: "Trenchcoat Bergen",
    description:
      "Dobbeltspent trenchcoat i vannavvisende bomullsgabardin med belte, skulderklaffer og gullfargede spenner. Laget for et vestlandsk klima.",
    price: 4499,
    category: "jakker",
    gender: "dame",
    sizes: ["XS", "S", "M", "L"],
    colors: ["sand", "svart"],
    stock: 18,
    featured: true,
  },
  {
    slug: "skinnjakke-noir",
    name: "Skinnjakke Noir",
    description:
      "Bikerjakke i myk lammeskinn med asymmetrisk glidelås og polerte metalldetaljer. Får mer karakter for hver gang den brukes.",
    price: 5999,
    category: "jakker",
    gender: "herre",
    sizes: ["S", "M", "L", "XL"],
    colors: ["svart", "sjokolade"],
    stock: 10,
  },
  {
    slug: "dunjakke-nordlys",
    name: "Dunjakke Nordlys",
    description:
      "Lett, men varm dunjakke med ansvarlig fremskaffet dun og vindtett ytterstoff. Høy krage og diskrete lommer med glidelås.",
    price: 3999,
    compareAtPrice: 4599,
    category: "jakker",
    gender: "dame",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: ["svart", "krem", "oliven"],
    stock: 22,
  },
  {
    slug: "bomberjakke-satin",
    name: "Bomberjakke i sateng",
    description:
      "Klassisk bomberjakke i blank sateng med vattert fôr og ribbestrikkede kanter. Gullfarget glidelås og innerlomme.",
    price: 2799,
    category: "jakker",
    gender: "unisex",
    sizes: ["S", "M", "L", "XL"],
    colors: ["svart", "oliven", "burgunder"],
    stock: 25,
  },
  {
    slug: "skreddersydd-ullbukse",
    name: "Skreddersydd ullbukse",
    description:
      "Bukse i fin ullflanell med pressefolder, splitt bak og justerbar linning. Smalt, rett ben som kler både dress og strikk.",
    price: 1899,
    category: "bukser",
    gender: "herre",
    sizes: ["S", "M", "L", "XL"],
    colors: ["gra", "marine", "svart"],
    stock: 30,
    featured: true,
  },
  {
    slug: "vidbent-bukse-crepe",
    name: "Vidbent bukse i crepe",
    description:
      "Høyt liv og vidt, flytende ben i matt crepe. Skjult glidelås i siden og pressefolder for en lang, elegant silhuett.",
    price: 1699,
    category: "bukser",
    gender: "dame",
    sizes: ["XS", "S", "M", "L"],
    colors: ["svart", "krem", "sjokolade"],
    stock: 26,
    featured: true,
  },
  {
    slug: "chinos-riviera",
    name: "Chinos Riviera",
    description:
      "Chinos i lett bomullstwill med litt stretch. Avsmalnende ben og ren front – den perfekte hverdagsbuksen.",
    price: 1199,
    category: "bukser",
    gender: "herre",
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: ["sand", "marine", "oliven"],
    stock: 40,
  },
  {
    slug: "joggebukse-lounge",
    name: "Joggebukse Lounge",
    description:
      "Avslappet joggebukse i børstet bomull med strikket linning og mansjetter. Komfort som fortsatt ser gjennomført ut.",
    price: 999,
    category: "bukser",
    gender: "unisex",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: ["gra", "svart", "krem"],
    stock: 50,
  },
];
