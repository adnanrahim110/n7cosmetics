"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import type { CatalogAction, CatalogFormState, FieldErrors } from "@/lib/admin/catalog-form";
import { cn } from "@/lib/cn";

interface Props {
  action: CatalogAction;
  validate: (form: FormData) => FieldErrors;
  children: ReactNode;
  className?: string;
}

interface FormContext {
  errors?: FieldErrors;
  pending: boolean;
  changed: (name: string) => void;
}

const CatalogContext = createContext<FormContext | null>(null);

export function useCatalogField(name: string, hint?: string, liveError?: string) {
  const context = useContext(CatalogContext);
  const id = useId();
  const message = context?.errors?.[name]?.[0] ?? liveError;
  return {
    pending: context?.pending ?? false,
    changed: () => context?.changed(name),
    attributes: {
      "aria-invalid": message ? true : undefined,
      "aria-describedby": message ? [id, hint].filter(Boolean).join(" ") : hint,
    },
    error: message ? <span id={id} role="alert" className="mt-1 block text-sm font-medium text-red-700">{message}</span> : null,
  };
}

const dependentFields: Record<string, string[]> = {
  name: ["slug"],
  collectionId: ["sortOrder", "slug"],
  collectionIds: ["categoryIds", "inspiredBy", "productCode"],
  status: ["stockOnHand", "primaryMedia"],
  showConcentration: ["concentrationPercentage"],
  price: ["compareAtPrice"],
  primaryMedia: ["videoMedia"],
  galleryMedia: ["videoMedia"],
  "scent.intensity": ["scent.evidence"],
  "scent.projection": ["scent.evidence"],
  "scent.longevity": ["scent.evidence"],
};

export default function CatalogForm({ action, validate, children, className }: Props) {
  const ref = useRef<HTMLFormElement>(null);
  const saving = useRef(false);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<CatalogFormState>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!attempt) return;
    const first = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]:not([hidden]), [data-invalid="true"], [data-form-error]');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [attempt]);

  function check(form: HTMLFormElement, data: FormData) {
    const errors = validate(data);
    // An unfinished numeric value is serialized as an empty optional field.
    for (const input of form.querySelectorAll<HTMLInputElement>('input[type="number"]')) {
      if (input.validity.badInput) errors[input.name] = ["Enter a valid number."];
    }
    return errors;
  }

  function changed(name: string) {
    if (!feedback.fieldErrors) return;
    // Read custom selects, uploads and conditional inputs after React commits their new values.
    requestAnimationFrame(() => {
      const form = ref.current;
      if (!form || saving.current) return;
      const current = check(form, new FormData(form));
      const affected = [name, ...(dependentFields[name] ?? [])];
      setFeedback(previous => {
        const remaining = { ...previous.fieldErrors };
        for (const field of affected) {
          if (!remaining[field]) continue;
          if (current[field]) remaining[field] = current[field];
          else delete remaining[field];
        }
        return { ...previous, fieldErrors: Object.keys(remaining).length ? remaining : undefined };
      });
    });
  }

  function showErrors(state: CatalogFormState) {
    setFeedback(state);
    setAttempt(count => count + 1);
  }

  return (
    <CatalogContext.Provider value={{ pending, errors: feedback.fieldErrors, changed }}>
      <form
        ref={ref}
        method="post"
        noValidate
        aria-busy={pending}
        className={cn("mt-7 pb-44 sm:pb-28", className)}
        onChange={event => {
          const input = event.target;
          if ((input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) && input.name && input.type !== "file") {
            changed(input.name);
          }
        }}
        onSubmit={event => {
          event.preventDefault();
          if (saving.current || pending) return;
          const form = event.currentTarget;
          const data = new FormData(form);
          const errors = check(form, data);
          if (Object.keys(errors).length) {
            showErrors({ fieldErrors: errors });
            return;
          }
          saving.current = true;
          setFeedback({});
          startTransition(async () => {
            try {
              const result = await action({}, data);
              if (result) showErrors(result);
            } catch (error) {
              unstable_rethrow(error);
              showErrors({ error: "Couldn’t confirm the save. Check your connection and verify the item before retrying." });
            } finally {
              saving.current = false;
            }
          });
        }}
      >
        {feedback.error && (
          <div data-form-error role="alert" tabIndex={-1} className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {feedback.error}
          </div>
        )}
        {children}
      </form>
    </CatalogContext.Provider>
  );
}
