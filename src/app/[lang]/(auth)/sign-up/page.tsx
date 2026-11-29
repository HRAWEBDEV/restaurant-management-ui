import { notFound } from "next/navigation";

import { SignUpForm } from "@/components/SignUpForm";
import { getDictionary } from "@/internalization/dictionaries/auth/dictionary";
import { isActiveLocale } from "@/internalization/localications";

export default async function SignUpPage({
  params,
}: PageProps<"/[lang]/sign-up">) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  const dictionary = getDictionary(lang);

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-6 md:p-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        <SignUpForm dictionary={dictionary.signUp} />
      </div>
    </div>
  );
}
