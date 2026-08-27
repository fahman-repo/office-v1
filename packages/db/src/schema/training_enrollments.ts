// Re-export point so the schema index can import both training tables
// from a single canonical path. The definitions live in `./trainings.ts`
// to keep relations in one place.
export * from "./trainings";
