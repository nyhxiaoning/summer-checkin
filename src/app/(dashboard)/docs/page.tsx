import { requireAuth } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import { DocsClient } from "./docs-client";

export default async function DocsPage() {
  const user = await requireAuth();
  const docs = await prisma.document.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return (
    <div className="product-page product-page--redesigned">
      <header className="product-header">
        <div>
          <p className="product-eyebrow">学习资料 · 个人笔记</p>
          <h1 className="product-title">学习资料</h1>
          <p className="product-subtitle">
            收好课程笔记、阅读摘录与灵感，让每次自习都有据可循。
          </p>
        </div>
      </header>

      <DocsClient
        documents={docs.map((d) => ({
          id: d.id,
          title: d.title,
          updatedAt: d.updatedAt.toISOString(),
        }))}
      />
    </div>
  );
}
