import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ProductListPage() {
  return (
    <>
      <div className="px-4 py-4 lg:px-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight">产品列表</h1>
          <p className="text-muted-foreground">
            管理商品信息、上下架状态与后续产品能力。
          </p>
        </div>
      </div>

      <div className="@container/main px-4 pb-8 lg:px-6">
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle>空白页面</CardTitle>
            <CardDescription>
              这里已预留产品列表页面结构，后续可接入表格、筛选和批量操作。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex min-h-80 items-center justify-center rounded-xl border border-dashed bg-muted/20 text-sm text-muted-foreground">
              Product List Content
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
