import { connection } from "next/server";
import { getCurrentUser } from "@/server/auth/current-user";
import { errorResponse, validationError } from "@/server/errors";
import { addExpenseSchema } from "@/server/expenses/schema";
import { addExpense, listExpenses } from "@/server/expenses/service";

type Context = { params: Promise<{ groupId: string }> };

export async function GET(_request: Request, { params }: Context): Promise<Response> {
  try {
    await connection();
    const { groupId } = await params;
    const user = await getCurrentUser();
    return Response.json({ expenses: await listExpenses(groupId, user.id) });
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
    const parsed = addExpenseSchema.safeParse(body);
    if (!parsed.success) throw validationError(parsed.error);
    const expense = await addExpense(groupId, user.id, parsed.data);
    return Response.json({ expense }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
