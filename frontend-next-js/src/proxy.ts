import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  getInternalPath,
  getOpaquePath,
} from "./lib/route-map";

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // 1. Opaque URL -> existing internal Next.js page
  const internalPath = getInternalPath(pathname);

  if (internalPath !== null) {
    const url = request.nextUrl.clone();
    url.pathname = internalPath;

    return NextResponse.rewrite(url);
  }

  // 2. Existing readable URL -> opaque browser URL
  const opaquePath = getOpaquePath(pathname);

  if (opaquePath !== null) {
    const url = request.nextUrl.clone();
    url.pathname = opaquePath;

    return NextResponse.redirect(url, 308);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)",
  ],
};