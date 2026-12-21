# Packaging Asset Generation & Client Approval Checklist

> **Important Compliance Notice**: All product packaging mockups, example variant weights (`100g`, `250g`, `500g`), demonstration prices (`IsDemoPrice = true`), and policies created during development **must be reviewed and approved by the Moksha Harvest client** before commercial launch. No FSSAI licence numbers, GSTINs, barcodes, nutritional lab reports, or medical claims have been fabricated.

## 1. Packaging & Brand Assets Inventory

### AI-Generated Studio Packaging Mockups (Saved in `apps/web-frontend/public/images/`)
1. `brand/moksha-logo.jpg` — Moksha Harvest botanical emblem & wordmark
2. `banners/karnataka-flavours.jpg` — Traditional Karnataka dining spread (Idli, Dosa, Rice, Ragi Mudde, Chutneys, Pickles)
3. `products/mango-pickle-front.jpg` — Clear glass jar, forest-green lid, mango pickle
4. `products/lemon-pickle-front.jpg` — Clear glass jar, forest-green lid, lemon pickle
5. `products/groundnut-chutney-powder-front.jpg` — Matte cream & earthy stand-up pouch
6. `products/flax-seed-chutney-powder-front.jpg` — Matte cream & bronze stand-up pouch
7. `products/kadle-kobri-chutney-powder-front.jpg` — Matte cream & olive-earthy stand-up pouch
8. `products/niger-seeds-chutney-powder-front.jpg` — Matte cream & charcoal-earthy stand-up pouch
9. `products/amla-powder-front.jpg` — Matte cream & forest-green resealable pouch
10. `products/carrot-powder-front.jpg` — Matte cream & carrot-orange accent pouch
11. `products/freeze-dried-strawberry-slices-front.jpg` — Cream & strawberry-red snack pouch
12. `products/freeze-dried-jamoon-cubes-front.jpg` — Cream & jamoon-purple snack pouch
13. `products/ragi-millets-malt-front.jpg` — Warm cream, earthy brown & burgundy 15-grain malt pouch

### Vector Studio Packaging Mockups (Created when AI image quota was exhausted; replace with final studio photography or client-supplied posters before launch)
1. `products/green-chilli-pickle-front.svg`
2. `products/red-chilli-pickle-front.svg`
3. `products/moringa-powder-front.svg`
4. `products/tulsi-powder-front.svg`
5. `products/methi-powder-front.svg`
6. `products/papaya-pulp-powder-front.svg`
7. `products/beetroot-powder-front.svg`
8. `products/pomegranate-powder-front.svg`
9. `products/ragi-millets-malt-ingredients.svg`
10. `categories/*.svg` (5 category overview cards)

## 2. Pre-Launch Client Approval Checklist
- [ ] Confirm official **Registered Business Address** and **Customer Support Email** in Admin → Settings & Compliance
- [ ] Enter confirmed **FSSAI Licence Number**, **GSTIN**, and **Manufacturer / Packer Details**
- [ ] Replace demonstration variant weights & demo prices (`100g / 250g / 500g`) with final commercial SKUs, MRPs, Selling Prices, and HSN/GST rates
- [ ] Upload client-approved commercial product photography (Front, Angled, Ingredients, Lifestyle, and original promotional posters)
- [ ] Enter laboratory-verified Nutritional Information tables where required and mark `IsVerifiedByClient = true`
- [ ] Review allergen declarations (especially Groundnuts, Wheat, Barley, Soyabean, Sesame, Mustard)
- [ ] Review all 5 legal policy pages (`Shipping`, `Return & Refund`, `Cancellation`, `Privacy`, `Terms`)
- [ ] Configure live **Razorpay** `KeyId`, `KeySecret`, and `WebhookSecret`
- [ ] Configure **Meta WhatsApp Cloud API** approved message templates (`order_confirmed`, `order_shipped`, `order_delivered`, `order_cancelled`)
- [ ] Configure **SMTP** credentials and **Cloudinary** storage credentials
- [ ] Change or remove development seed user/admin accounts before production deployment
