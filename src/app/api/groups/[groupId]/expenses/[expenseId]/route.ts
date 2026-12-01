import { connection } from "next/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { errorResponse, validationError } from "@/server/errors";
import { deleteExpenseSchema, editExpenseSchema } from "@/server/expenses/schema";
import { deleteExpense, updateExpense } from "@/server/expenses/service";

type Context = { params: Promise<{ groupId: string; expenseId: string }> };

/** Edit: the add fields plus the `version` the client read. 409 VERSION_CONFLICT on a stale version (AD-8). */
export async function PATCH(request: Request, { params }: Context): Promise<Response> {
  try {
    await connection();
    const { groupId, expenseId } = await params;
    const user = await getCurrentUser();
    const body: unknown = await request.json().catch(() => undefined);
    const parsed = editExpenseSchema.safeParse(body);
    if (!parsed.success) throw validationError(parsed.error);
    const expense = await updateExpense(groupId, user.id, expenseId, parsed.data);
    return Response.json({ expense });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Soft delete (AD-7): `{ version }` in, the row stays and shows as deleted. */
export async function DELETE(request: Request, { params }: Context): Promise<Response> {
  try {
    await connection();
    const { groupId, expenseId } = await params;
    const user = await getCurrentUser();
    const body: unknown = await request.json().catch(() => undefined);
    const parsed = deleteExpenseSchema.safeParse(body);
    if (!parsed.success) throw validationError(parsed.error);
    const expense = await deleteExpense(groupId, user.id, expenseId, parsed.data);
    return Response.json({ expense });
  } catch (error) {
    return errorResponse(error);
  }
}
