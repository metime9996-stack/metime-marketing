import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const body = await req.json();
    const prompt = body?.prompt?.trim();

    if (!prompt) {
      return NextResponse.json(
        { reply: "اكتب وصف التصميم الأول." },
        { status: 400 }
      );
    }

    if (prompt.length > 1000) {
      return NextResponse.json(
        { reply: "وصف التصميم طويل جدًا. اختصره شوية." },
        { status: 400 }
      );
    }

    const apiToken = process.env.CLOUDFLARE_API_TOKEN;
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

    if (!apiToken || !accountId) {
      console.error("Cloudflare environment variables are missing.");

      return NextResponse.json(
        { reply: "خدمة إنشاء التصميمات غير متاحة حاليًا." },
        { status: 500 }
      );
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: `Create a professional, high-quality advertising design for a digital marketing agency client.

Design request: ${prompt}

Create an attractive, polished visual composition suitable for social media advertising. Pay attention to layout, colors, typography, and visual hierarchy.`,
        }),
        signal: AbortSignal.timeout(120000),
      }
    );

    const data = await response.json();

    if (!response.ok || !data?.success) {
      console.error("Cloudflare image error:", response.status, data);

      return NextResponse.json(
        { reply: "حصلت مشكلة أثناء إنشاء التصميم. جرب تاني." },
        { status: 502 }
      );
    }

    const imageData = data?.result?.image;

    if (!imageData) {
      console.error("No image returned from Cloudflare:", data);

      return NextResponse.json(
        { reply: "الموديل لم يرجع صورة. جرب وصفًا مختلفًا." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      reply: "اتفضل تصميمك من MeTime 🎨",
      imageData,
      mimeType: "image/jpeg",
    });

  } catch (error) {
    console.error("Design API error:", error);

    return NextResponse.json(
      { reply: "حصل خطأ أثناء الاتصال بخدمة التصميم." },
      { status: 500 }
    );
  }
}