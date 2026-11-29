import { notFound } from "next/navigation";

import { LoginForm } from "@/components/login-form";
import { getDictionary } from "@/internalization/dictionaries/auth/dictionary";
import { isActiveLocale } from "@/internalization/localications";

export default async function SignInPage({
  params,
}: PageProps<"/[lang]/sign-in">) {
  const { lang } = await params;

  if (!isActiveLocale(lang)) notFound();

  const dictionary = getDictionary(lang);

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-6 md:p-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        <LoginForm dictionary={dictionary.signIn} />
      </div>
    </div>
  );
}
