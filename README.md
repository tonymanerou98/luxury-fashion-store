# LUXURY FASHION

Boutique e-commerce de vêtements haut de gamme pour la Norvège. Toute l'interface client est en **norvégien bokmål**.

**Stack :** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · Motion · Prisma · Zustand · Zod · Stripe · Vipps MobilePay.

## Démarrage rapide

```bash
npm install
cp .env.example .env        # puis remplissez les valeurs
npm run admin:hash -- "votre-mot-de-passe"   # copiez le résultat dans .env
npm run setup               # crée la base SQLite et ajoute les 17 produits de démo
npm run dev                 # http://localhost:3000
```

Administration : `http://localhost:3000/admin`.

## Pages

| URL | Page |
| --- | --- |
| `/` | Hjem (accueil) |
| `/herre`, `/dame` | Collections homme / femme (les pièces unisexes apparaissent dans les deux) |
| `/t-skjorter`, `/hettegensere`, `/jakker`, `/bukser` | Catégories |
| `/produkt/[slug]` | Fiche produit |
| `/sok?q=` | Résultats de recherche |
| `/handlekurv` | Panier |
| `/kasse` | Caisse (commande) |
| `/ordre/[id]` | Confirmation de commande |
| `/kontakt` | Kontakt oss, livraison et conditions de vente |
| `/admin` | Tableau de bord, produits, commandes, messages |

Les filtres (taille, couleur, prix, catégorie, homme/femme, tri) sont dans l'URL, donc les liens filtrés sont partageables.

## Architecture

```
prisma/            schéma, données de démo, seed
scripts/           génération des visuels, hachage du mot de passe admin
src/app/(shop)/    pages client (layout avec en-tête, panier, pied de page)
src/app/admin/     espace admin (protégé par proxy.ts + requireAdmin())
src/app/api/       checkout, recherche, webhooks Stripe/Vipps, upload d'images
src/app/actions/   server actions (admin, connexion, contact)
src/components/    UI : layout/, home/, shop/, admin/, ui/
src/lib/           logique métier : produits, commandes, livraison, paiements
src/store/cart.ts  panier (Zustand, conservé dans localStorage)
```

- Le catalogue est mis en cache (`"use cache"` + tag `products`) et invalidé dès qu'un produit ou un stock change.
- **Les prix ne viennent jamais du navigateur.** À la commande, le serveur recalcule prix, stock, tailles, couleurs et frais de port depuis la base.
- Les montants des commandes sont stockés en øre (centimes) pour éviter les erreurs d'arrondi.

## Paiements : aucune simulation

Tant que les clés ne sont pas configurées, la commande est enregistrée avec le statut « Betaling ikke aktivert » et le client est informé qu'**aucun montant n'a été prélevé**. Chaque mode de paiement s'active dès que ses clés sont présentes dans l'environnement.

### Stripe (Visa / Mastercard)
1. Créez un compte sur stripe.com et activez les paiements par carte en NOK.
2. Copiez `STRIPE_SECRET_KEY` (sk_live_… ou sk_test_…).
3. Ajoutez un webhook vers `https://votre-domaine.no/api/webhooks/stripe` avec les événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` et `checkout.session.expired`. Copiez la clé de signature dans `STRIPE_WEBHOOK_SECRET`.

Le client paie sur la page hébergée Stripe Checkout (3-D Secure, conformité PCI). Aucune donnée de carte ne transite par le serveur.

### Vipps MobilePay
1. Demandez un accord marchand sur vippsmobilepay.com (produit « Vipps Nettbetaling / ePayment API »).
2. Dans le portail, récupérez `client_id`, `client_secret`, la clé d'abonnement et le MSN.
3. Enregistrez un webhook (Webhooks API) vers `https://votre-domaine.no/api/webhooks/vipps` et mettez son secret dans `VIPPS_WEBHOOK_SECRET`.
4. Testez avec `VIPPS_ENV=test`, puis passez à `production`.

Conformément au droit norvégien, le paiement Vipps est seulement **réservé** à l'achat. Il est **prélevé** quand l'admin passe la commande au statut « Sendt ». Une annulation libère la réservation, et le statut « Refundert » rembourse (Vipps et Stripe).

Le statut payé n'est jamais déduit du navigateur. Il vient soit d'un webhook dont la signature est vérifiée, soit d'une lecture directe auprès de Stripe ou Vipps, avec contrôle du montant.

## Livraison en Norvège

Voir `src/lib/shipping.ts` : point relais à 99 kr (gratuit dès 1 500 kr), livraison à domicile à 149 kr, express Bring à 249 kr. Le code postal doit compter 4 chiffres. Pour des tarifs dynamiques et des étiquettes d'envoi, branchez l'API Bring (Mybring) à cet endroit.

## Images

Les visuels livrés sont des illustrations SVG générées (`npm run images:generate`). Avant le lancement, remplacez-les par de vraies photos :
- **Produits :** dans l'admin, bouton « Last opp bilder » ou URL https. Mettez une image par couleur, dans le même ordre que les couleurs.
- **Image d'accueil :** remplacez `public/images/hero.svg` et ajustez `src/components/home/hero.tsx`.

L'upload enregistre les fichiers dans `public/uploads`. Cela fonctionne sur un serveur Node ou un VPS, mais pas sur un hébergement serverless (Vercel) : utilisez alors un stockage objet (S3, Cloudinary, Vercel Blob).

## Mise en production (checklist)

- [ ] PostgreSQL : `provider = "postgresql"` dans `prisma/schema.prisma`, puis `npx prisma db push`
- [ ] `AUTH_SECRET`, `ADMIN_EMAIL` et `ADMIN_PASSWORD_HASH` définitifs
- [ ] Clés Stripe et Vipps, plus les webhooks
- [ ] Vraies coordonnées et numéro d'organisation (`src/app/(shop)/kontakt/page.tsx`)
- [ ] Photos réelles des produits et de l'accueil
- [ ] E-mails de confirmation de commande (par exemple Resend ou Postmark), à brancher dans `markOrderPaid`
- [ ] Inscription à la newsletter (`src/components/layout/newsletter-form.tsx`)

## Commandes utiles

```bash
npm run dev          # développement
npm run build        # build de production
npm start            # serveur de production
npm run lint         # ESLint
npm run typecheck    # TypeScript
npm run db:seed      # (ré)insère les produits de démo
```
