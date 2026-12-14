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

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { reply: "خدمة إنشاء التصميمات غير متاحة حاليًا." },
        { status: 500 }
      );
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          model: "gemini-3.1-flash-image",
          input: `Create a professional, high-quality advertising design for a digital marketing agency client.

Design request: ${prompt}

Create an attractive, polished visual composition suitable for social media advertising. Pay attention to layout, colors, typography, and visual hierarchy.`,
        }),
        signal: AbortSignal.timeout(120000),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Image generation error:", response.status, data);

      return NextResponse.json(
        { reply: "حصلت مشكلة أثناء إنشاء التصميم. جرب تاني." },
        { status: 502 }
      );
    }

    const imageOutput =
      data?.output_image ||
      data?.steps
        ?.flatMap((step) => step.content || [])
        ?.find((item) => item.type === "image");

    if (!imageOutput?.data) {
      console.error("No image returned:", data);

      return NextResponse.json(
        { reply: "الموديل لم يرجع صورة. جرب وصفًا مختلفًا." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      reply: "اتفضل تصميمك من MeTime 🎨",
      imageData: imageOutput.data,
      mimeType: imageOutput.mime_type || "image/png",
    });

  } catch (error) {
    console.error("Design API error:", error);

    return NextResponse.json(
      { reply: "حصل خطأ أثناء الاتصال بخدمة التصميم." },
      { status: 500 }
    );
  }
}