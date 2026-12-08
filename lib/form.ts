import { startTransition } from "react";

/**
 * React 19 clears a form after its action runs, even when saving failed.
 * Use together with action={action} so typed values stay on screen after an error.
 */
export function keepValuesOnSubmit(action: (formData: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  };
}
