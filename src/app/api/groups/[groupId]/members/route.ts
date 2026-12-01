import { connection } from "next/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { errorResponse, validationError } from "@/server/errors";
import { addMemberSchema } from "@/server/groups/members-schema";
import { addMember, listMembers } from "@/server/groups/members";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(_request: Request, { params }: Context): Promise<Response> {
  try {
    await connection();
    const { groupId } = await params;
    const user = await getCurrentUser();
    return Response.json({ members: await listMembers(groupId, user.id) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, { params }: Context): Promise<Response> {
  try {
    await connection();
    const { groupId } = await params;
    const user = await getCurrentUser();
    const body: unknown = await request.json().catch(() => undefined);
    const parsed = addMemberSchema.safeParse(body);
    if (!parsed.success) throw validationError(parsed.error);
    const member = await addMember(groupId, user.id, parsed.data);
    return Response.json({ member }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
