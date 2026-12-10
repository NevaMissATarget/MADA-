import type { Metadata } from "next";
import { speciesKeyOf } from "@/lib/market-shared";
import { fallbackRecipeSet } from "@/lib/recipes-fallback";
import { RecipeStudio } from "@/components/recipes/recipe-studio";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recipe studio — Cook this fish",
};

/**
 * /recipes — the AI Multi-Cuisine Recipe Studio. The initial set renders
 * synchronously from the curated bilingual fallback (instant, always works);
 * voice/text search and species chips then hit /api/ai/recipes for live
 * GLM generation when ZAI_API_KEY is configured.
 */
export default async function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<{ fish?: string }>;
}) {
  const { fish } = await searchParams;
  const initialSet = fallbackRecipeSet(fish ? speciesKeyOf(fish) : "hamour");

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <RecipeStudio initialSet={initialSet} initialSource="fallback" />
    </div>
  );
}
