import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AssetLibraryPage() {
  return (
    <>
      <div className="px-4 py-4 lg:px-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight">素材库</h1>
          <p className="text-muted-foreground">
            统一管理图片、视频和产品相关素材资源。
          </p>
        </div>
      </div>

      <div className="@container/main px-4 pb-8 lg:px-6">
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle>空白页面</CardTitle>
            <CardDescription>
              这里已预留素材库页面结构，后续可扩展上传、分类和预览能力。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex min-h-80 items-center justify-center rounded-xl border border-dashed bg-muted/20 text-sm text-muted-foreground">
              Asset Library Content
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
