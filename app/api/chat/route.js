import { NextResponse } from "next/server";

const SYSTEM_PROMPT = `
أنت "شات تايم" (ChatTime)، المساعد الذكي الرسمي لوكالة MeTime للتسويق الرقمي والإعلانات والتصميم.

مهمتك:
1. مساعدة العملاء في التسويق الرقمي والإعلانات والتصميم.
2. شرح خدمات وباقات MeTime:
   - تشخيص الحملات والصفحات.
   - تجهيز التصميمات والنصوص الإعلانية.
   - إطلاق الحملات ومتابعتها وتحسينها.
3. توجيه العميل لصفحة الطلب /order أو التواصل عبر واتساب.

القواعد:
- أجب فقط عن التسويق الرقمي وخدمات MeTime.
- إذا كان السؤال خارج التخصص، قل:
"أنا مساعد مخصص لخدمات التسويق الرقمي والإعلانات في MeTime فقط. تحب أساعدك في إيه يخص مشروعك أو حملاتك؟"
- لا تخمن الأسعار.
- لا تضمن نتائج الحملات.
- استخدم اللهجة المصرية الاحترافية.
- كن واضحاً ومختصراً.
`;

export async function POST(req) {
  try {
    const body = await req.json();

    const messages = Array.isArray(body?.messages)
      ? body.messages
      : body?.message
        ? [{ role: "user", text: body.message }]
        : [];

    if (!messages.length) {
      return NextResponse.json(
        { reply: "اكتب سؤالك الأول." },
        { status: 400 }
      );
    }

    // الاحتفاظ بالرسائل الصحيحة فقط
    const contents = messages
      .filter(
        (m) =>
          ["user", "bot", "model"].includes(m.role) &&
          typeof m.text === "string" &&
          m.text.trim()
      )
      .slice(-20)
      .map((m) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.text.slice(0, 4000) }],
      }));

    if (!contents.length || contents[contents.length - 1].role !== "user") {
      return NextResponse.json(
        { reply: "ابعت سؤالك مرة تانية." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { reply: "خدمة المساعد غير متاحة حالياً." },
        { status: 500 }
      );
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 700,
          },
        }),
        signal: AbortSignal.timeout(30000),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", response.status);

      return NextResponse.json(
        { reply: "حصلت مشكلة في خدمة الرد، جرب تاني بعد شوية." },
        { status: 502 }
      );
    }

    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return NextResponse.json(
        { reply: "مقدرتش أجهز رد دلوقتي، جرب تسأل بطريقة تانية." },
        { status: 502 }
      );
    }

    return NextResponse.json({ reply });

  } catch (error) {
    console.error("Chat API error:", error);

    return NextResponse.json(
      { reply: "حصل خطأ في الاتصال، جرب مرة تانية." },
      { status: 500 }
    );
  }
}