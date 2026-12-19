"use client";

import { PageBanner } from "@/components/ui/aqua";
import { DemoModeNotice } from "@/components/demo/demo-mode-notice";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n/language-context";

const terms = {
  en: {
    eyebrow: "BAHRI.AI · LEGAL",
    title: "Terms of Service",
    intro:
      "These terms explain the rules for using BAHRI.AI. By accessing or using the website, you agree to these terms. If you do not agree, please do not use the website.",
    updated: "Last updated: 19 December 2026",
    sections: [
      {
        title: "1. About BAHRI.AI",
        body: [
          "BAHRI.AI is currently a demonstration prototype illustrating a possible seafood directory and community platform for Al Mirfa. It is provided for demonstration and evaluation, not as an operational marketplace.",
          "The current prototype is not connected to live vendors or live seafood inventory. Seller profiles, seafood listings, prices, quantities, opening information and availability shown in the directory are illustrative sample data only.",
        ],
      },
      {
        title: "2. Accounts and eligibility",
        body: [
          "You must provide accurate information when creating an account and keep your sign-in credentials secure. You are responsible for activity carried out through your account.",
          "You must be legally able to use the website. If you use the website on behalf of another person or organisation, you confirm that you have authority to do so.",
        ],
      },
      {
        title: "3. Demonstration listings and information",
        body: [
          "Sample seller profiles and seafood listings are included only to demonstrate how the proposed directory may look and work. They do not identify active participating vendors, confirm that a stall is open, or represent stock that can be purchased.",
          "Do not rely on sample prices, quantities, grades, hours, contact details or availability when making travel, purchasing or business decisions. A displayed map location identifies the general demonstration context and is not confirmation that a listed seller or product is present there.",
        ],
      },
      {
        title: "4. Features that are not currently operational",
        body: [
          "The current BAHRI.AI prototype does not provide confirmed reservations or bookings. Any reservation, VIP booking, pickup window, escrow or cancellation flow shown in a mock-up or described in future proposals is not an active service and does not create a booking.",
          "The prototype does not accept or process online payments, collect purchase prices, hold funds, or complete sales. It does not currently facilitate active vendor transactions or act as an agent, broker or payment intermediary between buyers and sellers.",
          "The prototype does not collect, process, verify or distribute community donations or contributions. No ledger entry, sample amount, beneficiary name or community-impact concept displayed in the prototype is proof of a donation, partnership, transfer or receipt.",
          "Reservations and bookings, online payments, vendor transactions, escrow and verified community contributions are potential future features only. They are not currently operational services offered by BAHRI.AI.",
        ],
      },
      {
        title: "5. User conduct and submitted content",
        body: [
          "You agree not to misuse the website, interfere with its operation, attempt unauthorised access, impersonate another person, or submit content that is unlawful, deceptive, abusive or harmful.",
          "You are responsible for content you submit and confirm that you have the rights needed to share it. You allow the prototype to display submitted content only to the extent necessary for its demonstration and evaluation.",
        ],
      },
      {
        title: "6. External services and links",
        body: [
          "The website may display links to external services, including map providers. Those services are operated independently and are subject to their own terms and privacy practices. BAHRI.AI does not control or guarantee their availability or accuracy.",
        ],
      },
      {
        title: "7. Disclaimer and limitation",
        body: [
          "The prototype is provided on an “as is” and “as available” basis for demonstration purposes. To the extent permitted by applicable law, BAHRI.AI makes no guarantee that sample information is accurate, complete, current or suitable for a particular purpose.",
          "Nothing on the website is an offer to sell seafood, confirmation of a vendor relationship, confirmation of availability, or a promise that a proposed feature will be launched. You should not make financial, purchasing or travel decisions based on illustrative data.",
        ],
      },
      {
        title: "8. Privacy, changes and contact",
        body: [
          "Use of personal information is also governed by the website's privacy information and applicable law. Please avoid placing sensitive personal information in public fields, sample listings or messages.",
          "We may update these terms as the prototype changes. The revised version will be posted on this page with an updated date. For questions about these terms or the demonstration, use the contact information published on the website. This page is not a substitute for independent legal advice.",
        ],
      },
    ],
    back: "Back to home",
  },
  ar: {
    eyebrow: "BAHRI.AI · الشؤون القانونية",
    title: "شروط الاستخدام",
    intro:
      "توضح هذه الشروط قواعد استخدام BAHRI.AI. بدخولك إلى الموقع أو استخدامه، فإنك توافق على هذه الشروط. إذا لم توافق عليها، يُرجى عدم استخدام الموقع.",
    updated: "آخر تحديث: ١٩ ديسمبر ٢٠٢٦",
    sections: [
      {
        title: "١. نبذة عن BAHRI.AI",
        body: [
          "BAHRI.AI هو حالياً نموذج أولي توضيحي يعرض تصوراً محتملاً لدليل للمأكولات البحرية ومنصة مجتمعية للمرفأ. وقد أُعدّ للعرض والتقييم، وليس كسوق إلكتروني تشغيلي.",
          "النموذج الحالي غير متصل ببائعين فعليين أو بمخزون مأكولات بحرية مباشر. ملفات البائعين وقوائم المأكولات البحرية والأسعار والكميات ومعلومات ساعات العمل والتوفر المعروضة في الدليل هي بيانات نموذجية افتراضية للتوضيح فقط.",
        ],
      },
      {
        title: "٢. الحسابات والأهلية",
        body: [
          "يجب تقديم معلومات صحيحة عند إنشاء الحساب والمحافظة على سرية بيانات تسجيل الدخول. وتتحمل مسؤولية النشاط الذي يتم من خلال حسابك.",
          "يجب أن تكون مؤهلاً قانونياً لاستخدام الموقع. وإذا استخدمت الموقع نيابةً عن شخص أو جهة أخرى، فأنت تؤكد امتلاكك الصلاحية اللازمة لذلك.",
        ],
      },
      {
        title: "٣. القوائم والمعلومات التوضيحية",
        body: [
          "تُعرض ملفات البائعين وقوائم المأكولات البحرية النموذجية فقط لتوضيح الشكل والطريقة المحتملين للدليل المقترح. وهي لا تعرّف ببائعين مشاركين فعلياً، ولا تؤكد أن بساطاً معيناً مفتوح، ولا تمثل مخزوناً متاحاً للشراء.",
          "لا تعتمد على الأسعار أو الكميات أو درجات الجودة أو ساعات العمل أو بيانات الاتصال أو التوفر النموذجية عند اتخاذ قرارات السفر أو الشراء أو الأعمال. ويشير موقع الخريطة إلى السياق العام للعرض التوضيحي، ولا يؤكد وجود بائع أو منتج مدرج في ذلك المكان.",
        ],
      },
      {
        title: "٤. الخدمات غير التشغيلية حالياً",
        body: [
          "لا يوفر نموذج BAHRI.AI الحالي حجوزات أو مواعيد مؤكدة. وأي حجز أو حجز لكبار الشخصيات أو موعد استلام أو ضمان مالي أو إجراء إلغاء يظهر في نموذج تصميمي أو يُذكر ضمن المقترحات المستقبلية ليس خدمة نشطة ولا ينشئ حجزاً.",
          "لا يقبل النموذج المدفوعات عبر الإنترنت ولا يعالجها، ولا يجمع أسعار المشتريات، ولا يحتفظ بالأموال، ولا يُتم عمليات البيع. كما أنه لا يسهّل حالياً معاملات فعلية بين البائعين ولا يعمل وكيلاً أو وسيطاً أو جهة معالجة للمدفوعات بين المشترين والبائعين.",
          "لا يجمع النموذج التبرعات أو المساهمات المجتمعية ولا يعالجها أو يتحقق منها أو يوزعها. وأي قيد في سجل أو مبلغ نموذجي أو اسم مستفيد أو فكرة للأثر المجتمعي تظهر في النموذج ليست دليلاً على تبرع أو شراكة أو تحويل أو استلام.",
          "تُعد الحجوزات والمدفوعات عبر الإنترنت ومعاملات البائعين والضمان المالي والمساهمات المجتمعية الموثقة ميزات مستقبلية محتملة فقط، وليست خدمات تشغيلية تقدمها BAHRI.AI حالياً.",
        ],
      },
      {
        title: "٥. سلوك المستخدم والمحتوى المرسل",
        body: [
          "تتعهد بعدم إساءة استخدام الموقع أو تعطيل عمله أو محاولة الوصول غير المصرح به أو انتحال شخصية الغير أو إرسال محتوى غير قانوني أو مضلل أو مسيء أو ضار.",
          "تتحمل مسؤولية المحتوى الذي ترسله وتؤكد امتلاكك الحقوق اللازمة لمشاركته. وتسمح للنموذج بعرض المحتوى المرسل بالقدر اللازم للعرض والتقييم فقط.",
        ],
      },
      {
        title: "٦. الخدمات والروابط الخارجية",
        body: [
          "قد يعرض الموقع روابط لخدمات خارجية، بما فيها مزودو الخرائط. وتُدار هذه الخدمات بشكل مستقل وتخضع لشروطها وممارسات الخصوصية الخاصة بها. ولا تتحكم BAHRI.AI في توفرها أو دقتها ولا تضمنهما.",
        ],
      },
      {
        title: "٧. إخلاء المسؤولية والحدود",
        body: [
          "يُقدَّم النموذج الأولي «كما هو» و«حسب التوفر» لأغراض العرض التوضيحي. وبالقدر الذي يسمح به القانون المعمول به، لا تقدم BAHRI.AI أي ضمان بأن المعلومات النموذجية دقيقة أو مكتملة أو حديثة أو مناسبة لغرض معين.",
          "لا يشكل أي محتوى في الموقع عرضاً لبيع المأكولات البحرية أو تأكيداً لعلاقة مع بائع أو تأكيداً للتوفر أو وعداً بإطلاق ميزة مقترحة. ولا ينبغي اتخاذ قرارات مالية أو شرائية أو متعلقة بالسفر بناءً على البيانات التوضيحية.",
        ],
      },
      {
        title: "٨. الخصوصية والتعديلات والتواصل",
        body: [
          "يخضع استخدام المعلومات الشخصية أيضاً لبيان الخصوصية المنشور على الموقع والقوانين المعمول بها. يُرجى تجنب وضع معلومات شخصية حساسة في الحقول العامة أو القوائم النموذجية أو الرسائل.",
          "قد نحدّث هذه الشروط مع تطور النموذج الأولي. وستُنشر النسخة المعدلة في هذه الصفحة مع تاريخ تحديث جديد. وللاستفسارات المتعلقة بهذه الشروط أو العرض التوضيحي، استخدم بيانات التواصل المنشورة على الموقع. ولا تُعد هذه الصفحة بديلاً عن الاستشارة القانونية المستقلة.",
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
      <PageBanner
        kicker={copy.eyebrow}
        title={copy.title}
        lede={copy.intro}
        meta={copy.updated}
      />
      <div className="mx-auto max-w-4xl px-4 pb-14 sm:px-6 sm:pb-20">
        <DemoModeNotice className="mb-9" />
        <div className="space-y-9">
          {copy.sections.map((section) => (
            <section key={section.title} className="space-y-3">
              <h2 className="font-display text-2xl text-gulf">{section.title}</h2>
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
