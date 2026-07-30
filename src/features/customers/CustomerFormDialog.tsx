import { useEffect, useState } from "react";
import { Dialog } from "../../components/ui/Dialog";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import type { Customer, CustomerInput } from "../../types/customer";

interface CustomerFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CustomerInput) => Promise<void>;
  customer?: Customer | null; // present = edit mode
}

const emptyForm: CustomerInput = { name: "", phone: "", whatsapp: "", address: "" };

export function CustomerFormDialog({ open, onClose, onSubmit, customer }: CustomerFormDialogProps) {
  const isEdit = !!customer;
  const [form, setForm] = useState<CustomerInput>(emptyForm);
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [errors, setErrors] = useState<Partial<Record<keyof CustomerInput, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      const initial = customer
        ? { name: customer.name, phone: customer.phone, whatsapp: customer.whatsapp, address: customer.address }
        : emptyForm;
      setForm(initial);
      setSameAsPhone(!customer || customer.phone === customer.whatsapp);
      setErrors({});
      setSubmitError(null);
    }
  }, [open, customer]);

  function validate(): boolean {
    const next: Partial<Record<keyof CustomerInput, string>> = {};
    if (!form.name.trim()) next.name = "Customer name is required.";
    const digits = form.phone.replace(/\D/g, "");
    if (digits.length !== 10) next.phone = "Enter a valid 10-digit phone number.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      await onSubmit({ ...form, whatsapp: sameAsPhone ? form.phone : form.whatsapp });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Couldn't save customer. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit customer" : "New customer"}
      description={isEdit ? "Update this customer's contact details." : "Add a customer before creating a job card."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="customer-form" loading={submitting}>
            {isEdit ? "Save changes" : "Add customer"}
          </Button>
        </>
      }
    >
      <form id="customer-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          label="Customer name"
          placeholder="e.g. Arun Kumar"
          autoFocus
          value={form.name}
          error={errors.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <Input
          label="Phone number"
          placeholder="10-digit mobile number"
          mono
          inputMode="numeric"
          value={form.phone}
          error={errors.phone}
          onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
        />
        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-sm text-[var(--color-ink-700)]">
            <input
              type="checkbox"
              checked={sameAsPhone}
              onChange={(e) => setSameAsPhone(e.target.checked)}
              className="size-4 rounded border-[var(--color-border-strong)] accent-[var(--color-brand-500)]"
            />
            WhatsApp number is the same as phone
          </label>
          {!sameAsPhone && (
            <Input
              placeholder="WhatsApp number"
              mono
              inputMode="numeric"
              value={form.whatsapp}
              onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))}
            />
          )}
        </div>
        <Input
          label="Address"
          placeholder="Street, area, city"
          value={form.address}
          onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
        />
        {submitError && (
          <p className="rounded-[var(--radius-control)] bg-[var(--color-danger-50)] px-3 py-2 text-sm text-[var(--color-danger-500)]">
            {submitError}
          </p>
        )}
      </form>
    </Dialog>
  );
}
