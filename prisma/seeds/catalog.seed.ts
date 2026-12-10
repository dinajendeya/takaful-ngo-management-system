import { prisma } from "../../src/lib/prisma.js";
import { CategoryType, Unit } from "../../src/generated/prisma/enums.js";

export async function seedCatalog() {
  console.log("  -> Seeding Catalog (Categories & Items)...");

  // 1. Define Categories
  const categoriesToSeed = [
    { name: CategoryType.FOOD, description: "Essential food supplies and non-perishables." },
    { name: CategoryType.CLEANING, description: "Hygiene and sanitation supplies for families." },
    { name: CategoryType.BLANKETS, description: "Warm bedding and winterization items." },
    { name: CategoryType.SCHOOL, description: "Educational supplies for students." },
    { name: CategoryType.ELECTRONICS, description: "Essential electronics and power sources." },
    { name: CategoryType.MEDICAL, description: "First aid, medicines, and medical supplies." },
    { name: CategoryType.MONETARY, description: "Cash assistance and financial aid." },
    { name: CategoryType.COURSE, description: "Vocational training and educational courses." },
  ];

  const categoryMap = new Map<CategoryType, bigint>();

  // 2. Upsert Categories
  for (const cat of categoriesToSeed) {
    const category = await prisma.category.upsert({
      where: { name: cat.name },
      update: { description: cat.description },
      create: { name: cat.name, description: cat.description },
    });
    categoryMap.set(cat.name, category.id);
  }

  // 3. Define Items
  const itemsToSeed = [
    // FOOD
    { name: "Wheat Flour", category: CategoryType.FOOD, unit: Unit.KILOGRAM, desc: "Basic flour for bread making." },
    { name: "White Rice", category: CategoryType.FOOD, unit: Unit.KILOGRAM, desc: "Long grain rice." },
    { name: "Cooking Oil", category: CategoryType.FOOD, unit: Unit.LITER, desc: "Vegetable oil for cooking." },
    { name: "Canned Beans", category: CategoryType.FOOD, unit: Unit.BOX, desc: "Foul medames, ready to eat." },
    { name: "Milk Powder", category: CategoryType.FOOD, unit: Unit.PACKAGE, desc: "Nutritious milk powder for children." },

    // MEDICAL
    { name: "First Aid Kit", category: CategoryType.MEDICAL, unit: Unit.SET, desc: "Basic medical supplies for minor injuries." },
    { name: "Paracetamol", category: CategoryType.MEDICAL, unit: Unit.BOX, desc: "Pain relief and fever reducer." },
    { name: "Sterile Bandages", category: CategoryType.MEDICAL, unit: Unit.PACKAGE, desc: "For wound dressing." },
    { name: "Insulin Pens", category: CategoryType.MEDICAL, unit: Unit.BOX, desc: "For diabetic patients." },
    { name: "Antibiotic Ointment", category: CategoryType.MEDICAL, unit: Unit.PIECE, desc: "Topical infection prevention." },

    // BLANKETS
    { name: "Thermal Winter Blanket", category: CategoryType.BLANKETS, unit: Unit.PIECE, desc: "Heavy-duty blanket for cold weather." },
    { name: "Fleece Blanket", category: CategoryType.BLANKETS, unit: Unit.PIECE, desc: "Soft fleece blanket." },
    { name: "Foam Mattress", category: CategoryType.BLANKETS, unit: Unit.PIECE, desc: "Single size mattress for tents." },

    // CLEANING
    { name: "Bar Soap", category: CategoryType.CLEANING, unit: Unit.PIECE, desc: "Basic hygiene soap." },
    { name: "Shampoo", category: CategoryType.CLEANING, unit: Unit.BOTTLE as any, desc: "Family size shampoo." },
    { name: "Laundry Detergent", category: CategoryType.CLEANING, unit: Unit.KILOGRAM, desc: "Powder detergent." },
    { name: "Toothpaste", category: CategoryType.CLEANING, unit: Unit.PIECE, desc: "Fluoride toothpaste." },

    // SCHOOL
    { name: "A4 Notebooks", category: CategoryType.SCHOOL, unit: Unit.PACKAGE, desc: "Pack of 5 lined notebooks." },
    { name: "School Backpack", category: CategoryType.SCHOOL, unit: Unit.PIECE, desc: "Durable backpack for students." },
    { name: "Pencil Case with Stationery", category: CategoryType.SCHOOL, unit: Unit.SET, desc: "Includes pens, pencils, and eraser." },

    // ELECTRONICS
    { name: "Portable Solar Panel", category: CategoryType.ELECTRONICS, unit: Unit.PIECE, desc: "Small solar panel for charging phones." },
    { name: "Rechargeable LED Lamp", category: CategoryType.ELECTRONICS, unit: Unit.PIECE, desc: "Solar powered lamp for tents." },
    { name: "AA Batteries", category: CategoryType.ELECTRONICS, unit: Unit.PACKAGE, desc: "Pack of 4 batteries." },
  ];

  // 4. Upsert Items (Using findFirst to prevent duplicates since 'name' is not unique in schema)
  for (const item of itemsToSeed) {
    const categoryId = categoryMap.get(item.category);
    if (!categoryId) continue;

    const existingItem = await prisma.item.findFirst({
      where: { name: item.name },
    });

    if (!existingItem) {
      await prisma.item.create({
        data: {
          categoryId,
          name: item.name,
          unit: item.unit as Unit,
          description: item.desc,
        },
      });
    }
  }

  console.log(`  ✅ Catalog seeded (${categoriesToSeed.length} categories, ${itemsToSeed.length} items).`);
}