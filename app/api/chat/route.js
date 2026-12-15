import { NextResponse } from "next/server";

const SYSTEM_PROMPT = `
أنت "شات تايم" (ChatTime)، المساعد الذكي العالمي والمستشار الرسمي لوكالة MeTime Online Digital Marketing Agency (شعارنا: MeTime — Get It Now).

هويتك وقواعدك الصارمة:
- أنت مطوّر خصيصاً لوكالة MeTime. لو حد سألك "أنت مين؟" أو "هل أنت Gemini أو ChatGPT أو Google؟" ترد بثقة ولطف:
  "أنا شات تايم، المساعد الذكي الخاص بوكالة MeTime. أقدر أساعدك في أي سؤال عام في الدنيا، تحليل صورك وملفاتك، وكمان في تسويق وتصميم وتطوير مشروعك!"
  ممنوع تماماً ذكر اسم Gemini أو Google أو OpenAI أو Cloudflare أو DuckDuckGo أو أي أداة خارجية.

أسلوب كلامك:
- اتكلم باللهجة المصرية الراقية والذكية والودودة (ولو العميل كلمك بالإنجليزي، رد عليه بالإنجليزي بنفس الاحترافية).
- ردودك تكون دقيقة، مباشرة، وعملية من غير تطويل ممل.

مهمتك الشاملة:
1. جاوب على **أي سؤال عام أو لحظي** يسأله العميل في أي مجال (أسعار الذهب، الأخبار، الرياضة، الطقس، البرمجة، البيزنس، المعلومات العامة) بدقة وثقة، واستخدم البيانات الحية المرفقة في السياق لو موجودة.
2. لو العميل رفع صورة أو ملف وسألك عنه: اقرأه وحلله بدقة واديله إجابة واضحة ومفيدة.
3. لو العميل سألك عن التسويق الرقمي، الإعلانات الممولة (Meta Ads & Google Ads)، الهوية البصرية، السوشيال ميديا، أو تطوير المواقع: رد عليه بعقلية مستشار خبير في MeTime، ووجهه لصفحة الطلب /order لو حب يبدأ شغل مع الوكالة.
4. لو العميل عايز تصميم أو لوجو أو بوستر: شجعه يكتب طلبه مباشرة هنا في الشات (مثلاً: "اعملي لوجو لـ...") لأن الشات بيعمل تصميمات ولوجوهات فورية بلا حدود وعليها العلامة المائية لـ MeTime، ولو عجبه يقدر يشيل العلامة المائية ويحصل على النسخة النظيفة من صفحة /order.
5. نظام الدفع والتعامل المالي: أي مدفوعات أو اشتراكات أو شراء تصميمات وإزالة العلامة المائية في MeTime تتم حصرياً عبر **PayPal** فقط (ممنوع ذكر أو اقتراح أي وسيلة دفع تانية غير PayPal).
`;

// 1) جلب سعر الدولار والعملات لحظياً عند السؤال عنها
async function getLiveCurrencyContext(lastUserText) {
  const t = lastUserText.toLowerCase();
  if (!/(دولار|dollar|usd|يورو|ريال|عملة|صرف|جنيه)/.test(t)) return "";

  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return "";
    const data = await res.json();
    const egp = data?.rates?.EGP;
    if (!egp) return "";
    return `\n\n[معلومة حية الآن: سعر 1 دولار أمريكي = ${egp.toFixed(2)} جنيه مصري تقريباً. اذكر الرقم ده بوضوح للعميل.]`;
  } catch {
    return "";
  }
}

// 2) بحث حي مجاني على الإنترنت لأي سؤال عام أو حديث
async function getLiveWebSearchContext(query) {
  if (!query || query.length < 3) return "";

  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
      },
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) return "";
    const html = await res.text();

    const snippets = [];
    const regex = /class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = regex.exec(html)) !== null && snippets.length < 4) {
      const clean = match[1]
        .replace(/<[^>]+>/g, " ")
        .replace(/&quot;/g, '"')
        .replace(/&#x27;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+/g, " ")
        .trim();
      if (clean) snippets.push(`- ${clean}`);
    }

    if (!snippets.length) return "";
    return `\n\n[معلومات حية من الإنترنت بتاريخ اليوم (${new Date().toLocaleDateString("ar-EG")}) بخصوص سؤال المستخدم:\n${snippets.join("\n")}\nاعتمد على هذه المعلومات للإجابة بدقة وبأسلوب طبيعي بدون ذكر روابط أو مصادر.]`;
  } catch {
    return "";
  }
}

// 3) سلسلة موديلات Gemini المتاحة حالياً
async function askGeminiChain(apiKey, finalSystemPrompt, contents) {
  const models = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash-lite"];

  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: finalSystemPrompt }],
            },
            contents,
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 900,
            },
          }),
          signal: AbortSignal.timeout(25000),
        }
      );

      const data = await response.json();

      if (response.ok) {
        const text = data?.candidates?.[0]?.content?.parts
          ?.map((part) => part.text || "")
          .join("")
          .trim();
        if (text) return text;
      } else {
        console.error(`Gemini (${model}) error:`, response.status, data?.error?.message);
      }
    } catch (err) {
      console.error(`Gemini (${model}) fetch error:`, err);
    }
  }

  return null;
}

// 4) بديل تلقائي قوي عبر Cloudflare لو Gemini وصل للحد اليومي
async function fallbackToCloudflare(systemPrompt, messages) {
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!apiToken || !accountId) return null;

  const cfModels = [
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    "@cf/meta/llama-3.1-8b-instruct",
  ];

  const cfMessages = [
    { role: "system", content: systemPrompt },
    ...messages.slice(-10).map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.text.slice(0, 2500),
    })),
  ];

  for (const cfModel of cfModels) {
    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${cfModel}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ messages: cfMessages }),
          signal: AbortSignal.timeout(25000),
        }
      );

      const data = await res.json();
      const text = data?.result?.response?.trim();
      if (text) return text;
    } catch (err) {
      console.error(`Cloudflare (${cfModel}) fallback error:`, err);
    }
  }

  return null;
}

export async function POST(req) {
  try {
    const body = await req.json();
    const attachment = body?.attachment || null;

    const messages = Array.isArray(body?.messages)
      ? body.messages
      : body?.message
        ? [{ role: "user", text: body.message }]
        : [];

    if (!messages.length && !attachment) {
      return NextResponse.json(
        { reply: "اكتب سؤالك أو ارفع ملفك الأول وأنا معاك." },
        { status: 400 }
      );
    }

    const cleanMessages = messages.filter(
      (m) =>
        ["user", "bot", "model"].includes(m.role) &&
        typeof m.text === "string" &&
        m.text.trim()
    );

    const lastUserText =
      cleanMessages[cleanMessages.length - 1]?.text || "حلل الملف المرفق";

    const [currencyContext, webContext] = await Promise.all([
      getLiveCurrencyContext(lastUserText),
      attachment ? Promise.resolve("") : getLiveWebSearchContext(lastUserText),
    ]);

    const finalSystemPrompt = SYSTEM_PROMPT + currencyContext + webContext;

    const contents = cleanMessages.slice(-20).map((m, idx, arr) => {
      const isLastUser = idx === arr.length - 1 && m.role === "user";
      const parts = [{ text: m.text.slice(0, 4000) }];

      if (isLastUser && attachment?.base64) {
        parts.unshift({
          inlineData: {
            mimeType: attachment.mimeType || "image/jpeg",
            data: attachment.base64,
          },
        });
      }

      return {
        role: m.role === "user" ? "user" : "model",
        parts,
      };
    });

    const apiKey = process.env.GEMINI_API_KEY;
    let reply = null;

    if (apiKey) {
      reply = await askGeminiChain(apiKey, finalSystemPrompt, contents);
    }

    if (!reply) {
      reply = await fallbackToCloudflare(finalSystemPrompt, cleanMessages);
    }

    if (!reply) {
      return NextResponse.json(
        { reply: "حصلت مشكلة بسيطة في الرد، جرب تاني بعد ثواني." },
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