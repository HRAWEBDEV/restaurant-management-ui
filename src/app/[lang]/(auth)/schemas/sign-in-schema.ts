import { z } from "zod";

const signInFormSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional(),
});

type SignInFormMessages = {
  email: string;
  password: string;
};

function createSignInFormSchema(messages: SignInFormMessages) {
  return z.object({
    email: z.email(messages.email),
    password: z.string().min(1, messages.password),
  });
}

type SignInFormValues = z.infer<typeof signInFormSchema>;

export { createSignInFormSchema, signInFormSchema };
export type { SignInFormMessages, SignInFormValues };
