using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using MokshaHarvest.Domain.Entities;
using MokshaHarvest.Domain.Enums;

namespace MokshaHarvest.Infrastructure.Persistence;

public static class DbInitializer
{
    public static readonly string[] Roles = ["Customer", "Admin", "SuperAdmin", "OrderManager"];

    public static async Task SeedAsync(IServiceProvider serviceProvider, IHostEnvironment env, CancellationToken ct = default)
    {
        using var scope = serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<ApplicationRole>>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DbInitializer");

        if (db.Database.IsNpgsql())
        {
            await db.Database.MigrateAsync(ct);
        }
        else
        {
            await db.Database.EnsureCreatedAsync(ct);
        }

        // 1. Seed Roles
        foreach (var roleName in Roles)
        {
            if (!await roleManager.RoleExistsAsync(roleName))
            {
                await roleManager.CreateAsync(new ApplicationRole
                {
                    Name = roleName,
                    Description = $"{roleName} role for Moksha Harvest"
                });
            }
        }

        // 2. Seed Dev Accounts only in Development/Testing (never invent prod passwords)
        if (env.IsDevelopment() || env.IsEnvironment("Testing"))
        {
            await EnsureDevUserAsync(userManager, "admin@mokshaharvest.local", "Moksha@Admin2026!", "Moksha Harvest Admin", ["SuperAdmin", "Admin"], db, ct);
            await EnsureDevUserAsync(userManager, "customer@mokshaharvest.local", "Moksha@User2026!", "Ananya Rao", ["Customer"], db, ct);
        }
        else
        {
            var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
            var seedAdminEmail = config["SeedAdmin:Email"];
            var seedAdminPassword = config["SeedAdmin:Password"];
            if (!string.IsNullOrWhiteSpace(seedAdminEmail) && !string.IsNullOrWhiteSpace(seedAdminPassword))
            {
                await EnsureDevUserAsync(userManager, seedAdminEmail.Trim(), seedAdminPassword, "Moksha Harvest SuperAdmin", ["SuperAdmin", "Admin"], db, ct);
            }
        }

        // 3. Seed Store Settings (no invented FSSAI, GSTIN, address, or official email)
        if (!await db.StoreSettings.AnyAsync(ct))
        {
            var settings = new List<StoreSetting>
            {
                new() { Key = "Brand:Name", Group = "Brand", Value = "Moksha Harvest", Description = "Storefront brand name", IsPublic = true },
                new() { Key = "Brand:Tagline", Group = "Brand", Value = "Pure • Natural • Authentic", Description = "Brand tagline", IsPublic = true },
                new() { Key = "Brand:Message", Group = "Brand", Value = "Made with Care for Better Living", Description = "Brand message", IsPublic = true },
                new() { Key = "Contact:WhatsAppNumber", Group = "Contact", Value = "+91 9482893969", Description = "Official WhatsApp & phone number", IsPublic = true },
                new() { Key = "Social:InstagramHandle", Group = "Social", Value = "@moksha_harvest", Description = "Instagram handle", IsPublic = true },
                new() { Key = "Social:InstagramUrl", Group = "Social", Value = "https://www.instagram.com/moksha_harvest/", Description = "Instagram URL", IsPublic = true },
                new() { Key = "Business:Address", Group = "Business", Value = "", Description = "Registered business address (configure in Admin Settings)", IsPublic = true },
                new() { Key = "Contact:SupportEmail", Group = "Contact", Value = "", Description = "Official customer support email (configure in Admin Settings)", IsPublic = true },
                new() { Key = "Compliance:FssaiLicenseNumber", Group = "Compliance", Value = "", Description = "FSSAI licence number (configure before launch)", IsPublic = true },
                new() { Key = "Compliance:Gstin", Group = "Compliance", Value = "", Description = "GSTIN (configure before launch)", IsPublic = true },
                new() { Key = "Compliance:ManufacturerDetails", Group = "Compliance", Value = "", Description = "Manufacturer / Packer details (configure before launch)", IsPublic = true },
                new() { Key = "Storefront:Announcements", Group = "Storefront", Value = "Homemade goodness, delivered to your doorstep.|Bulk orders available — enquire on WhatsApp.|Discover authentic Karnataka flavours.", Description = "Pipe-separated announcement bar items", IsPublic = true },
                new() { Key = "Payments:CodEnabled", Group = "Payments", Value = "true", Description = "Global Cash on Delivery toggle", IsPublic = true },
                new() { Key = "Shipping:DefaultFreeThreshold", Group = "Shipping", Value = "799", Description = "Configurable free shipping threshold in INR", IsPublic = true }
            };
            db.StoreSettings.AddRange(settings);
        }
        else
        {
            var waSetting = await db.StoreSettings.FirstOrDefaultAsync(s => s.Key == "Contact:WhatsAppNumber", ct);
            if (waSetting is not null && waSetting.Value == "+91 8073848154")
            {
                waSetting.Value = "+91 9482893969";
                waSetting.UpdatedAtUtc = DateTime.UtcNow;
            }
        }

        // 4. Seed Shipping Zones & Rates
        if (!await db.ShippingZones.AnyAsync(ct))
        {
            var kaZone = new ShippingZone
            {
                Name = "Karnataka & South India",
                StatesCommaSeparated = "Karnataka,Tamil Nadu,Kerala,Andhra Pradesh,Telangana,Goa",
                PinCodePrefixes = "56,57,58,59,60,61,62,63,64,67,68,69,50,51,52,53",
                IsServiceable = true,
                IsCodAvailable = true,
                EstimatedDaysMin = 2,
                EstimatedDaysMax = 4,
                Rates = new List<ShippingRate>
                {
                    new() { Name = "Standard Karnataka & South Shipping", BaseCharge = 49m, FreeShippingThreshold = 799m, PerKgExtraCharge = 25m, IsActive = true }
                }
            };
            var restIndiaZone = new ShippingZone
            {
                Name = "All India Standard",
                StatesCommaSeparated = "All India",
                PinCodePrefixes = null,
                IsServiceable = true,
                IsCodAvailable = true,
                EstimatedDaysMin = 4,
                EstimatedDaysMax = 7,
                Rates = new List<ShippingRate>
                {
                    new() { Name = "Pan-India Standard Shipping", BaseCharge = 79m, FreeShippingThreshold = 999m, PerKgExtraCharge = 40m, IsActive = true }
                }
            };
            db.ShippingZones.AddRange(kaZone, restIndiaZone);
        }

        // 5. Seed Categories & 19 Products (dev catalogue seed)
        if (!await db.Categories.AnyAsync(ct))
        {
            var catPickles = new Category
            {
                Name = "Homemade Pickles",
                Slug = "pickles",
                Description = "Traditional small-batch homemade Indian pickles prepared with sun-cured produce and aromatic spices.",
                ImageUrl = "/images/products/mango-pickle-front.jpg",
                DisplayOrder = 1,
                MetaTitle = "Homemade Pickles | Moksha Harvest",
                MetaDescription = "Explore homemade Mango, Lemon, Green Chilli, and Red Chilli pickles crafted with traditional recipes."
            };
            var catChutney = new Category
            {
                Name = "Chutney Powders",
                Slug = "chutney-powders",
                Description = "Authentic Karnataka-style roasted chutney pudis crafted to pair with idli, dosa, chapati, rice, and ragi mudde.",
                ImageUrl = "/images/products/groundnut-chutney-powder-front.jpg",
                DisplayOrder = 2,
                MetaTitle = "Traditional Chutney Powders | Moksha Harvest",
                MetaDescription = "Traditional Karnataka chutney powders including Groundnut, Flax Seed, Kadle Kobri, and Niger Seeds."
            };
            var catHealthy = new Category
            {
                Name = "Healthy Powders",
                Slug = "healthy-powders",
                Description = "Carefully dried fruit, leaf, and root powders prepared for everyday kitchen blends, smoothies, and recipes.",
                ImageUrl = "/images/products/amla-powder-front.jpg",
                DisplayOrder = 3,
                MetaTitle = "Natural Healthy Powders | Moksha Harvest",
                MetaDescription = "Natural Amla, Moringa, Tulsi, Methi, Papaya Pulp, Carrot, Beetroot, and Pomegranate powders."
            };
            var catFreezeDried = new Category
            {
                Name = "Freeze-Dried Fruits",
                Slug = "freeze-dried-fruits",
                Description = "Crisp, flavourful freeze-dried fruit snacks packed in resealable pouches for convenient everyday enjoyment.",
                ImageUrl = "/images/products/freeze-dried-strawberry-slices-front.jpg",
                DisplayOrder = 4,
                MetaTitle = "Freeze-Dried Fruits | Moksha Harvest",
                MetaDescription = "Crisp Freeze-Dried Strawberry Slices and Jamoon Fruit Cubes in resealable snack pouches."
            };
            var catMillets = new Category
            {
                Name = "Millets & Malt",
                Slug = "millets-and-malt",
                Description = "Wholesome multi-grain millet blends rooted in traditional home kitchens.",
                ImageUrl = "/images/products/ragi-millets-malt-front.jpg",
                DisplayOrder = 5,
                MetaTitle = "Millets & Malt | Moksha Harvest",
                MetaDescription = "Traditional 15-ingredient Ragi Millets Malt crafted with millets, pulses, red rice, and warm spices."
            };

            db.Categories.AddRange(catPickles, catChutney, catHealthy, catFreezeDried, catMillets);

            var products = BuildAll19Products(catPickles.Id, catChutney.Id, catHealthy.Id, catFreezeDried.Id, catMillets.Id);
            db.Products.AddRange(products);

            logger.LogInformation("Seeded {CategoryCount} categories and {ProductCount} Moksha Harvest products.", 5, products.Count);
        }

        // 6. Seed Banners
        if (!await db.Banners.AnyAsync(ct))
        {
            db.Banners.AddRange(
                new Banner
                {
                    Title = "Rooted in Tradition. Made for Better Living.",
                    Subtitle = "Discover homemade pickles, traditional Karnataka chutney powders, wholesome millets, and crisp freeze-dried fruits.",
                    ImageUrl = "/images/banners/karnataka-flavours.jpg",
                    CtaText = "Shop Now",
                    CtaLink = "/shop",
                    Placement = "Hero",
                    DisplayOrder = 1,
                    IsActive = true
                },
                new Banner
                {
                    Title = "Bulk & Wholesale Enquiries Welcome",
                    Subtitle = "Custom bulk packs available for retail partners, corporate gifting, events, and hospitality.",
                    ImageUrl = "/images/banners/karnataka-flavours.jpg",
                    CtaText = "Enquire for Bulk Orders",
                    CtaLink = "/bulk-orders",
                    Placement = "BulkOrders",
                    DisplayOrder = 2,
                    IsActive = true
                }
            );
        }

        // 7. Seed a dev sample coupon (clearly labeled demo coupon)
        if (env.IsDevelopment() && !await db.Coupons.AnyAsync(ct))
        {
            db.Coupons.Add(new Coupon
            {
                Code = "MOKSHADEMO10",
                Description = "Development demo coupon: 10% off on orders above ₹499 (up to ₹150)",
                DiscountType = DiscountType.Percentage,
                DiscountValue = 10m,
                MinimumOrderAmount = 499m,
                MaxDiscountAmount = 150m,
                StartsAtUtc = DateTime.UtcNow.AddDays(-1),
                EndsAtUtc = DateTime.UtcNow.AddYears(1),
                IsActive = true
            });
        }

        await db.SaveChangesAsync(ct);
    }

    private static async Task EnsureDevUserAsync(
        UserManager<ApplicationUser> userManager,
        string email,
        string password,
        string fullName,
        string[] roles,
        AppDbContext db,
        CancellationToken ct)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            user = new ApplicationUser
            {
                UserName = email,
                Email = email,
                FullName = fullName,
                EmailConfirmed = true,
                IsActive = true
            };
            var res = await userManager.CreateAsync(user, password);
            if (res.Succeeded)
            {
                await userManager.AddToRolesAsync(user, roles);
                db.CustomerProfiles.Add(new CustomerProfile
                {
                    UserId = user.Id,
                    PreferredLanguage = "en",
                    WhatsAppOptIn = false,
                    EmailMarketingOptIn = false
                });
            }
        }
    }

    private static List<Product> BuildAll19Products(Guid picklesId, Guid chutneyId, Guid healthyId, Guid freezeId, Guid milletsId)
    {
        var list = new List<Product>();
        int order = 1;

        Product MakeProduct(
            Guid catId,
            string name,
            string slug,
            string shortDesc,
            string desc,
            string imageUrl,
            PackagingType packaging,
            string[] ingredients,
            string howToUse,
            string storage,
            string shelfLife,
            bool featured,
            bool bestSeller,
            decimal demoPrice100g,
            decimal demoPrice250g,
            string skuPrefix,
            string[]? allergens = null,
            string? secondaryImageUrl = null)
        {
            var p = new Product
            {
                CategoryId = catId,
                Name = name,
                Slug = slug,
                ShortDescription = shortDesc,
                Description = desc,
                HowToUse = howToUse,
                StorageInstructions = storage,
                ShelfLife = shelfLife,
                ManufacturerDetails = null, // Configurable in Admin Settings
                CountryOfOrigin = "India",
                IsVegetarian = true,
                IsFeatured = featured,
                IsBestSeller = bestSeller,
                IsActive = true,
                IsDraft = false,
                MetaTitle = $"{name} | Moksha Harvest",
                MetaDescription = shortDesc,
                DisplayOrder = order++,
                ComplianceReviewStatus = "PendingClientApproval",
                ComplianceNotes = "Development demonstration weights, pricing, and mockup assets require client confirmation prior to commercial launch."
            };

            p.Images.Add(new ProductImage
            {
                ImageUrl = imageUrl,
                AltText = $"{name} - Moksha Harvest packaging mockup",
                ImageType = ProductImageType.FrontPackaging,
                IsPrimary = true,
                DisplayOrder = 1,
                IsClientApproved = false,
                Notes = "Client review packaging mockup"
            });

            if (!string.IsNullOrWhiteSpace(secondaryImageUrl))
            {
                p.Images.Add(new ProductImage
                {
                    ImageUrl = secondaryImageUrl,
                    AltText = $"{name} - Ingredients and serving overview",
                    ImageType = ProductImageType.Ingredients,
                    IsPrimary = false,
                    DisplayOrder = 2,
                    IsClientApproved = false
                });
            }

            // Example development-only variants
            var v1 = new ProductVariant
            {
                Sku = $"{skuPrefix}-100G-DEV",
                Weight = 100,
                WeightUnit = WeightUnit.G,
                VariantLabel = "100g (Demo)",
                PackagingType = packaging,
                Mrp = Math.Round(demoPrice100g * 1.15m, 0),
                SellingPrice = demoPrice100g,
                TaxRatePercent = 5m,
                IsActive = true,
                LowStockThreshold = 10,
                IsDemoPrice = true,
                DisplayOrder = 1,
                Inventory = new Inventory { AvailableStock = 40, ReservedStock = 0 }
            };
            var v2 = new ProductVariant
            {
                Sku = $"{skuPrefix}-250G-DEV",
                Weight = 250,
                WeightUnit = WeightUnit.G,
                VariantLabel = "250g (Demo)",
                PackagingType = packaging,
                Mrp = Math.Round(demoPrice250g * 1.15m, 0),
                SellingPrice = demoPrice250g,
                TaxRatePercent = 5m,
                IsActive = true,
                LowStockThreshold = 10,
                IsDemoPrice = true,
                DisplayOrder = 2,
                Inventory = new Inventory { AvailableStock = 30, ReservedStock = 0 }
            };
            var v3 = new ProductVariant
            {
                Sku = $"{skuPrefix}-500G-DEV",
                Weight = 500,
                WeightUnit = WeightUnit.G,
                VariantLabel = "500g (Demo)",
                PackagingType = packaging,
                Mrp = Math.Round(demoPrice250g * 2.15m, 0),
                SellingPrice = Math.Round(demoPrice250g * 1.85m, 0),
                TaxRatePercent = 5m,
                IsActive = true,
                LowStockThreshold = 8,
                IsDemoPrice = true,
                DisplayOrder = 3,
                Inventory = new Inventory { AvailableStock = 20, ReservedStock = 0 }
            };

            p.Variants.Add(v1);
            p.Variants.Add(v2);
            p.Variants.Add(v3);

            int ingOrder = 1;
            foreach (var ing in ingredients)
            {
                p.Ingredients.Add(new ProductIngredient
                {
                    Name = ing,
                    DisplayOrder = ingOrder++,
                    IsPrimaryIngredient = ingOrder <= 3
                });
            }

            if (allergens is not null)
            {
                foreach (var al in allergens)
                {
                    p.Allergens.Add(new ProductAllergen
                    {
                        AllergenName = al,
                        SeverityNote = "Contains allergen. Prepared in a facility that may handle nuts, sesame, and grains.",
                        IsMayContain = false
                    });
                }
            }

            return p;
        }

        // Category 1: Homemade Pickles (1-4)
        list.Add(MakeProduct(
            picklesId, "Mango Pickle", "mango-pickle",
            "Classic homemade raw mango pickle prepared with cold-pressed oil and traditional spices.",
            "Crafted in small batches following time-honoured Karnataka home recipes, our Mango Pickle pairs crisp raw mango pieces with mustard, fenugreek, and aromatic red chillies.",
            "/images/products/mango-pickle-front.jpg", PackagingType.GlassJar,
            ["Raw Mango", "Edible Vegetable Oil", "Salt", "Red Chilli Powder", "Mustard Seeds", "Fenugreek Seeds", "Turmeric", "Asafoetida"],
            "Serve alongside steamed rice, curd rice, dosa, chapati, or parathas. Always use a dry spoon.",
            "Store in a cool, dry place away from direct sunlight. Keep jar tightly closed.",
            "Configurable by Admin (Demo: 12 months)", true, true, 149m, 299m, "MH-PKL-MNG",
            ["Mustard"]));

        list.Add(MakeProduct(
            picklesId, "Lemon Pickle", "lemon-pickle",
            "Tangy, matured homemade lemon pickle balanced with roasted spice blends.",
            "Juicy farm-picked lemons cured naturally with salt and traditional spices for a bright, tangy accompaniment to everyday Indian meals.",
            "/images/products/lemon-pickle-front.jpg", PackagingType.GlassJar,
            ["Lemon", "Salt", "Red Chilli Powder", "Turmeric", "Mustard Seeds", "Fenugreek Seeds", "Edible Oil", "Asafoetida"],
            "Ideal with curd rice, khichdi, idli, chapati, and travel meals. Use a clean dry spoon.",
            "Store in a cool, dry place in an airtight glass jar.",
            "Configurable by Admin", true, false, 139m, 279m, "MH-PKL-LMN",
            ["Mustard"]));

        list.Add(MakeProduct(
            picklesId, "Green Chilli Pickle", "green-chilli-pickle",
            "Zesty homemade green chilli pickle tempered with mustard and tangy spices.",
            "Fresh green chillies gently pickled with mustard, turmeric, and traditional tempering for a crisp, lively burst of spice.",
            "/images/products/green-chilli-pickle-front.svg", PackagingType.GlassJar,
            ["Green Chillies", "Mustard Seeds", "Lemon Juice / Tamarind", "Salt", "Turmeric", "Fenugreek", "Edible Oil"],
            "Enjoy a spoonful with bhakri, ragi mudde, dosa, or dal-rice.",
            "Store in a cool, dry place away from moisture.",
            "Configurable by Admin", false, false, 139m, 269m, "MH-PKL-GCH",
            ["Mustard"]));

        list.Add(MakeProduct(
            picklesId, "Red Chilli Pickle", "red-chilli-pickle",
            "Rich, bold homemade red chilli pickle prepared with traditional aromatic spices.",
            "Sun-ripened red chillies blended with roasted spices and tangy seasoning to bring warmth and depth to traditional meals.",
            "/images/products/red-chilli-pickle-front.svg", PackagingType.GlassJar,
            ["Red Chillies", "Mustard Seeds", "Fenugreek Seeds", "Salt", "Tamarind", "Turmeric", "Edible Oil", "Asafoetida"],
            "Pair with chapati, paratha, curd rice, or millet rotis. Use a dry spoon.",
            "Store tightly sealed in a cool, dry place.",
            "Configurable by Admin", false, true, 149m, 289m, "MH-PKL-RCH",
            ["Mustard"]));

        // Category 2: Traditional Chutney Powders (5-8)
        list.Add(MakeProduct(
            chutneyId, "Groundnut Chutney Powder", "groundnut-chutney-powder",
            "Roasted Karnataka-style groundnut chutney pudi with garlic, cumin, and red chillies.",
            "A beloved North Karnataka staple made by slow-roasting groundnuts and grinding them with dry red chillies, cumin, and curry leaves for an earthy, nutty flavour.",
            "/images/products/groundnut-chutney-powder-front.jpg", PackagingType.StandUpPouch,
            ["Roasted Groundnuts (Peanuts)", "Dry Red Chillies", "Cumin Seeds", "Curry Leaves", "Salt", "Tamarind"],
            "Mix with cold-pressed oil or ghee and serve with jolada rotti, chapati, dosa, idli, or hot rice.",
            "Reseal pouch tightly after each use and store in a cool, dry place.",
            "Configurable by Admin", true, true, 119m, 239m, "MH-CHT-GND",
            ["Groundnuts / Peanuts"]));

        list.Add(MakeProduct(
            chutneyId, "Flax Seed Chutney Powder", "flax-seed-chutney-powder",
            "Nutty roasted flax seed chutney pudi crafted with traditional South Indian spices.",
            "Slow-roasted flax seeds (agase) ground coarsely with aromatic spices and curry leaves following authentic Karnataka kitchen methods.",
            "/images/products/flax-seed-chutney-powder-front.jpg", PackagingType.StandUpPouch,
            ["Roasted Flax Seeds", "Dry Red Chillies", "Cumin Seeds", "Curry Leaves", "Garlic (optional/configurable)", "Salt"],
            "Enjoy with hot rice and ghee, idli, dosa, or chapati.",
            "Keep resealed in a cool, dry place away from heat and moisture.",
            "Configurable by Admin", true, false, 129m, 249m, "MH-CHT-FLX"));

        list.Add(MakeProduct(
            chutneyId, "Kadle Kobri Chutney Powder", "kadle-kobri-chutney-powder",
            "Classic roasted gram and dry coconut chutney powder for idli, dosa, and rice.",
            "A fragrant everyday Karnataka chutney pudi combining roasted Bengal gram (hurigadale) and dry copra with tempered red chillies and curry leaves.",
            "/images/products/kadle-kobri-chutney-powder-front.jpg", PackagingType.StandUpPouch,
            ["Roasted Gram (Hurigadale)", "Dry Coconut (Kobri)", "Dry Red Chillies", "Curry Leaves", "Tamarind", "Salt"],
            "Sprinkle over hot idli or dosa with a drizzle of ghee or oil, or mix with warm rice.",
            "Store in an airtight container or resealable pouch in a cool, dry place.",
            "Configurable by Admin", false, true, 125m, 245m, "MH-CHT-KKB"));

        list.Add(MakeProduct(
            chutneyId, "Niger Seeds Chutney Powder", "niger-seeds-chutney-powder",
            "Authentic Gurellu (niger seed) chutney powder with earthy, smoky roasted notes.",
            "Known locally as Gurellu Chutney Pudi, this cherished Karnataka specialty blends roasted niger seeds with spices for a deeply savoury accompaniment.",
            "/images/products/niger-seeds-chutney-powder-front.jpg", PackagingType.StandUpPouch,
            ["Roasted Niger Seeds (Gurellu)", "Dry Red Chillies", "Cumin Seeds", "Curry Leaves", "Tamarind", "Salt"],
            "Serve alongside ragi mudde, jolada rotti, chapati, dosa, or hot steamed rice.",
            "Reseal pouch carefully after use; store away from sunlight.",
            "Configurable by Admin", false, false, 139m, 269m, "MH-CHT-NGR"));

        // Category 3: Healthy Powders (9-16)
        list.Add(MakeProduct(
            healthyId, "Amla Powder", "amla-powder",
            "Finely milled dried Indian gooseberry powder for everyday culinary use.",
            "Prepared from carefully selected Indian gooseberries (amla), shade-dried and finely milled without added colours or preservatives.",
            "/images/products/amla-powder-front.jpg", PackagingType.StandUpPouch,
            ["Dried Indian Gooseberry (Amla)"],
            "Stir into warm water, herbal infusions, chutneys, or culinary blends as desired.",
            "Store in a cool, dry place with the pouch tightly resealed.",
            "Configurable by Admin", true, true, 129m, 249m, "MH-HLP-AML"));

        list.Add(MakeProduct(
            healthyId, "Moringa Powder", "moringa-powder",
            "Fine green moringa leaf powder gently dried to preserve natural colour and aroma.",
            "Made from carefully cleaned and dried moringa leaves milled into a smooth powder suitable for soups, smoothies, rotis, and everyday recipes.",
            "/images/products/moringa-powder-front.svg", PackagingType.StandUpPouch,
            ["Dried Moringa Leaves"],
            "Add a teaspoon to smoothies, buttermilk, dal, paratha dough, or soups.",
            "Keep away from moisture and direct sunlight; reseal tightly.",
            "Configurable by Admin", true, true, 139m, 269m, "MH-HLP-MRG"));

        list.Add(MakeProduct(
            healthyId, "Tulsi Powder", "tulsi-powder",
            "Aromatic dried holy basil leaf powder for teas and home kitchen blends.",
            "Fragrant tulsi leaves dried carefully and ground fine for stirring into warm herbal teas, spice blends, and everyday kitchen preparations.",
            "/images/products/tulsi-powder-front.svg", PackagingType.StandUpPouch,
            ["Dried Tulsi (Holy Basil) Leaves"],
            "Steep in hot water for herbal tea or blend into warm spice infusions.",
            "Store in a cool, dry place away from direct sunlight.",
            "Configurable by Admin", false, false, 129m, 249m, "MH-HLP-TLS"));

        list.Add(MakeProduct(
            healthyId, "Methi Powder", "methi-powder",
            "Pure ground fenugreek seed powder for tadka, pickles, and everyday cooking.",
            "Selected golden fenugreek seeds cleaned and finely milled for authentic flavour in Indian curries, sambar, pickles, and kitchen preparations.",
            "/images/products/methi-powder-front.svg", PackagingType.StandUpPouch,
            ["Fenugreek Seeds (Methi)"],
            "Use in curries, sambar, homemade pickles, or traditional culinary mixes.",
            "Keep tightly sealed in a cool, dry cabinet.",
            "Configurable by Admin", false, false, 109m, 209m, "MH-HLP-MTH"));

        list.Add(MakeProduct(
            healthyId, "Papaya Pulp Powder", "papaya-pulp-powder",
            "Natural dried papaya fruit powder for smoothies, baking, and desserts.",
            "Made from ripe papaya pulp gently dehydrated and ground into a convenient fruit powder with natural tropical flavour.",
            "/images/products/papaya-pulp-powder-front.svg", PackagingType.StandUpPouch,
            ["Dehydrated Papaya Pulp"],
            "Blend into smoothies, milkshakes, porridge, yogurt bowls, or baked goods.",
            "Store tightly resealed in a cool, dry place; avoid humidity.",
            "Configurable by Admin", false, false, 159m, 309m, "MH-HLP-PPY"));

        list.Add(MakeProduct(
            healthyId, "Carrot Powder", "carrot-powder",
            "Vibrant natural dried carrot powder for soups, doughs, and colourful recipes.",
            "Prepared from fresh carrots gently dried and finely milled to bring natural colour and mild sweetness to soups, rotis, pasta, and smoothies.",
            "/images/products/carrot-powder-front.jpg", PackagingType.StandUpPouch,
            ["Dehydrated Carrot"],
            "Mix into chapati or poori dough, soups, baby/family porridges, sauces, or smoothies.",
            "Keep tightly sealed in a dry, cool place.",
            "Configurable by Admin", false, false, 149m, 289m, "MH-HLP-CRT"));

        list.Add(MakeProduct(
            healthyId, "Beetroot Powder", "beetroot-powder",
            "Rich crimson dried beetroot powder for smoothies, batters, and baking.",
            "Finely ground dehydrated beetroot offering deep natural ruby colour and earthy sweetness for dosa batters, rotis, smoothies, and desserts.",
            "/images/products/beetroot-powder-front.svg", PackagingType.StandUpPouch,
            ["Dehydrated Beetroot"],
            "Stir into milk, smoothies, dosa or chapati batter, soups, or natural frosting.",
            "Reseal firmly after use and store away from humidity.",
            "Configurable by Admin", true, false, 149m, 289m, "MH-HLP-BTR"));

        list.Add(MakeProduct(
            healthyId, "Pomegranate Powder", "pomegranate-powder",
            "Tangy-sweet dried pomegranate powder for chutneys, drinks, and seasoning.",
            "Carefully dried pomegranate milled into a versatile fruit powder ideal for beverages, yogurt bowls, chaats, and culinary seasoning.",
            "/images/products/pomegranate-powder-front.svg", PackagingType.StandUpPouch,
            ["Dehydrated Pomegranate"],
            "Sprinkle over fruit bowls, salads, buttermilk, or blend into refreshing drinks.",
            "Store in a cool, dry place with pouch zipped shut.",
            "Configurable by Admin", false, false, 169m, 329m, "MH-HLP-PMG"));

        // Category 4: Freeze-Dried Fruits (17-18)
        list.Add(MakeProduct(
            freezeId, "Freeze-Dried Strawberry Slices", "freeze-dried-strawberry-slices",
            "Crisp, ruby-red freeze-dried strawberry slices in a resealable snack pouch.",
            "Real strawberry slices gently freeze-dried to preserve their natural fruit aroma, bright colour, and satisfying crunch—without added sugar.",
            "/images/products/freeze-dried-strawberry-slices-front.jpg", PackagingType.StandUpPouch,
            ["Strawberry Slices"],
            "Enjoy straight from the pouch as a crisp fruit snack, or top oatmeal, cereal, yogurt, and desserts.",
            "Reseal pouch immediately after opening to keep slices crisp.",
            "Configurable by Admin", true, true, 199m, 389m, "MH-FDF-STR"));

        list.Add(MakeProduct(
            freezeId, "Freeze-Dried Jamoon Fruit Cubes", "freeze-dried-jamoon-cubes",
            "Vibrant purple freeze-dried jamoon (Indian blackberry) cubes with authentic tangy-sweet taste.",
            "Seasonally harvested jamoon fruit cut into bite-sized cubes and freeze-dried for crisp texture and unmistakable purple berry flavour year-round.",
            "/images/products/freeze-dried-jamoon-cubes-front.jpg", PackagingType.StandUpPouch,
            ["Jamoon Fruit (Syzygium cumini)"],
            "Snack directly from the pouch or blend into smoothies, mocktails, and dessert bowls.",
            "Keep tightly sealed in a cool, dry spot to retain crunch.",
            "Configurable by Admin", true, false, 189m, 369m, "MH-FDF-JMN"));

        // Category 5: Millets & Malt (19) - Exact 15 ingredients from prompt!
        list.Add(MakeProduct(
            milletsId, "Ragi Millets Malt", "ragi-millets-malt",
            "Traditional 15-ingredient roasted ragi, multi-millet, pulse, and spice malt blend.",
            "Our signature Ragi Millets Malt combines 15 carefully roasted grains, millets, pulses, and aromatic seeds—including Ragi, Pearl Millets, Foxtail Millet, Red Rice, White Jowar, and Ajwain—ground fine for comforting daily drinks and porridge.",
            "/images/products/ragi-millets-malt-front.jpg", PackagingType.StandUpPouch,
            [
                "Ragi",
                "Black Gram",
                "Sesame",
                "Horse Gram",
                "Wheat",
                "Soyabean",
                "Methi",
                "Pearl Millets",
                "Foxtail Millet",
                "Green Gram",
                "Red Rice",
                "White Jowar",
                "Red Gram",
                "Barley",
                "Ajwain"
            ],
            "Mix 2 tablespoons of Ragi Millets Malt in cold water or milk to make a smooth paste, then simmer in 200ml water or milk for 3–5 minutes while stirring. Sweeten with jaggery or add buttermilk and a pinch of salt.",
            "Store in an airtight container or keep the pouch tightly resealed in a cool, dry place.",
            "Configurable by Admin", true, true, 149m, 289m, "MH-MLT-RGI",
            ["Wheat (Gluten)", "Barley (Gluten)", "Soyabean", "Sesame"],
            "/images/products/ragi-millets-malt-ingredients.svg"));

        return list;
    }
}
