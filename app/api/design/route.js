import { NextResponse } from "next/server";
import sharp from "sharp";
import path from "path";
import fs from "fs";

export const runtime = "nodejs";

// تحويل طلب العميل (سواء نص فقط أو صورة مرفوعة + طلب تعديل) إلى وصف احترافي بالإنجليزي
async function buildDesignPrompt(userPrompt, imageBase64, imageMimeType) {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) return userPrompt;

  try {
    const parts = [];

    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: imageMimeType || "image/jpeg",
          data: imageBase64,
        },
      });
      parts.push({
        text: `Client's edit request: "${userPrompt}"
Analyze the attached image carefully and write ONE vivid, ultra-detailed English image generation prompt that preserves the main subject/composition/pose/identity from the image while accurately applying the client's requested modification (e.g., wearing a tailored luxury suit, changing logo colors/style, changing background, etc.).
Output ONLY the final English prompt text, no quotes or explanations.`,
      });
    } else {
      parts.push({
        text: `Client's design request: "${userPrompt}"`,
      });
    }

    const systemText = imageBase64
      ? "You are an expert Photo Retoucher & Brand Designer. Translate visual edits into a precise English diffusion prompt. Output ONLY the prompt."
      : `You are an elite Art Director and Prompt Engineer for an AI image generator.
Convert the client's request (in Arabic or English) into ONE concise, vivid, ultra-professional English image generation prompt.
Rules:
- If the client asks for a LOGO: design a clean, luxury, modern vector-style logo emblem centered on a solid dark or minimalist background, balanced geometry, professional brand identity, crisp vector edges, no cluttered gibberish text. Transliterate Arabic brand names cleanly into English (e.g., "حور" -> "HOOR").
- If the client asks for an AD / POSTER / DESIGN: describe high-end commercial studio photography or luxury social media ad visual, dramatic lighting, rich textures, sharp focus, clean visual hierarchy, no random messy text.
- Output ONLY the final English prompt text. No introductions, no quotes, no explanations.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemText }] },
          contents: [{ role: "user", parts }],
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens: 250,
          },
        }),
        signal: AbortSignal.timeout(20000),
      }
    );

    if (!response.ok) return userPrompt;
    const data = await response.json();
    const enhanced = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || "")
      .join("")
      .trim();

    return enhanced || userPrompt;
  } catch (err) {
    console.error("Prompt enhance fallback:", err);
    return userPrompt;
  }
}

// رفع الدقة لـ 1800x1800 بدون بكسلة (حجم بالميجا) + طباعة العلامة المائية لـ MeTime
async function processAndWatermark(base64Image) {
  const imageBuffer = Buffer.from(base64Image, "base64");

  const targetSize = 1800;
  const smoothHighResBuffer = await sharp(imageBuffer)
    .resize(targetSize, targetSize, {
      fit: "cover",
      kernel: sharp.kernel.lanczos3,
    })
    .blur(0.35) // تنعيم مربعات البكسل الناتجة عن التكبير
    .sharpen({ sigma: 0.65 }) // استعادة حدة التفاصيل بنعومة
    .toBuffer();

  const width = targetSize;
  const height = targetSize;
  const overlays = [];

  // 1) علامة مائية نصية مائلة
  const fontSize = Math.round(width * 0.04);
  const svgText = Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="wm" width="${Math.round(width * 0.45)}" height="${Math.round(height * 0.28)}" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
          <text x="20" y="${Math.round(fontSize * 1.4)}"
            font-family="Arial, Helvetica, sans-serif"
            font-size="${fontSize}"
            font-weight="700"
            fill="rgba(255,255,255,0.22)"
            stroke="rgba(0,0,0,0.22)"
            stroke-width="1.5">MeTime • Preview</text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#wm)" />
    </svg>
  `);
  overlays.push({ input: svgText, top: 0, left: 0 });

  // 2) لوجو MeTime في المنتصف بشفافية
  try {
    const logoPath = path.join(process.cwd(), "public", "logo.png");
    if (fs.existsSync(logoPath)) {
      const logoWidth = Math.round(width * 0.34);
      const logoBuffer = await sharp(logoPath)
        .resize({ width: logoWidth, kernel: sharp.kernel.lanczos3 })
        .ensureAlpha()
        .composite([
          {
            input: Buffer.from([255, 255, 255, Math.round(255 * 0.38)]),
            raw: { width: 1, height: 1, channels: 4 },
            tile: true,
            blend: "dest-in",
          },
        ])
        .png()
        .toBuffer();

      overlays.push({ input: logoBuffer, gravity: "center" });
    }
  } catch (logoErr) {
    console.error("Logo watermark warning:", logoErr);
  }

  const finalBuffer = await sharp(smoothHighResBuffer)
    .composite(overlays)
    .jpeg({
      quality: 99,
      chromaSubsampling: "4:4:4",
    })
    .toBuffer();

  return finalBuffer.toString("base64");
}

export async function POST(req) {
  try {
    const body = await req.json();
    const prompt = body?.prompt?.trim() || "تعديل احترافي للصورة";
    const imageBase64 = body?.imageBase64 || null;
    const imageMimeType = body?.imageMimeType || "image/jpeg";

    if (prompt.length > 1000) {
      return NextResponse.json(
        { reply: "وصف التصميم طويل جدًا. اختصره شوية عشان أطلعلك أفضل نتيجة." },
        { status: 400 }
      );
    }

    const apiToken = process.env.CLOUDFLARE_API_TOKEN;
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

    if (!apiToken || !accountId) {
      return NextResponse.json(
        { reply: "خدمة إنشاء التصميمات غير متاحة حاليًا." },
        { status: 500 }
      );
    }

    const professionalPrompt = await buildDesignPrompt(
      prompt,
      imageBase64,
      imageMimeType
    );

    let rawImageData = null;

    // لو العميل رافع صورة لتعديلها: نجرب موديل Image-to-Image أولاً
    if (imageBase64) {
      try {
        const inputImgBuffer = await sharp(Buffer.from(imageBase64, "base64"))
          .resize(512, 512, { fit: "cover" })
          .png()
          .toBuffer();

        const img2imgRes = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/runwayml/stable-diffusion-v1-5-img2img`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              prompt: professionalPrompt,
              image: Array.from(inputImgBuffer),
              strength: 0.65,
            }),
            signal: AbortSignal.timeout(90000),
          }
        );

        if (img2imgRes.ok) {
          const contentType = img2imgRes.headers.get("content-type") || "";
          if (contentType.includes("image/")) {
            const arrBuf = await img2imgRes.arrayBuffer();
            rawImageData = Buffer.from(arrBuf).toString("base64");
          } else {
            const imgDataJson = await img2imgRes.json();
            rawImageData = imgDataJson?.result?.image || null;
          }
        }
      } catch (e) {
        console.error("Img2Img fallback to Flux:", e);
      }
    }

    // التوليد الأساسي (أو البديل التلقائي للتعديل) عبر Flux-1-Schnell
    if (!rawImageData) {
      const response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: professionalPrompt,
          }),
          signal: AbortSignal.timeout(120000),
        }
      );

      const data = await response.json();

      if (!response.ok || !data?.success || !data?.result?.image) {
        console.error("Cloudflare image error:", response.status, data);
        return NextResponse.json(
          { reply: "حصلت مشكلة أثناء تجهيز التصميم. جرب تاني بعد ثواني." },
          { status: 502 }
        );
      }

      rawImageData = data.result.image;
    }

    const watermarkedHighRes = await processAndWatermark(rawImageData);

    return NextResponse.json({
      reply: imageBase64
        ? "اتفضل التعديل المقترح على صورتك من MeTime 🎨✨\nالنسخة دي عالية الدقة وعليها العلامة المائية للمعاينة — وتقدر تشيلها وتحمّل النسخة النظيفة فوراً."
        : "اتفضل المعاينة عالية الدقة لتصميمك من MeTime 🎨✨\nالنسخة دي عليها العلامة المائية للمعاينة فقط — لو عجبك التصميم، تقدر تشيل العلامة المائية وتحمّله بالجودة الكاملة فوراً.",
      imageData: watermarkedHighRes,
      mimeType: "image/jpeg",
    });
  } catch (error) {
    console.error("Design API error:", error);
    return NextResponse.json(
      { reply: "حصل خطأ أثناء الاتصال بخدمة التصميم، جرب مرة تانية." },
      { status: 500 }
    );
  }
}