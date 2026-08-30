import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { orders } from "./orders";

export const products = sqliteTable(
  "products",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    sku: text("sku").notNull().unique(),
    description: text("description"),
    price: real("price").notNull(),
    stock: integer("stock").notNull().default(0),
    minStock: integer("min_stock").notNull().default(0),
    status: text("status", { enum: ["active", "draft", "archived"] })
      .notNull()
      .default("active"),
    category: text("category"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    skuIdx: index("products_sku_idx").on(t.sku),
    statusIdx: index("products_status_idx").on(t.status),
  }),
);

export const productsRelations = relations(products, ({ many }) => ({
  orderItems: many(orders),
}));

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
