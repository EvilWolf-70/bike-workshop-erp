import { useEffect, useState } from "react";
import { Dialog } from "../../components/ui/Dialog";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { SearchSelect } from "../../components/ui/SearchSelect";
import type { Vehicle, VehicleInput } from "../../types/vehicle";
import * as vehicleService from "../../services/api/vehicleService";

interface VehicleFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: VehicleInput) => Promise<void>;
  vehicle?: Vehicle | null;
  presetOwnerId?: string | null; // pre-select owner when adding a vehicle from a customer's page
}

const emptyForm: VehicleInput = {
  registrationNumber: "",
  brand: "",
  model: "",
  ownerId: "",
  engineNumber: "",
  chassisNumber: "",
  odometer: 0,
};

export function VehicleFormDialog({ open, onClose, onSubmit, vehicle, presetOwnerId }: VehicleFormDialogProps) {
  const isEdit = !!vehicle;
  const [form, setForm] = useState<VehicleInput>(emptyForm);
  const [owners, setOwners] = useState<{ id: string; name: string; phone: string }[]>([]);
  const [errors, setErrors] = useState<Partial<Record<keyof VehicleInput, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      vehicleService.fetchOwnerOptions().then(setOwners);
      const initial = vehicle
        ? {
            registrationNumber: vehicle.registrationNumber,
            brand: vehicle.brand,
            model: vehicle.model,
            ownerId: vehicle.ownerId,
            engineNumber: vehicle.engineNumber,
            chassisNumber: vehicle.chassisNumber,
            odometer: vehicle.odometer,
          }
        : { ...emptyForm, ownerId: presetOwnerId ?? "" };
      setForm(initial);
      setErrors({});
      setSubmitError(null);
    }
  }, [open, vehicle, presetOwnerId]);

  function validate(): boolean {
    const next: Partial<Record<keyof VehicleInput, string>> = {};
    if (!form.registrationNumber.trim()) next.registrationNumber = "Registration number is required.";
    if (!form.brand.trim()) next.brand = "Brand is required.";
    if (!form.model.trim()) next.model = "Model is required.";
    if (!form.ownerId) next.ownerId = "Select an owner.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Couldn't save vehicle. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const ownerOptions = owners.map((o) => ({ id: o.id, label: o.name, sublabel: o.phone }));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit vehicle" : "New vehicle"}
      description={isEdit ? "Update this vehicle's details." : "Add a vehicle before creating a job card."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="vehicle-form" loading={submitting}>
            {isEdit ? "Save changes" : "Add vehicle"}
          </Button>
        </>
      }
    >
      <form id="vehicle-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <SearchSelect
          label="Owner"
          placeholder="Search customer by name or phone"
          options={ownerOptions}
          value={form.ownerId || null}
          onChange={(id) => setForm((f) => ({ ...f, ownerId: id ?? "" }))}
          error={errors.ownerId}
          emptyMessage="No customers found. Add a customer first."
        />
        <Input
          label="Registration number"
          placeholder="e.g. TN 74 AB 4521"
          mono
          autoFocus
          value={form.registrationNumber}
          error={errors.registrationNumber}
          onChange={(e) => setForm((f) => ({ ...f, registrationNumber: e.target.value.toUpperCase() }))}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Brand"
            placeholder="e.g. Honda"
            value={form.brand}
            error={errors.brand}
            onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
          />
          <Input
            label="Model"
            placeholder="e.g. Activa 6G"
            value={form.model}
            error={errors.model}
            onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Engine number"
            mono
            placeholder="Optional"
            value={form.engineNumber}
            onChange={(e) => setForm((f) => ({ ...f, engineNumber: e.target.value }))}
          />
          <Input
            label="Chassis number"
            mono
            placeholder="Optional"
            value={form.chassisNumber}
            onChange={(e) => setForm((f) => ({ ...f, chassisNumber: e.target.value }))}
          />
        </div>
        <Input
          label="Odometer (km)"
          type="number"
          min={0}
          placeholder="0"
          value={form.odometer || ""}
          onChange={(e) => setForm((f) => ({ ...f, odometer: Number(e.target.value) }))}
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
