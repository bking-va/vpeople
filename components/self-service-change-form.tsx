"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProfileChangeGroup } from "@/lib/self-service";

type EmergencyContactDraft = {
  name: string;
  relationship: string;
  phone: string;
  alternatePhone: string;
  email: string;
  isPrimary: boolean;
};

type SelfServiceValues = {
  preferredName: string;
  pronouns: string;
  workPhone: string;
  extension: string;
  mobilePhone: string;
  homePhone: string;
  addressStreet1: string;
  addressStreet2: string;
  addressCity: string;
  addressProvince: string;
  addressPostalCode: string;
  addressCountry: string;
  contacts: EmergencyContactDraft[];
};

const GROUP_LABEL: Record<ProfileChangeGroup, string> = {
  preferred_name: "Preferred name",
  pronouns: "Pronouns",
  phone: "Phone numbers",
  address: "Address",
  emergency_contacts: "Emergency contacts",
};

function emptyContact(): EmergencyContactDraft {
  return {
    name: "",
    relationship: "",
    phone: "",
    alternatePhone: "",
    email: "",
    isPrimary: false,
  };
}

export function SelfServiceChangeForm({
  employeeId,
  values,
  pendingGroups,
}: {
  employeeId: number;
  values: SelfServiceValues;
  pendingGroups: ProfileChangeGroup[];
}) {
  const router = useRouter();
  const [group, setGroup] = useState<ProfileChangeGroup>("preferred_name");
  const [draft, setDraft] = useState({
    ...values,
    contacts: values.contacts.length > 0 ? values.contacts : [emptyContact()],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const pending = useMemo(() => new Set(pendingGroups), [pendingGroups]);

  const payloadForGroup = (): Record<string, unknown> => {
    if (group === "preferred_name") return { preferredName: draft.preferredName };
    if (group === "pronouns") return { pronouns: draft.pronouns };
    if (group === "phone") {
      return {
        workPhone: draft.workPhone,
        extension: draft.extension,
        mobilePhone: draft.mobilePhone,
        homePhone: draft.homePhone,
      };
    }
    if (group === "address") {
      return {
        addressStreet1: draft.addressStreet1,
        addressStreet2: draft.addressStreet2,
        addressCity: draft.addressCity,
        addressProvince: draft.addressProvince,
        addressPostalCode: draft.addressPostalCode,
        addressCountry: draft.addressCountry,
      };
    }
    return {
      contacts: draft.contacts.filter((contact) => contact.name.trim() && contact.phone.trim()),
    };
  };

  const submit = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/employees/${employeeId}/profile-changes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ group, payload: payloadForGroup() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Could not submit");
      }
      setNotice("Sent to People Ops. You’ll see it on your timeline when it’s reviewed.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit");
    } finally {
      setSaving(false);
    }
  };

  const updateContact = (index: number, patch: Partial<EmergencyContactDraft>) => {
    setDraft((current) => ({
      ...current,
      contacts: current.contacts.map((contact, i) =>
        i === index ? { ...contact, ...patch } : contact
      ),
    }));
  };

  return (
    <Card className="overflow-x-clip">
      <CardHeader>
        <CardTitle>Request a profile change</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          People Ops reviews preferred name, pronouns, phones, address, and emergency contacts
          before they go live. Sensitive identifiers are not collected here.
        </p>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(GROUP_LABEL) as ProfileChangeGroup[]).map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={group === item ? "default" : "outline"}
              onClick={() => setGroup(item)}
            >
              {GROUP_LABEL[item]}
              {pending.has(item) ? " · pending" : ""}
            </Button>
          ))}
        </div>

        {pending.has(group) ? (
          <p className="text-sm text-muted-foreground">
            A request for {GROUP_LABEL[group].toLowerCase()} is already with People Ops.
          </p>
        ) : null}

        {group === "preferred_name" ? (
          <div className="space-y-2">
            <Label htmlFor="preferredName">Preferred name</Label>
            <Input
              id="preferredName"
              value={draft.preferredName}
              onChange={(event) =>
                setDraft((current) => ({ ...current, preferredName: event.target.value }))
              }
            />
          </div>
        ) : null}

        {group === "pronouns" ? (
          <div className="space-y-2">
            <Label htmlFor="pronouns">Pronouns</Label>
            <Input
              id="pronouns"
              value={draft.pronouns}
              placeholder="e.g. they/them"
              onChange={(event) =>
                setDraft((current) => ({ ...current, pronouns: event.target.value }))
              }
            />
          </div>
        ) : null}

        {group === "phone" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                ["workPhone", "Work phone"],
                ["extension", "Extension"],
                ["mobilePhone", "Mobile phone"],
                ["homePhone", "Home phone"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-2 min-w-0">
                <Label htmlFor={key}>{label}</Label>
                <Input
                  id={key}
                  value={draft[key]}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, [key]: event.target.value }))
                  }
                />
              </div>
            ))}
          </div>
        ) : null}

        {group === "address" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                ["addressStreet1", "Street 1"],
                ["addressStreet2", "Street 2"],
                ["addressCity", "City"],
                ["addressProvince", "Province / state"],
                ["addressPostalCode", "Postal code"],
                ["addressCountry", "Country"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-2 min-w-0">
                <Label htmlFor={key}>{label}</Label>
                <Input
                  id={key}
                  value={draft[key]}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, [key]: event.target.value }))
                  }
                />
              </div>
            ))}
          </div>
        ) : null}

        {group === "emergency_contacts" ? (
          <div className="space-y-4">
            {draft.contacts.map((contact, index) => (
              <div key={index} className="grid grid-cols-1 gap-3 rounded-md border p-3 sm:grid-cols-2">
                <div className="space-y-2 min-w-0">
                  <Label>Name</Label>
                  <Input
                    value={contact.name}
                    onChange={(event) => updateContact(index, { name: event.target.value })}
                  />
                </div>
                <div className="space-y-2 min-w-0">
                  <Label>Relationship</Label>
                  <Input
                    value={contact.relationship}
                    onChange={(event) =>
                      updateContact(index, { relationship: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2 min-w-0">
                  <Label>Phone</Label>
                  <Input
                    value={contact.phone}
                    onChange={(event) => updateContact(index, { phone: event.target.value })}
                  />
                </div>
                <div className="space-y-2 min-w-0">
                  <Label>Alt phone</Label>
                  <Input
                    value={contact.alternatePhone}
                    onChange={(event) =>
                      updateContact(index, { alternatePhone: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2 min-w-0 sm:col-span-2">
                  <Label>Email</Label>
                  <Input
                    value={contact.email}
                    onChange={(event) => updateContact(index, { email: event.target.value })}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={contact.isPrimary}
                    onChange={(event) =>
                      updateContact(index, { isPrimary: event.target.checked })
                    }
                  />
                  Primary contact
                </label>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  contacts: [...current.contacts, emptyContact()],
                }))
              }
            >
              Add contact
            </Button>
          </div>
        ) : null}

        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {notice ? <p className="text-sm text-emerald-700">{notice}</p> : null}

        <Button type="button" onClick={submit} disabled={saving || pending.has(group)}>
          {saving ? "Sending…" : "Send to People Ops"}
        </Button>
      </CardContent>
    </Card>
  );
}
