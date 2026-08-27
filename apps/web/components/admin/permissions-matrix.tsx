"use client";

import { Checkbox } from "@/components/ui/checkbox";
import {
  RESOURCES,
  ACTIONS,
  RESOURCE_LABELS,
  type ResourceAction,
} from "@/lib/permissions/catalog";

const ACTION_LABELS: Record<(typeof ACTIONS)[number], string> = {
  view: "View",
  create: "Create",
  update: "Update",
  delete: "Delete",
};

/**
 * Resource × action toggle matrix for editing an access role's grants.
 * Emits a flat list of "resource.action" tuples.
 */
export function PermissionsMatrix({
  value,
  onChange,
}: {
  value: ResourceAction[];
  onChange: (next: ResourceAction[]) => void;
}) {
  const set = new Set(value);

  function toggle(resource: ResourceAction) {
    const next = new Set(set);
    if (next.has(resource)) {
      next.delete(resource);
    } else {
      next.add(resource);
    }
    onChange(Array.from(next).sort());
  }

  function toggleResource(resource: (typeof RESOURCES)[number]) {
    const next = new Set(set);
    const all = ACTIONS.map((a) => `${resource}.${a}` as ResourceAction);
    const hasAll = all.every((t) => next.has(t));
    all.forEach((t) => (hasAll ? next.delete(t) : next.add(t)));
    onChange(Array.from(next).sort());
  }

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50 text-left">
            <th className="p-2 font-medium">Resource</th>
            {ACTIONS.map((action) => (
              <th key={action} className="p-2 text-center font-medium">
                {ACTION_LABELS[action]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {RESOURCES.map((resource) => {
            const all = ACTIONS.map((a) => `${resource}.${a}` as ResourceAction);
            const hasAll = all.every((t) => set.has(t));
            return (
              <tr key={resource} className="border-b last:border-0">
                <td className="p-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                    <Checkbox
                      checked={hasAll}
                      onCheckedChange={() => toggleResource(resource)}
                      aria-label={`Select all actions for ${RESOURCE_LABELS[resource]}`}
                    />
                    {RESOURCE_LABELS[resource]}
                  </label>
                </td>
                {ACTIONS.map((action) => {
                  const token = `${resource}.${action}` as ResourceAction;
                  return (
                    <td key={action} className="p-2 text-center">
                      <Checkbox
                        checked={set.has(token)}
                        onCheckedChange={() => toggle(token)}
                        aria-label={`${RESOURCE_LABELS[resource]}: ${ACTION_LABELS[action]}`}
                      />
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}