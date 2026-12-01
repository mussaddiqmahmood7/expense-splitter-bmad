import { connection } from "next/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { errorResponse, validationError } from "@/server/errors";
import { updateGroupCurrencySchema } from "@/server/groups/schema";
import { updateGroupCurrency } from "@/server/groups/service";

type Context = { params: Promise<{ groupId: string }> };

/** Only `{ currency }` is accepted; refused with 409 CURRENCY_LOCKED once the group has an expense (INV-7). */
export async function PATCH(request: Request, { params }: Context): Promise<Response> {
  try {
    await connection();
    const { groupId } = await params;
    const user = await getCurrentUser();
    const body: unknown = await request.json().catch(() => undefined);
    const parsed = updateGroupCurrencySchema.safeParse(body);
    if (!parsed.success) throw validationError(parsed.error);
    const group = await updateGroupCurrency(groupId, user.id, parsed.data);
    return Response.json({ group });
  } catch (error) {
    return errorResponse(error);
  }
}
