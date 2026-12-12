"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function DuplicateOpeningButton({ openingId }: { openingId: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const duplicate = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/hiring/openings/${openingId}/duplicate`, {
        method: "POST",
      });
      if (!response.ok) throw new Error("duplicate failed");
      const copy = await response.json();
      router.push(`/hiring/openings/${copy.id}/edit`);
    } catch {
      alert("Could not duplicate this opening.");
      setLoading(false);
    }
  };

  return (
    <Button type="button" variant="outline" onClick={duplicate} disabled={loading}>
      Duplicate from template
    </Button>
  );
}
