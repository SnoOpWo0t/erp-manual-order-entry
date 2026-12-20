"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { ApiClientError, apiRequest, errorMessage } from "@/lib/api-client";
import { createCustomerSchema, toFieldErrors, type CreateCustomerInput } from "@/lib/validation";
import type { Customer } from "@/types/domain";

interface CreateCustomerDialogProps {
  /** Pre-fill from what the user typed in the customer search. */
  initialSearch: string;
  onClose: () => void;
  onCreated: (customer: Customer) => void;
}

type FieldName = keyof CreateCustomerInput;

function initialValues(search: string): CreateCustomerInput {
  // A search that looks like a phone number pre-fills phone, otherwise name.
  const looksLikePhone = /^[\d\s()+.-]{3,}$/.test(search);
  return {
    name: looksLikePhone ? "" : search,
    phone: looksLikePhone ? search : "",
    address: "",
  };
}

/**
 * "+ Create New Customer" modal. Rendered outside the order <form> and owns
 * only its own fields, so the order draft is untouched while it is open.
 */
export function CreateCustomerDialog({ initialSearch, onClose, onCreated }: CreateCustomerDialogProps) {
  const [values, setValues] = useState<CreateCustomerInput>(() => initialValues(initialSearch));
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  function firstErrors(errors: Record<string, string[]>): Partial<Record<FieldName, string>> {
    return {
      name: errors.name?.[0],
      phone: errors.phone?.[0],
      address: errors.address?.[0],
    };
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // Stop the submit from bubbling to any ancestor form.
    event.stopPropagation();
    setFormError(null);

    const parsed = createCustomerSchema.safeParse(values);
    if (!parsed.success) {
      setFieldErrors(firstErrors(toFieldErrors(parsed.error)));
      return;
    }

    setSubmitting(true);
    try {
      const customer = await apiRequest<Customer>("/api/customers", {
        method: "POST",
        body: parsed.data,
      });
      onCreated(customer);
    } catch (error) {
      if (error instanceof ApiClientError && Object.keys(error.fieldErrors).length > 0) {
        setFieldErrors(firstErrors(error.fieldErrors));
      } else {
        setFormError(errorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      title="New customer"
      description="The customer will be selected on the order automatically. Nothing else on the order changes."
      onClose={onClose}
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {formError && <Alert tone="error" title="Could not save customer">{formError}</Alert>}

        <Field label="Name" required error={fieldErrors.name}>
          {(control) => (
            <input
              {...control}
              autoFocus
              autoComplete="off"
              value={values.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="e.g. Karim Ahmed"
              className="control h-10 px-3 text-sm"
            />
          )}
        </Field>

        <Field
          label="Phone number"
          required
          error={fieldErrors.phone}
          hint="Bangladeshi mobile, e.g. 01711000001 or +8801711000001. Must be unique."
        >
          {(control) => (
            <input
              {...control}
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={values.phone}
              onChange={(event) => update("phone", event.target.value)}
              placeholder="01XXXXXXXXX"
              className="control h-10 px-3 font-mono text-sm tabular-nums"
            />
          )}
        </Field>

        <Field label="Delivery address" required error={fieldErrors.address}>
          {(control) => (
            <textarea
              {...control}
              rows={3}
              value={values.address}
              onChange={(event) => update("address", event.target.value)}
              placeholder="House, road, area, city"
              className="control resize-none px-3 py-2.5 text-sm"
            />
          )}
        </Field>

        <div className="mt-2 flex justify-end gap-2">
          <Button onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            {submitting ? "Saving…" : "Save & select"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
