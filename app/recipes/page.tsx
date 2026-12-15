import { redirect } from "next/navigation";

/** AI recipe generation is a future proposal, not an active demo feature. */
export default function RecipesPage() {
  redirect("/future-proposals#ai-recipes");
}
