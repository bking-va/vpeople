import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { holidayCalendars } from "@/lib/db/schema";
import { auth } from "@/lib/auth";
import { requireTimeOffAdmin } from "@/lib/time-off-admin";

export async function GET() {
  const session = await auth();
  if (!session?.user?.employeeId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const calendars = await db
    .select()
    .from(holidayCalendars)
    .orderBy(holidayCalendars.country, holidayCalendars.name);
  return NextResponse.json({ calendars });
}

export async function POST(request: NextRequest) {
  const gate = await requireTimeOffAdmin();
  if (!gate.ok) return gate.response;

  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const country = typeof body.country === "string" ? body.country.trim() : "";
  if (!name || !country) {
    return NextResponse.json(
      { error: "Name and country are required" },
      { status: 400 }
    );
  }

  const [calendar] = await db
    .insert(holidayCalendars)
    .values({
      name,
      country,
      description: typeof body.description === "string" ? body.description.trim() : null,
    })
    .returning();

  return NextResponse.json({ calendar }, { status: 201 });
}
