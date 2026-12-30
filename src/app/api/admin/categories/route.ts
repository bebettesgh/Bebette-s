import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/adminAuth";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const categories = await prisma.category.findMany({
      include: { _count: { select: { products: true } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json({ categories });
  } catch {
    return NextResponse.json({ error: "Could not load categories." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const slug = slugify(typeof body.slug === "string" && body.slug.trim() ? body.slug.trim() : name);
    const description = typeof body.description === "string" ? body.description.trim() : null;
    const tagline = typeof body.tagline === "string" ? body.tagline.trim() : null;
    const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Math.round(Number(body.sortOrder)) : 0;

    if (!name || !slug) {
      return NextResponse.json({ error: "Category name is required." }, { status: 400 });
    }

    const category = await prisma.category.create({
      data: { name, slug, description, tagline, sortOrder, isActive: body.isActive !== false },
    });

    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: category.id,
      entityName: category.name,
      newValue: `slug=${category.slug}`,
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err: unknown) {
    const code = typeof err === "object" && err && "code" in err ? (err as { code?: string }).code : "";
    if (code === "P2002") {
      return NextResponse.json({ error: "A category with that slug already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not create category." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminRole(req, ["admin"]);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "Category id is required." }, { status: 400 });
    }
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Category not found." }, { status: 404 });
    }

    const data: {
      name?: string;
      description?: string | null;
      tagline?: string | null;
      isActive?: boolean;
      sortOrder?: number;
    } = {};
    if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
    if (body.description !== undefined) {
      data.description = typeof body.description === "string" ? body.description.trim() || null : null;
    }
    if (body.tagline !== undefined) {
      data.tagline = typeof body.tagline === "string" ? body.tagline.trim() || null : null;
    }
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) {
      data.sortOrder = Math.round(Number(body.sortOrder));
    }

    const category = await prisma.category.update({ where: { id }, data });
    await writeAuditLog({
      actor: auth.actor,
      actorRole: auth.role,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: category.id,
      entityName: category.name,
      newValue: JSON.stringify(data),
    });

    return NextResponse.json({ category });
  } catch {
    return NextResponse.json({ error: "Could not update category." }, { status: 500 });
  }
}
