import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const API_URL = process.env.API_URL || "http://api:3000";

async function forward(req: NextRequest, key: string) {
  const url = `${API_URL}/api/v1/postal-codes/${encodeURIComponent(key)}${req.nextUrl.search}`;
  const init: RequestInit = {
    method: req.method,
    cache: "no-store",
    headers: {
      "content-type": req.headers.get("content-type") || "application/json",
    },
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.text();
  }

  const res = await fetch(url, init);
  const body = await res.text();

  const headers = new Headers();
  headers.set(
    "content-type",
    res.headers.get("content-type") || "application/json",
  );
  const xCache = res.headers.get("x-cache");
  if (xCache) headers.set("x-cache", xCache);

  return new NextResponse(body, { status: res.status, headers });
}

interface Ctx {
  params: Promise<{ key: string }>;
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const { key } = await ctx.params;
  return forward(req, key);
}
export async function PUT(req: NextRequest, ctx: Ctx) {
  const { key } = await ctx.params;
  return forward(req, key);
}
export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { key } = await ctx.params;
  return forward(req, key);
}
