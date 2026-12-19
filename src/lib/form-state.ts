export type FormState = {
  ok: boolean;
  message?: string;
  errors?: Record<string, string[] | undefined>;
};

export const initialFormState: FormState = { ok: false };