"use client";

import { useLanguage } from "@/lib/i18n/language-context";

const proposals = [
  {
    id: "live-catch-updates",
    en: "Automatic live catch updates",
    ar: "تحديثات الصيد المباشرة تلقائيًا",
    enBody: "Automatically publish and refresh newly landed seafood. The current directory does not claim automatic live catch reporting.",
    arBody: "نشر وتحديث كميات الأسماك فور وصولها تلقائيًا. لا يدّعي الدليل الحالي وجود تقارير صيد مباشرة تلقائية.",
  },
  {
    id: "morning-auctions",
    en: "Live morning auctions",
    ar: "مزادات الصباح المباشرة",
    enBody: "A future auction schedule and bidding experience. No live auction is being conducted through this demonstration.",
    arBody: "جدول مزادات وتجربة للمزايدة في المستقبل. لا تُجرى مزادات مباشرة عبر هذا العرض.",
  },
  {
    id: "vip-majlis",
    en: "VIP majlis reservations",
    ar: "حجوزات مجلس كبار الشخصيات",
    enBody: "A future booking workflow for approved majlis experiences. Reservations, deposits and cancellation penalties are not offered here.",
    arBody: "آلية مستقبلية لحجز تجارب المجلس المعتمدة. لا تُقدَّم هنا حجوزات أو عربون أو غرامات إلغاء.",
  },
  {
    id: "voice-note-translation",
    en: "AI voice-note translation",
    ar: "ترجمة الملاحظات الصوتية بالذكاء الاصطناعي",
    enBody: "A proposed workflow to turn fishermen’s voice notes into bilingual seafood listings. It is not enabled in the current demonstration.",
    arBody: "آلية مقترحة لتحويل الملاحظات الصوتية للصيادين إلى قوائم مأكولات بحرية ثنائية اللغة. وهي غير مفعّلة في العرض الحالي.",
  },
  {
    id: "ai-recipes",
    en: "AI seafood recipe studio",
    ar: "استوديو وصفات المأكولات البحرية بالذكاء الاصطناعي",
    enBody: "A possible recipe assistant that suggests seafood dishes and cooking steps. The recipe studio and AI generation are disabled in this demonstration; this card is an idea only.",
    arBody: "مساعد محتمل لاقتراح أطباق المأكولات البحرية وخطوات الطهي. تم تعطيل استوديو الوصفات والتوليد بالذكاء الاصطناعي في هذا العرض؛ وهذه البطاقة فكرة فقط.",
  },
  {
    id: "community-contributions",
    en: "Red Crescent community ledger & contributions",
    ar: "سجل الهلال الأحمر والمساهمات المجتمعية",
    enBody: "A possible future community-impact programme, subject to independent approvals and a formal written agreement with any participating organization. The historical Red Crescent ledger is not an active feature: no live contribution counter, donations or payment processing operate in this demonstration, and BAHRI.AI does not claim an official Emirates Red Crescent partnership.",
    arBody: "برنامج محتمل للأثر المجتمعي في المستقبل، ويخضع لموافقات مستقلة واتفاقية خطية رسمية مع أي جهة مشاركة. سجل الهلال الأحمر التاريخي ليس خاصية نشطة؛ ولا يعمل في هذا العرض عداد مساهمات مباشر أو تبرعات أو معالجة مدفوعات، ولا تدّعي BAHRI.AI وجود شراكة رسمية مع الهلال الأحمر الإماراتي.",
  },
];

export function FutureProposals() {
  const { lang } = useLanguage();
  const ar = lang === "ar";

  return (
    <main dir={ar ? "rtl" : "ltr"} className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="label-mono text-terracotta">{ar ? "خارطة الطريق" : "ROADMAP"}</p>
      <h1 className="mt-3 font-display text-4xl text-gulf sm:text-5xl">
        {ar ? "مقترحات مستقبلية" : "Future proposals"}
      </h1>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-gulf/70">
        {ar
          ? "هذه أفكار قيد الدراسة وليست خدمات تشغيلية في العرض الحالي. يركّز العرض الحالي على العثور على بائعي المأكولات البحرية، واستعراض معلومات البساط، ومعرفة الموقع والتواصل بعد اعتماد رقم الهاتف."
          : "These are ideas under consideration, not operational services in the current demonstration. The current experience focuses on finding seafood sellers, viewing stall information, locating the stall and contacting a vendor after their phone number has been approved."}
      </p>

      <section className="mt-8 border border-terracotta/40 bg-paper p-5 sm:p-6" aria-label={ar ? "تنبيه القائمة التجريبية" : "Sample menu notice"}>
        <p className="label-mono text-terracotta">
          {ar ? "قائمة تجريبية" : "SAMPLE MENU"}
        </p>
        <p className="mt-2 font-mono text-sm font-semibold text-gulf">
          SCAN TO VIEW SAMPLE MENU
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-gulf/70">
          Illustrative prices only. Availability and prices are not live or vendor-confirmed.
        </p>
        {ar && (
          <p dir="rtl" className="mt-3 font-arabic text-sm leading-relaxed text-gulf/70">
            امسح لعرض القائمة التجريبية. الأسعار توضيحية فقط، والتوفر والأسعار ليست مباشرة أو مؤكدة من البائع.
          </p>
        )}
      </section>

      <div className="mt-8 grid gap-4">
        {proposals.map((proposal, index) => (
          <article id={proposal.id} key={proposal.id} className="card scroll-mt-24 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="label-mono text-gulf/45">{String(index + 1).padStart(2, "0")}</p>
                <h2 className="mt-2 font-display text-2xl text-gulf">
                  {ar ? proposal.ar : proposal.en}
                </h2>
              </div>
              <span className="border border-terracotta/50 px-2 py-1 label-mono text-[10px] text-terracotta">
                {ar ? "ميزة تجريبية للمستقبل — غير مفعّلة" : "DEMO FEATURE FOR FUTURE — NOT ACTIVE"}
              </span>
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-gulf/70">
              {ar ? proposal.arBody : proposal.enBody}
            </p>
          </article>
        ))}
      </div>
    </main>
  );
}
