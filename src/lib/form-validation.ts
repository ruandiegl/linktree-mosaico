import { useState, type FormEvent } from "react";

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
type Errors = Record<string, string[]>;

function isControl(element: Element): element is Control {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement
  );
}

function fieldMessage(control: Control) {
  if (!control.willValidate) return;
  if (control.required && !control.value)
    return (
      control.dataset.requiredMessage || "Preencha este campo para continuar."
    );
  if (
    control.value &&
    "minLength" in control &&
    control.minLength > control.value.length
  )
    return "Use pelo menos " + control.minLength + " caracteres.";
  if (
    control.value &&
    "maxLength" in control &&
    control.maxLength >= 0 &&
    control.value.length > control.maxLength
  )
    return "Use até " + control.maxLength + " caracteres.";
  if (control.validity.typeMismatch)
    return "Informe um email válido, como nome@empresa.com.";
  if (!control.validity.valid) return "Confira este campo antes de continuar.";
}

export function useFormValidation() {
  const [errors, setErrors] = useState<Errors>({});

  function validate(form: HTMLFormElement, passwordName?: string) {
    const next: Errors = {};
    const controls = Array.from(form.elements).filter(isControl);
    for (const control of controls) {
      const message = fieldMessage(control);
      if (control.name && message) next[control.name] = [message];
    }
    if (passwordName) {
      const password = form.elements.namedItem(passwordName);
      const confirmation = form.elements.namedItem(
        passwordName + "Confirmation",
      );
      if (
        password instanceof HTMLInputElement &&
        confirmation instanceof HTMLInputElement &&
        password.value !== confirmation.value
      )
        next[confirmation.name] = [
          confirmation.value
            ? "As senhas não coincidem. Repita a nova senha."
            : "Repita a nova senha para confirmar.",
        ];
    }
    setErrors(next);
    const first = controls.find((control) => next[control.name]);
    first?.focus();
    return !first;
  }

  function clearField(event: FormEvent<HTMLFormElement>) {
    const control = event.target;
    if (!(control instanceof Element) || !isControl(control)) return;
    setErrors((previous) => {
      const next = { ...previous };
      delete next[control.name];
      if (control.autocomplete === "new-password")
        delete next[control.name + "Confirmation"];
      return next;
    });
  }

  return { errors, validate, clearField, reset: () => setErrors({}) };
}
