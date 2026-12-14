"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n/language-context";

const terms = {
  en: {
    eyebrow: "BAHRI.AI · LEGAL",
    title: "Terms of Service",
    intro:
      "These terms explain the basic rules for using BAHRI.AI. By accessing or using the website, you agree to these terms. If you do not agree, please do not use the service.",
    updated: "Last updated: 14 December 2026",
    sections: [
      {
        title: "1. About BAHRI.AI",
        body: [
          "BAHRI.AI is a digital community and information platform for Al Mirfa Port. It provides features such as fish-market listings, vendor information, recipes, reservations and a community-impact ledger.",
          "The website is provided as a platform to help users discover information and connect. It does not itself sell or guarantee the quality, availability, safety or legality of products listed by independent vendors.",
        ],
      },
      {
        title: "2. Accounts and eligibility",
        body: [
          "You must provide accurate information when creating an account and keep your sign-in credentials secure. You are responsible for activity carried out through your account.",
          "You must be legally able to use the service. If you use the website on behalf of another person or organisation, you confirm that you have authority to do so.",
        ],
      },
      {
        title: "3. Market listings and vendor responsibilities",
        body: [
          "Market listings, catch details, prices, opening status and contact information may be submitted or updated by vendors. Vendors are responsible for ensuring that their listings are accurate, lawful and kept up to date.",
          "Availability, weights, grades and prices can change. Confirm important details directly with the relevant vendor before travelling, placing an order or making a payment. Any purchase is made directly with the vendor unless the website expressly states otherwise.",
        ],
      },
      {
        title: "4. Reservations and escrow information",
        body: [
          "Where a reservation feature is available, the displayed reservation window, pickup deadline and cancellation terms apply to that booking. Review the terms shown before confirming.",
          "Unless a payment flow is expressly provided on the website, BAHRI.AI does not collect the purchase price for fish or other goods. Payment and collection arrangements are made with the vendor. Any displayed penalty or allocation information is subject to the reservation terms shown at the time of booking.",
        ],
      },
      {
        title: "5. Community-impact and donation ledger",
        body: [
          "The website may display records of contributions associated with eligible transactions. Ledger entries are intended to provide visibility into amounts recorded by the platform; they are not, by themselves, a receipt issued by a charity or proof that a particular beneficiary has received funds or goods.",
          "Where a named charitable organisation or beneficiary is shown, users should rely on the details and supporting records published by that organisation for confirmation of receipt. Do not treat the ledger as personal financial, tax or donation advice.",
        ],
      },
      {
        title: "6. Acceptable use",
        body: [
          "You agree not to misuse the website, interfere with its operation, attempt unauthorised access, submit misleading or unlawful content, impersonate another person, or use the service to harass, defraud or harm others.",
          "We may restrict or suspend access where reasonably necessary to protect users, vendors, the platform or the integrity of its information.",
        ],
      },
      {
        title: "7. Content and intellectual property",
        body: [
          "The website and its design, software, branding and original content are protected by applicable intellectual-property laws. You may use the website for its intended personal or business purposes, but may not copy, republish or commercially exploit substantial parts of it without permission.",
          "You retain responsibility for content you submit and confirm that you have the rights needed to share it. You allow the platform to display and use that content as needed to operate and improve the service.",
        ],
      },
      {
        title: "8. Availability and disclaimers",
        body: [
          "We aim to keep BAHRI.AI useful and available, but features, listings and data may be delayed, incomplete, interrupted or unavailable. The website is provided on an “as is” and “as available” basis to the extent permitted by law.",
          "To the extent permitted by law, we do not guarantee uninterrupted access or warrant that information on the website will always be accurate, complete or current. Nothing in these terms excludes rights or remedies that cannot legally be excluded.",
        ],
      },
      {
        title: "9. Limitation of liability",
        body: [
          "To the extent permitted by applicable law, BAHRI.AI and the people operating it will not be liable for indirect or consequential loss, loss of profits, loss of data, or disputes arising from dealings between users and independent vendors.",
          "Nothing in these terms limits liability where doing so would be unlawful, including liability that cannot be excluded under applicable consumer-protection law.",
        ],
      },
      {
        title: "10. Privacy",
        body: [
          "Use of personal information is also governed by the website’s privacy information and applicable law. Please avoid posting sensitive personal information in public fields, listings or messages.",
        ],
      },
      {
        title: "11. Changes and contact",
        body: [
          "We may update these terms as the website changes. The updated version will be posted on this page with a revised date. Continued use after an update means you accept the revised terms.",
          "For questions about these terms or the website, use the contact details provided on the relevant vendor or website page. Do not rely on this page as a substitute for obtaining independent legal advice.",
        ],
      },
    ],
    back: "Back to home",
  },
  ar: {
    eyebrow: "BAHRI.AI · الشؤون القانونية",
    title: "شروط الاستخدام",
    intro:
      "توضح هذه الشروط القواعد الأساسية لاستخدام منصة BAHRI.AI. باستخدام الموقع أو الدخول إليه، فإنك توافق على هذه الشروط. إذا لم توافق عليها، يُرجى عدم استخدام الخدمة.",
    updated: "آخر تحديث: ١٤ ديسمبر ٢٠٢٦",
    sections: [
      {
        title: "١. نبذة عن BAHRI.AI",
        body: [
          "BAHRI.AI منصة رقمية مجتمعية ومعلوماتية لميناء المرفأ، وتوفر خدمات مثل عروض سوق السمك ومعلومات البائعين والوصفات والحجوزات وسجل الأثر المجتمعي.",
          "يُقدَّم الموقع كمنصة تساعد المستخدمين على اكتشاف المعلومات والتواصل. ولا يبيع الموقع بنفسه المنتجات التي يعرضها البائعون المستقلون، ولا يضمن جودتها أو توفرها أو سلامتها أو قانونيتها.",
        ],
      },
      {
        title: "٢. الحسابات والأهلية",
        body: [
          "يجب تقديم معلومات صحيحة عند إنشاء الحساب والمحافظة على سرية بيانات تسجيل الدخول. وتتحمل مسؤولية النشاط الذي يتم من خلال حسابك.",
          "يجب أن تكون مؤهلاً قانونياً لاستخدام الخدمة. وإذا استخدمت الموقع نيابةً عن شخص أو جهة أخرى، فأنت تؤكد امتلاكك الصلاحية اللازمة لذلك.",
        ],
      },
      {
        title: "٣. عروض السوق ومسؤوليات البائعين",
        body: [
          "قد يضيف البائعون عروض السوق وتفاصيل الصيد والأسعار وحالة الفتح وبيانات التواصل أو يعدّلونها. ويتحمل البائع مسؤولية دقة معلوماته ومشروعيتها وتحديثها.",
          "قد تتغير الكميات والأوزان والدرجات والأسعار ومدى التوفر. يُرجى تأكيد التفاصيل المهمة مباشرةً مع البائع المعني قبل التوجه إليه أو الطلب أو الدفع. وتتم أي عملية شراء مباشرةً مع البائع ما لم يوضح الموقع خلاف ذلك صراحةً.",
        ],
      },
      {
        title: "٤. الحجوزات ومعلومات الضمان",
        body: [
          "عند توفر خدمة الحجز، تنطبق على الحجز نافذة الحجز وموعد الاستلام وشروط الإلغاء المعروضة. يُرجى مراجعة الشروط الظاهرة قبل التأكيد.",
          "ما لم يوفر الموقع صراحةً وسيلة للدفع، لا تجمع BAHRI.AI ثمن السمك أو السلع الأخرى. ويتم ترتيب الدفع والاستلام مع البائع. وتخضع أي غرامة أو مبالغ مخصصة معروضة لشروط الحجز الظاهرة وقت إتمامه.",
        ],
      },
      {
        title: "٥. سجل الأثر المجتمعي والتبرعات",
        body: [
          "قد يعرض الموقع سجلات للمساهمات المرتبطة بالمعاملات المؤهلة. وتهدف قيود السجل إلى إظهار المبالغ التي سجلتها المنصة، لكنها لا تُعد بحد ذاتها إيصالاً صادراً عن جهة خيرية أو دليلاً على استلام مستفيد معين للأموال أو السلع.",
          "عند ذكر جهة خيرية أو مستفيد بالاسم، يُرجى الرجوع إلى التفاصيل والسجلات المنشورة من تلك الجهة لتأكيد الاستلام. ولا يُعد السجل استشارة مالية أو ضريبية أو نصيحة بشأن التبرع.",
        ],
      },
      {
        title: "٦. الاستخدام المقبول",
        body: [
          "تتعهد بعدم إساءة استخدام الموقع أو تعطيل عمله أو محاولة الوصول غير المصرح به أو نشر محتوى مضلل أو غير قانوني أو انتحال شخصية الغير أو استخدام الخدمة لمضايقة الآخرين أو الاحتيال عليهم أو إيذائهم.",
          "يجوز لنا تقييد الوصول أو تعليقه عند الضرورة المعقولة لحماية المستخدمين أو البائعين أو المنصة أو سلامة المعلومات.",
        ],
      },
      {
        title: "٧. المحتوى والملكية الفكرية",
        body: [
          "يخضع الموقع وتصميمه وبرمجياته وعلامته التجارية ومحتواه الأصلي لقوانين الملكية الفكرية المعمول بها. ويجوز لك استخدام الموقع لأغراضه الشخصية أو التجارية المقصودة، لكن لا يجوز نسخ أجزاء جوهرية منه أو إعادة نشرها أو استغلالها تجارياً دون إذن.",
          "تتحمل مسؤولية المحتوى الذي ترسله وتؤكد امتلاكك الحقوق اللازمة لمشاركته. وتمنح المنصة الإذن بعرض ذلك المحتوى واستخدامه بالقدر اللازم لتشغيل الخدمة وتحسينها.",
        ],
      },
      {
        title: "٨. التوفر وإخلاء المسؤولية",
        body: [
          "نسعى إلى إبقاء BAHRI.AI مفيداً ومتاحاً، لكن قد تتأخر بعض الميزات أو العروض أو البيانات أو تكون غير مكتملة أو منقطعة أو غير متاحة. ويُقدَّم الموقع «كما هو» و«حسب التوفر» بالقدر الذي يسمح به القانون.",
          "وبالقدر الذي يسمح به القانون، لا نضمن استمرار الوصول دون انقطاع ولا نضمن أن تكون المعلومات دقيقة أو كاملة أو محدثة دائماً. ولا تستبعد هذه الشروط أي حقوق أو وسائل انتصاف لا يجوز استبعادها قانوناً.",
        ],
      },
      {
        title: "٩. حدود المسؤولية",
        body: [
          "بالقدر الذي يسمح به القانون المعمول به، لا تتحمل BAHRI.AI أو الجهات القائمة على تشغيلها المسؤولية عن الخسائر غير المباشرة أو التبعية أو خسارة الأرباح أو البيانات أو النزاعات الناشئة عن تعاملات المستخدمين مع البائعين المستقلين.",
          "لا تحد هذه الشروط من أي مسؤولية يكون استبعادها مخالفاً للقانون، بما في ذلك المسؤولية التي لا يجوز استبعادها بموجب قوانين حماية المستهلك.",
        ],
      },
      {
        title: "١٠. الخصوصية",
        body: [
          "يخضع استخدام المعلومات الشخصية أيضاً لبيان الخصوصية الخاص بالموقع والقوانين المعمول بها. يُرجى تجنب نشر المعلومات الشخصية الحساسة في الحقول أو العروض أو الرسائل العامة.",
        ],
      },
      {
        title: "١١. التعديلات والتواصل",
        body: [
          "قد نحدّث هذه الشروط مع تطور الموقع. وستُنشر النسخة المحدثة في هذه الصفحة مع تعديل تاريخ التحديث. ويعني استمرارك في استخدام الموقع بعد التحديث موافقتك على الشروط المعدلة.",
          "للاستفسارات المتعلقة بهذه الشروط أو الموقع، استخدم بيانات التواصل الواردة في صفحة البائع المعني أو صفحة الموقع. ولا تُعد هذه الصفحة بديلاً عن الحصول على استشارة قانونية مستقلة.",
        ],
      },
    ],
    back: "العودة إلى الصفحة الرئيسية",
  },
} as const;

export default function TermsPage() {
  const { lang } = useLanguage();
  const copy = terms[lang];

  return (
    <div className="bg-limestone text-gulf">
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="mb-10 border-b border-line pb-8 sm:mb-12">
          <p className="label-mono mb-4 text-terracotta">{copy.eyebrow}</p>
          <h1 className="font-display text-4xl leading-tight sm:text-5xl">
            {copy.title}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-gulf/75">
            {copy.intro}
          </p>
          <p className="mt-4 font-mono text-xs text-gulf/55">{copy.updated}</p>
        </div>

        <div className="space-y-9">
          {copy.sections.map((section) => (
            <section key={section.title} className="space-y-3">
              <h2 className="font-display text-2xl">{section.title}</h2>
              {section.body.map((paragraph) => (
                <p
                  key={paragraph}
                  className="text-sm leading-8 text-gulf/75 sm:text-base"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="mt-14 border-t border-line pt-7">
          <Link
            href="/"
            className="inline-flex items-center text-sm font-medium text-terracotta transition-colors hover:text-gulf"
          >
            {copy.back}
          </Link>
        </div>
      </div>
    </div>
  );
}
