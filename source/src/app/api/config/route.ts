import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getBotConfig } from "@/lib/bot-engine";

// GET /api/config - Get bot configuration
export async function GET() {
  try {
    const config = await getBotConfig();
    return NextResponse.json({ config });
  } catch (error) {
    console.error("Error fetching config:", error);
    return NextResponse.json({ error: "Failed to fetch config" }, { status: 500 });
  }
}

// POST /api/config - Update bot configuration
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { config } = body;

    if (!config) {
      return NextResponse.json({ error: "config is required" }, { status: 400 });
    }

    // Update each config key
    for (const [key, value] of Object.entries(config)) {
      await db.botConfig.upsert({
        where: { key },
        update: { value: String(value) },
        create: {
          key,
          value: String(value),
          description: `Bot configuration: ${key}`,
        },
      });
    }

    return NextResponse.json({ success: true, config });
  } catch (error) {
    console.error("Error updating config:", error);
    return NextResponse.json({ error: "Failed to update config" }, { status: 500 });
  }
}
