import { getDictionary } from "@/internalization/dictionaries/meta/dictionary";
import { defaultLocale } from "@/internalization/localications";

const dictionary = getDictionary(defaultLocale);

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-1 flex-col items-center justify-center gap-2">
      <h1 className="text-2xl font-bold">{dictionary.notFound.title}</h1>
      <p className="text-muted-foreground">
        {dictionary.notFound.description}
      </p>
    </main>
  );
}
