import { uploadToR2 } from "@/lib/r2";
import { NextResponse } from "next/server";

const MAX_FILE_SIZE = 20 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const folder = String(formData.get("folder") || "uploads").trim();
    const fileEntries = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File);

    if (fileEntries.length === 0) {
      return NextResponse.json(
        {
          message: "请至少上传一个文件。",
        },
        { status: 400 },
      );
    }

    const uploads = await Promise.all(
      fileEntries.map(async (file) => {
        if (file.size <= 0) {
          throw new Error(`文件 ${file.name} 为空。`);
        }

        if (file.size > MAX_FILE_SIZE) {
          throw new Error(`文件 ${file.name} 超过 20MB 限制。`);
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const uploaded = await uploadToR2({
          body: buffer,
          contentType: file.type || "application/octet-stream",
          filename: file.name,
          keyPrefix: folder,
        });

        return {
          name: file.name,
          size: file.size,
          mimeType: file.type || "application/octet-stream",
          ...uploaded,
        };
      }),
    );

    return NextResponse.json({
      files: uploads,
    });
  } catch (error) {
    return NextResponse.json(
      {
        message:
          error instanceof Error ? error.message : "上传文件到 R2 失败。",
      },
      { status: 500 },
    );
  }
}
