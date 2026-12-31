import { NextRequest, NextResponse } from "next/server";
import { getApiAuthUser, getSessionCookieOptions } from "@/lib/auth";
import { db } from "@/lib/db";

export async function DELETE(req: NextRequest) {
  const user = await getApiAuthUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    await db.user.delete({ where: { id: user.id } });
    const opts = getSessionCookieOptions(req);
    const res = NextResponse.json({ ok: true, deleted: true });
    res.cookies.set(opts.name, "", { ...opts, maxAge: 0 });
    return res;
  } catch (err) {
    console.error("Account deletion error:", err);
    return NextResponse.json({ error: "Unable to delete account." }, { status: 500 });
  }
}
