import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql, relations } from "drizzle-orm";
import { products } from "./products";

export const STOCK_MOVEMENT_TYPES = [
  "purchase",
  "sale",
  "adjustment",
  "return",
  "cancel",
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const productStockMovements = sqliteTable(
  "product_stock_movements",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),

    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),

    // Positive = stock in, negative = stock out
    delta: integer("delta").notNull(),

    type: text("type", { enum: STOCK_MOVEMENT_TYPES }).notNull(),

    referenceType: text("reference_type"),
    referenceId: text("reference_id"),

    notes: text("notes"),

    actorId: text("actor_id").notNull(),
    actorName: text("actor_name").notNull(),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => ({
    productIdx: index("product_stock_movements_product_idx").on(t.productId),
    createdIdx: index("product_stock_movements_created_idx").on(t.createdAt),
  }),
);

export const productStockMovementsRelations = relations(
  productStockMovements,
  ({ one }) => ({
    product: one(products, {
      fields: [productStockMovements.productId],
      references: [products.id],
    }),
  }),
);

export type ProductStockMovement = typeof productStockMovements.$inferSelect;
export type NewProductStockMovement =
  typeof productStockMovements.$inferInsert;
