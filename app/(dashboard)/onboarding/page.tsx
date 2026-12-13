import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { employeeTasks, taskTemplates, employees } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import Link from "next/link";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/auth/signin");
  }

  const isAdmin = session.user.role === "admin" || session.user.role === "full_admin";

  const tasks = await db
    .select({
      task: employeeTasks,
      employee: {
        firstName: employees.firstName,
        lastName: employees.lastName,
      },
      template: {
        name: taskTemplates.name,
        description: taskTemplates.description,
      },
    })
    .from(employeeTasks)
    .leftJoin(employees, eq(employeeTasks.employeeId, employees.id))
    .leftJoin(taskTemplates, eq(employeeTasks.templateId, taskTemplates.id))
    .where(eq(taskTemplates.taskType, "onboarding"))
    .orderBy(employeeTasks.dueDate);

  const templates = await db
    .select()
    .from(taskTemplates)
    .where(eq(taskTemplates.taskType, "onboarding"));

  const completedCount = tasks.filter((t) => t.task.status === "completed").length;
  const pendingCount = tasks.length - completedCount;
  const overdueCount = tasks.filter(
    (t) => t.task.status !== "completed" && t.task.dueDate && new Date(t.task.dueDate) < new Date()
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Onboarding</h1>
          <p className="text-muted-foreground">
            Track new hire onboarding progress across People Ops, Operations, IT,
            and New hire tracks
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <Button asChild variant="outline">
              <Link href="/ops/checklists">People Ops board</Link>
            </Button>
          )}
          {isAdmin && (
            <Button asChild>
              <Link href="/onboarding/templates">Manage Templates</Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Pending Tasks</CardTitle>
            <Circle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingCount}</div>
            <p className="text-xs text-muted-foreground">Active tasks</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedCount}</div>
            <p className="text-xs text-muted-foreground">Tasks done</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{overdueCount}</div>
            <p className="text-xs text-muted-foreground">Need attention</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Onboarding Tasks</CardTitle>
          <CardDescription>
            Active onboarding tasks by employee
          </CardDescription>
        </CardHeader>
        <CardContent>
          {tasks.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No onboarding tasks</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.map((item) => (
                <div
                  key={item.task.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="flex items-center gap-4">
                    {item.task.status === "completed" ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600" />
                    ) : (
                      <Circle className="h-5 w-5 text-gray-400" />
                    )}
                    <div>
                      <div className="font-medium">
                        {item.template?.name || "Task"}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {item.employee?.firstName} {item.employee?.lastName}
                        {item.task.dueDate && (
                          <> • Due {new Date(item.task.dueDate).toLocaleDateString()}</>
                        )}
                      </div>
                    </div>
                  </div>
                  <Badge variant={item.task.status === "completed" ? "default" : "secondary"}>
                    {item.task.status === "completed" ? "Complete" : "Pending"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Policy acknowledgements</CardTitle>
            <CardDescription>
              Onboarding checklists do not send documents. Upload or issue a policy on
              the employee&apos;s Documents tab, preview it, then send through vSign.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href="/files">Open pending signatures</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {isAdmin && templates.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Task Templates</CardTitle>
            <CardDescription>
              Standard onboarding tasks for new hires
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {templates.map((template) => (
                <div
                  key={template.id}
                  className="p-3 border rounded-lg hover:bg-accent"
                >
                  <div className="font-medium">{template.name}</div>
                  {template.description && (
                    <div className="text-sm text-muted-foreground">
                      {template.description}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
