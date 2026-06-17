import { NextResponse } from "next/server";
import { runFullCycle, getBotState } from "@/lib/bot-engine";

// POST /api/bot - Run bot actions (scan, analyze-all, full-cycle)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body;

    switch (action) {
      case "full-cycle": {
        const result = await runFullCycle();
        return NextResponse.json(result);
      }
      case "state": {
        const state = await getBotState();
        return NextResponse.json(state);
      }
      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error) {
    console.error("Error running bot action:", error);
    return NextResponse.json({ error: "Failed to run bot action" }, { status: 500 });
  }
}

// GET /api/bot - Get bot state
export async function GET() {
  try {
    const state = await getBotState();
    return NextResponse.json(state);
  } catch (error) {
    console.error("Error getting bot state:", error);
    return NextResponse.json({ error: "Failed to get bot state" }, { status: 500 });
  }
}
