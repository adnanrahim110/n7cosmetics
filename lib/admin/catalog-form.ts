import type { ZodError } from "zod";

export type FieldErrors = Record<string, string[]>;

export interface CatalogFormState {
  error?: string;
  fieldErrors?: FieldErrors;
}

export type CatalogAction = (previous: CatalogFormState, data: FormData) => Promise<CatalogFormState>;

export function fieldError(name: string, message: string): CatalogFormState {
  return { fieldErrors: { [name]: [message] } };
}

export function validationErrors(error: ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const [field, subfield] = issue.path;
    const name = field === "fragranceNotes" ? `${String(subfield)}Notes`
      : field === "scentProfile" ? `scent.${String(subfield)}`
      : String(field).replace(/Pence$/, "");
    (errors[name] ??= []).push(issue.message);
  }
  return errors;
}
