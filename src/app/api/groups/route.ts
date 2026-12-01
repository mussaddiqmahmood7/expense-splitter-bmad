import { connection } from "next/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { errorResponse, validationError } from "@/server/errors";
import { createGroupSchema } from "@/server/groups/schema";
import { createGroup, listMyGroups } from "@/server/groups/service";

export async function GET(): Promise<Response> {
  try {
    await connection();
    const user = await getCurrentUser();
    return Response.json({ groups: await listMyGroups(user.id) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    await connection();
    const user = await getCurrentUser();
    const body: unknown = await request.json().catch(() => undefined);
    const parsed = createGroupSchema.safeParse(body);
    if (!parsed.success) throw validationError(parsed.error);
    const group = await createGroup(user.id, parsed.data);
    return Response.json({ group }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
