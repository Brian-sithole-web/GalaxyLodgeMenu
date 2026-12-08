import { publishSharedCatalog } from "@/lib/lodgeSync";

export const menuCatalogStorageKey = "galaxylodge-menu-catalog";
export const menuCatalogChangedEvent = "galaxylodge-catalog";

export const ingredientWarnings = [
  "Gluten free",
  "Dairy free",
  "Egg",
  "Fish",
  "Nuts",
  "Peanut",
  "Sesame",
  "Soy",
  "Vegan",
  "Vegetarian",
  "Spicy",
  "Sugar free",
] as const;

export const itemLabels = ["New", "Bestseller"] as const;
export const serviceModes = ["Dine-in", "Takeaway", "Delivery"] as const;
export const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export type PriceOption = {
  id: string;
  label: string;
  amount: string;
};

export type ModifierOption = {
  id: string;
  name: string;
  price: string;
};

export type ModifierGroup = {
  id: string;
  name: string;
  requirement: "optional" | "required";
  options: ModifierOption[];
};

export type MenuItem = {
  id: string;
  name: string;
  description: string;
  photoDataUrl: string;
  labels: string[];
  serviceModes: string[];
  size: string;
  unit: string;
  prepTimeMinutes: string;
  ingredientWarnings: string[];
  featured: boolean;
  soldOut: boolean;
  visible: boolean;
  prices: PriceOption[];
  modifierGroupIds: string[];
  localizedName: string;
  localizedDescription: string;
};

export type MenuCategory = {
  id: string;
  name: string;
  description: string;
  visible: boolean;
  modifierGroupIds: string[];
  items: MenuItem[];
};

export type LodgeMenu = {
  id: string;
  name: string;
  description: string;
  linkedStoreName: string;
  categories: MenuCategory[];
  modifierGroups: ModifierGroup[];
};

export type MenuCatalog = {
  menus: LodgeMenu[];
  archivedMenus: LodgeMenu[];
};

/** Helper. Builds a short id for menus, categories, items, and prices. */
export function createMenuRecordId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Helper. Shows a stored amount as South African rand. */
export function formatMenuPrice(amount: string): string {
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount)) {
    return amount;
  }
  return `R ${numericAmount.toFixed(2)}`;
}

function createPriceOption(label: string, amount: string): PriceOption {
  return { id: createMenuRecordId(), label, amount };
}

type LodgeDish = {
  id: string;
  categoryName: "Cocktails" | "Lodge plates";
  name: string;
  description: string;
  photoPath: string;
  amount: string;
  unit: string;
  prepTimeMinutes: string;
  serviceModes: string[];
  ingredientWarnings: string[];
  featured: boolean;
};

const lodgeDishCategoryDescriptions: Record<LodgeDish["categoryName"], string> = {
  Cocktails: "Cold drinks from the lodge bar.",
  "Lodge plates": "Main meals from the lodge kitchen.",
};

const lodgeDishes: LodgeDish[] = [
  {
    id: "dish-frozen-lemon",
    categoryName: "Cocktails",
    name: "Frozen lemon cocktail",
    description: "A frozen lemon drink in a salt-rimmed glass, finished with a fresh lemon wheel.",
    photoPath: "/menu/frozen-lemon.jpg",
    amount: "65",
    unit: "glass",
    prepTimeMinutes: "5",
    serviceModes: ["Dine-in", "Takeaway"],
    ingredientWarnings: [],
    featured: true,
  },
  {
    id: "dish-tropical-sunset",
    categoryName: "Cocktails",
    name: "Tropical sunset",
    description: "A tall orange-and-red cooler, served with grapes and a straw.",
    photoPath: "/menu/tropical-sunset.jpg",
    amount: "70",
    unit: "glass",
    prepTimeMinutes: "5",
    serviceModes: ["Dine-in", "Takeaway"],
    ingredientWarnings: [],
    featured: true,
  },
  {
    id: "dish-salt-rim-margarita",
    categoryName: "Cocktails",
    name: "Salt-rim margarita",
    description: "A pale citrus margarita with a salt rim. Ask for it classic, or frozen with lemon.",
    photoPath: "/menu/salt-rim-margarita.jpg",
    amount: "65",
    unit: "glass",
    prepTimeMinutes: "5",
    serviceModes: ["Dine-in", "Takeaway"],
    ingredientWarnings: [],
    featured: false,
  },
  {
    id: "dish-blue-lagoon",
    categoryName: "Cocktails",
    name: "Blue lagoon",
    description: "A tall blue cooler over ice, served with lemon and a straw.",
    photoPath: "/menu/blue-lagoon.jpg",
    amount: "70",
    unit: "glass",
    prepTimeMinutes: "5",
    serviceModes: ["Dine-in", "Takeaway"],
    ingredientWarnings: [],
    featured: false,
  },
  {
    id: "dish-berry-freeze",
    categoryName: "Cocktails",
    name: "Berry freeze",
    description: "A frozen red berry drink in a wide glass, served with grapes and a straw.",
    photoPath: "/menu/berry-freeze.jpg",
    amount: "72",
    unit: "glass",
    prepTimeMinutes: "5",
    serviceModes: ["Dine-in", "Takeaway"],
    ingredientWarnings: [],
    featured: true,
  },
  {
    id: "dish-pap-and-stew",
    categoryName: "Lodge plates",
    name: "Pap and stew",
    description: "Maize pap with a rich stew, beetroot, and a fresh salad.",
    photoPath: "/menu/pap-and-stew.jpg",
    amount: "145",
    unit: "plate",
    prepTimeMinutes: "20",
    serviceModes: ["Dine-in", "Takeaway", "Delivery"],
    ingredientWarnings: [],
    featured: true,
  },
  {
    id: "dish-seafood-platter",
    categoryName: "Lodge plates",
    name: "Seafood platter",
    description: "Prawns, fried fish, calamari rings, and yellow rice on one plate.",
    photoPath: "/menu/seafood-platter.jpg",
    amount: "245",
    unit: "plate",
    prepTimeMinutes: "25",
    serviceModes: ["Dine-in", "Takeaway", "Delivery"],
    ingredientWarnings: ["Fish"],
    featured: true,
  },
];

/** Helper. One pictured lodge dish, with a stable id so a saved menu is not given the same dish twice. */
function menuItemFromLodgeDish(dish: LodgeDish): MenuItem {
  return {
    id: dish.id,
    name: dish.name,
    description: dish.description,
    photoDataUrl: dish.photoPath,
    labels: ["New"],
    serviceModes: dish.serviceModes,
    size: "1",
    unit: dish.unit,
    prepTimeMinutes: dish.prepTimeMinutes,
    ingredientWarnings: dish.ingredientWarnings,
    featured: dish.featured,
    soldOut: false,
    visible: true,
    prices: [{ id: `${dish.id}-price`, label: "Regular", amount: dish.amount }],
    modifierGroupIds: [],
    localizedName: "",
    localizedDescription: "",
  };
}

function lodgeDishesFor(categoryName: LodgeDish["categoryName"]): MenuItem[] {
  return lodgeDishes.filter((dish) => dish.categoryName === categoryName).map(menuItemFromLodgeDish);
}

function createMenuItem(
  details: Omit<MenuItem, "id" | "prices" | "photoDataUrl"> & {
    prices: Array<Omit<PriceOption, "id">>;
    photoDataUrl?: string;
  },
): MenuItem {
  return {
    ...details,
    photoDataUrl: details.photoDataUrl ?? "",
    id: createMenuRecordId(),
    prices: details.prices.map((price) => createPriceOption(price.label, price.amount)),
  };
}

/** Helper. The first menu a new lodge sees before they add their own. */
export function createSeedCatalog(): MenuCatalog {
  const sauceGroupId = createMenuRecordId();
  const sauceGroup: ModifierGroup = {
    id: sauceGroupId,
    name: "Sauce",
    requirement: "optional",
    options: [
      { id: createMenuRecordId(), name: "Pepper", price: "0" },
      { id: createMenuRecordId(), name: "Mushroom", price: "15" },
    ],
  };

  const lodgeMenu: LodgeMenu = {
    id: "galaxy-lodge-menu",
    name: "Galaxy Lodge Menu",
    description: "Breakfast, lodge plates, and drinks for The Galaxy Space.",
    linkedStoreName: "Galaxy Lodge",
    modifierGroups: [sauceGroup],
    categories: [
      {
        id: createMenuRecordId(),
        name: "Starters",
        description: "Small plates to open the meal.",
        visible: true,
        modifierGroupIds: [],
        items: [
          createMenuItem({
            name: "Galaxy salad",
            description: "Leaves, citrus, and toasted seeds.",
            labels: ["New"],
            serviceModes: ["Dine-in", "Takeaway"],
            size: "1",
            unit: "plate",
            prepTimeMinutes: "8",
            ingredientWarnings: ["Vegetarian", "Nuts"],
            featured: true,
            soldOut: false,
            visible: true,
            prices: [{ label: "Regular", amount: "75" }],
            modifierGroupIds: [],
            localizedName: "",
            localizedDescription: "",
          }),
        ],
      },
      {
        id: createMenuRecordId(),
        name: "Lodge plates",
        description: "Main meals from the lodge kitchen.",
        visible: true,
        modifierGroupIds: [sauceGroupId],
        items: [
          createMenuItem({
            name: "Grilled chicken",
            description: "Charred chicken with seasonal vegetables.",
            labels: ["Bestseller"],
            serviceModes: ["Dine-in", "Takeaway", "Delivery"],
            size: "1",
            unit: "plate",
            prepTimeMinutes: "18",
            ingredientWarnings: [],
            featured: true,
            soldOut: false,
            visible: true,
            prices: [
              { label: "Regular", amount: "145" },
              { label: "Large", amount: "175" },
            ],
            modifierGroupIds: [],
            localizedName: "",
            localizedDescription: "",
          }),
          ...lodgeDishesFor("Lodge plates"),
        ],
      },
      {
        id: createMenuRecordId(),
        name: "Drinks",
        description: "Coffee and cold drinks.",
        visible: true,
        modifierGroupIds: [],
        items: [
          createMenuItem({
            name: "Lodge coffee",
            description: "Freshly brewed coffee.",
            labels: [],
            serviceModes: ["Dine-in", "Takeaway"],
            size: "1",
            unit: "cup",
            prepTimeMinutes: "4",
            ingredientWarnings: [],
            featured: false,
            soldOut: false,
            visible: true,
            prices: [{ label: "Regular", amount: "35" }],
            modifierGroupIds: [],
            localizedName: "",
            localizedDescription: "",
          }),
        ],
      },
      {
        id: "category-cocktails",
        name: "Cocktails",
        description: lodgeDishCategoryDescriptions.Cocktails,
        visible: true,
        modifierGroupIds: [],
        items: lodgeDishesFor("Cocktails"),
      },
    ],
  };

  return { menus: [lodgeMenu], archivedMenus: [] };
}

/** Helper. Reads the lodge catalog from this browser, or seeds it the first time. */
export function readMenuCatalog(): MenuCatalog {
  if (typeof window === "undefined") {
    return createSeedCatalog();
  }

  const storedCatalog = window.localStorage.getItem(menuCatalogStorageKey);
  if (!storedCatalog) {
    const seedCatalog = createSeedCatalog();
    writeMenuCatalog(seedCatalog);
    return seedCatalog;
  }

  try {
    const parsedCatalog = JSON.parse(storedCatalog) as MenuCatalog;
    if (!Array.isArray(parsedCatalog.menus) || !Array.isArray(parsedCatalog.archivedMenus)) {
      return createSeedCatalog();
    }
    const savedCatalog = withDishPhotos(parsedCatalog);
    const catalogWithLodgeDishes = ensureLodgeDishes(savedCatalog);
    if (catalogWithLodgeDishes !== savedCatalog) {
      writeMenuCatalog(catalogWithLodgeDishes);
    }
    return catalogWithLodgeDishes;
  } catch {
    return createSeedCatalog();
  }
}

/**
 * Helper. Adds the pictured lodge dishes to a menu that was saved before these photos existed.
 * A dish that is already on the menu, including in the archive, is left as the lodge saved it.
 */
function ensureLodgeDishes(catalog: MenuCatalog): MenuCatalog {
  const missingDishes = lodgeDishes.filter((dish) => !catalogHasDish(catalog, dish.id));
  if (missingDishes.length === 0 || catalog.menus.length === 0) {
    return catalog;
  }

  const targetMenuId = catalog.menus.some((menu) => menu.id === "galaxy-lodge-menu")
    ? "galaxy-lodge-menu"
    : catalog.menus[0].id;

  return {
    ...catalog,
    menus: catalog.menus.map((menu) => {
      if (menu.id !== targetMenuId) {
        return menu;
      }

      const categories = menu.categories.map((category) => ({ ...category, items: [...category.items] }));
      for (const dish of missingDishes) {
        let category = categories.find((currentCategory) => currentCategory.name === dish.categoryName);
        if (!category) {
          category = {
            id: dish.categoryName === "Cocktails" ? "category-cocktails" : createMenuRecordId(),
            name: dish.categoryName,
            description: lodgeDishCategoryDescriptions[dish.categoryName],
            visible: true,
            modifierGroupIds: [],
            items: [],
          };
          categories.push(category);
        }
        category.items.push(menuItemFromLodgeDish(dish));
      }

      return { ...menu, categories };
    }),
  };
}

function catalogHasDish(catalog: MenuCatalog, dishId: string): boolean {
  return [...catalog.menus, ...catalog.archivedMenus].some((menu) =>
    (menu.categories ?? []).some((category) => (category.items ?? []).some((item) => item.id === dishId)),
  );
}

/** Helper. Older saved dishes have no picture. A blank picture stays off the guest card until the admin adds one. */
function withDishPhotos(catalog: MenuCatalog): MenuCatalog {
  const addPhotoField = (menu: LodgeMenu): LodgeMenu => ({
    ...menu,
    categories: (menu.categories ?? []).map((category) => ({
      ...category,
      items: (category.items ?? []).map((item) => ({
        ...item,
        photoDataUrl: typeof item.photoDataUrl === "string" ? item.photoDataUrl : "",
      })),
    })),
  });

  return {
    menus: catalog.menus.map(addPhotoField),
    archivedMenus: catalog.archivedMenus.map(addPhotoField),
  };
}

export type DishPhotoFailure = "not-image" | "too-large" | "unreadable";

/**
 * Helper. Shrinks a chosen picture so it can be stored with the dish and shown on the guest menu.
 * Runs in the browser because it draws the picture onto a canvas.
 */
export function readDishPhotoFile(pictureFile: File): Promise<{ photoDataUrl: string } | { failure: DishPhotoFailure }> {
  if (!pictureFile.type.startsWith("image/")) {
    return Promise.resolve({ failure: "not-image" });
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(pictureFile);
    const picture = new Image();
    picture.onload = () => {
      const longestSide = Math.max(picture.width, picture.height);
      const scale = longestSide > 640 ? 640 / longestSide : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(picture.width * scale));
      canvas.height = Math.max(1, Math.round(picture.height * scale));
      const drawingContext = canvas.getContext("2d");
      if (!drawingContext) {
        URL.revokeObjectURL(objectUrl);
        resolve({ failure: "unreadable" });
        return;
      }
      drawingContext.drawImage(picture, 0, 0, canvas.width, canvas.height);
      const photoDataUrl = canvas.toDataURL("image/jpeg", 0.72);
      URL.revokeObjectURL(objectUrl);
      if (photoDataUrl.length > 180000) {
        resolve({ failure: "too-large" });
        return;
      }
      resolve({ photoDataUrl });
    };
    picture.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ failure: "unreadable" });
    };
    picture.src = objectUrl;
  });
}

/**
 * Command. Adds dishes from an Excel CSV export.
 * The first row must be name, category, description, price.
 */
export function importDishesFromCsv(
  catalog: MenuCatalog,
  csvText: string,
): { catalog: MenuCatalog; count: number } | { error: "header" } {
  const rows = parseCsvRows(csvText).filter((row) => row.some((cell) => cell.trim().length > 0));
  if (rows.length < 2) {
    return { error: "header" };
  }
  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  const nameIndex = header.indexOf("name");
  const categoryIndex = header.indexOf("category");
  const descriptionIndex = header.indexOf("description");
  const priceIndex = header.indexOf("price");
  if (nameIndex < 0 || categoryIndex < 0 || priceIndex < 0) {
    return { error: "header" };
  }

  const menu = catalog.menus[0];
  if (!menu) {
    return { error: "header" };
  }

  let importedCount = 0;
  const categories = menu.categories.map((category) => ({ ...category, items: [...category.items] }));
  for (const row of rows.slice(1)) {
    const itemName = (row[nameIndex] ?? "").trim();
    const categoryName = (row[categoryIndex] ?? "").trim();
    const description = descriptionIndex >= 0 ? (row[descriptionIndex] ?? "").trim() : "";
    const price = (row[priceIndex] ?? "").trim().replace(/[^0-9.]/g, "");
    if (!itemName || !categoryName || !price || Number(price) < 0) {
      continue;
    }
    let category = categories.find((currentCategory) => currentCategory.name.toLowerCase() === categoryName.toLowerCase());
    if (!category) {
      category = {
        id: createMenuRecordId(),
        name: categoryName.slice(0, 40),
        description: "",
        visible: true,
        modifierGroupIds: [],
        items: [],
      };
      categories.push(category);
    }
    category.items.push(
      createMenuItem({
        name: itemName.slice(0, 80),
        description: description.slice(0, 280),
        labels: [],
        serviceModes: ["Dine-in", "Takeaway"],
        size: "1",
        unit: "plate",
        prepTimeMinutes: "10",
        ingredientWarnings: [],
        featured: false,
        soldOut: false,
        visible: true,
        prices: [{ label: "Regular", amount: price }],
        modifierGroupIds: [],
        localizedName: "",
        localizedDescription: "",
      }),
    );
    importedCount += 1;
  }

  if (importedCount === 0) {
    return { error: "header" };
  }

  return {
    count: importedCount,
    catalog: {
      ...catalog,
      menus: catalog.menus.map((currentMenu) => (currentMenu.id === menu.id ? { ...currentMenu, categories } : currentMenu)),
    },
  };
}

/** Helper. Splits a CSV file, including commas that sit inside quotes. */
function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const text = csvText.replace(/^\uFEFF/, "");
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (inQuotes) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
      } else {
        cell += character;
      }
      continue;
    }
    if (character === '"') {
      inQuotes = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (character !== "\r") {
      cell += character;
    }
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

/** Helper. Saves the catalog locally and sends it to the shared book when staff are signed in. */
export function writeMenuCatalog(catalog: MenuCatalog): void {
  window.localStorage.setItem(menuCatalogStorageKey, JSON.stringify(catalog));
  window.dispatchEvent(new Event(menuCatalogChangedEvent));
  void publishSharedCatalog(catalog);
}

function cloneModifierGroup(modifierGroup: ModifierGroup): ModifierGroup {
  return {
    ...modifierGroup,
    id: createMenuRecordId(),
    options: modifierGroup.options.map((option) => ({ ...option, id: createMenuRecordId() })),
  };
}

/** Helper. Copies a menu, including categories, items, and modifier groups, under a new name. */
export function duplicateLodgeMenu(menu: LodgeMenu): LodgeMenu {
  const modifierIdMap = new Map<string, string>();
  const modifierGroups = menu.modifierGroups.map((modifierGroup) => {
    const clonedGroup = cloneModifierGroup(modifierGroup);
    modifierIdMap.set(modifierGroup.id, clonedGroup.id);
    return clonedGroup;
  });

  return {
    ...menu,
    id: createMenuRecordId(),
    name: `${menu.name} copy`,
    linkedStoreName: "",
    modifierGroups,
    categories: menu.categories.map((category) => ({
      ...category,
      id: createMenuRecordId(),
      modifierGroupIds: category.modifierGroupIds.map((modifierGroupId) => modifierIdMap.get(modifierGroupId) ?? modifierGroupId),
      items: category.items.map((item) => ({
        ...item,
        id: createMenuRecordId(),
        modifierGroupIds: item.modifierGroupIds.map((modifierGroupId) => modifierIdMap.get(modifierGroupId) ?? modifierGroupId),
        prices: item.prices.map((price) => ({ ...price, id: createMenuRecordId() })),
      })),
    })),
  };
}

/** Helper. A blank item used by the Add New button in the items column. */
export function createEmptyMenuItem(): MenuItem {
  return {
    id: createMenuRecordId(),
    name: "",
    description: "",
    photoDataUrl: "",
    labels: [],
    serviceModes: ["Dine-in", "Takeaway"],
    size: "",
    unit: "",
    prepTimeMinutes: "",
    ingredientWarnings: [],
    featured: false,
    soldOut: false,
    visible: true,
    prices: [createPriceOption("Regular", "")],
    modifierGroupIds: [],
    localizedName: "",
    localizedDescription: "",
  };
}
