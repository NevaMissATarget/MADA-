import type { RecipeSet } from "@/lib/recipes";
import { SPECIES } from "@/lib/market-shared";

/**
 * Curated bilingual fallback recipe sets — shown when ZAI_API_KEY is not set
 * yet (or the AI call fails). Real coastal cooking, concise home-kitchen
 * steps; keyed by the canonical species from lib/market-shared.
 */

const hamour: RecipeSet = {
  fish_en: "Hamour",
  fish_ar: "هامور",
  recipes: [
    {
      style: "emirates",
      title_en: "Hamour Machboos with dried lime",
      title_ar: "مجبوس الهامور باللومي",
      duration_min: 60,
      servings: 4,
      ingredients_en: [
        "600 g hamour fillets, cut in half",
        "2 cups basmati rice, rinsed",
        "2 dried limes (loomi), pierced",
        "2 tbsp machboos spice (turmeric, cumin, coriander)",
        "1 onion, sliced + 4 garlic cloves",
        "2 tbsp tomato paste",
      ],
      ingredients_ar: [
        "٦٠٠ غ فيليه هامور مقطّع",
        "٢ كوب أرز بسمتي مغسول",
        "٢ حبة لومي مجروحة",
        "٢ ملعقة كبيرة بهار مجبوس (كركم، كمون، كزبرة)",
        "بصلة مفرومة + ٤ فصوص ثوم",
        "٢ ملعقة كبيرة معجون طماطم",
      ],
      steps_en: [
        "Brown the onion and garlic, add the spices and tomato paste, then the fish; sear 3 minutes a side.",
        "Add 3 cups hot water and the loomi; simmer 10 minutes, then lift the fillets out.",
        "Stir in the rice, cover, and steam on low heat for 18 minutes.",
        "Return the fish on top, cover 5 more minutes, and serve with daqoos sauce.",
      ],
      steps_ar: [
        "قكّل البصل والثوم، أضف البهار ومعجون الطماطم ثم السمك، واقلبه ٣ دقائق من كل جهة.",
        "أضف ٣ أكواب ماء ساخن واللومي؛ اتركه ١٠ دقائق ثم ارفع الفيليه.",
        "أضف الأرز وغطِّ على نار هادئة ١٨ دقيقة حتى يتشرّب المرق.",
        "أعِد السمك فوق الأرز، غطِّ ٥ دقائق، وقدّمه مع صلصة الدقوس.",
      ],
      tip_en: "Rest the pot off the heat for 5 minutes before opening — the rice fluffs itself.",
      tip_ar: "اترك القدر بعيدًا عن النار ٥ دقائق قبل فتحه — يتفتّت الأرز بنفسه.",
    },
    {
      style: "indian",
      title_en: "Malabar hamour coconut curry",
      title_ar: "كاري الهامور بالجوز الهند المالاباري",
      duration_min: 35,
      servings: 4,
      ingredients_en: [
        "600 g hamour steaks",
        "400 ml coconut milk",
        "1 tsp mustard seeds + 12 curry leaves",
        "1 tsp Kashmiri chilli + ½ tsp turmeric",
        "1 tbsp tamarind paste",
        "3 shallots, sliced",
      ],
      ingredients_ar: [
        "٦٠٠ غ شرائح هامور",
        "٤٠٠ مل حليب جوز الهند",
        "ملعقة صغيرة بذور الخردل + ١٢ ورقة كاري",
        "ملعقة صغيرة فلفل كشميري + نصف ملعقة كركم",
        "ملعقة كبيرة معجون تمر هندي",
        "٣ حبات شالوت مقطّعة",
      ],
      steps_en: [
        "Temper mustard seeds and curry leaves in coconut oil until they pop.",
        "Fry the shallots with the chilli and turmeric for 2 minutes.",
        "Pour in coconut milk and tamarind; simmer 8 minutes to a gravy.",
        "Slide in the fish and poach gently 8 minutes — do not stir, swirl the pan.",
      ],
      steps_ar: [
        "أضف بذور الخردل وأوراق الكاري في زيت جوز الهند حتى تفرقع.",
        "قكّل الشالوت مع الفلفل والكركم دقيقتين.",
        "اسكب حليب الجوز الهند وتمر الهندي؛ اتركه ٨ دقائق ليتماسك.",
        "أنزل السمك واتركه يطهو بهدوء ٨ دقائق — حرّك المقلاة ولا تستخدم الملعقة.",
      ],
      tip_en: "Kokum or a squeeze of lime at the end keeps the coconut milk from splitting.",
      tip_ar: "قطرات ليمون في النهاية تمنع انفصال حليب الجوز الهند.",
    },
    {
      style: "continental",
      title_en: "Herb-crusted hamour, lemon butter",
      title_ar: "هامور بقشرة الأعشاب مع زبدة الليمون",
      duration_min: 30,
      servings: 2,
      ingredients_en: [
        "2 hamour fillets, skin on",
        "60 g coarse breadcrumbs",
        "2 tbsp parsley + zest of 1 lemon",
        "40 g butter + 1 tbsp olive oil",
        "Steamed asparagus to serve",
      ],
      ingredients_ar: [
        "٢ فيليه هامور بالجلد",
        "٦٠ غ بقسماط خشن",
        "ملعقتان كبيرتان بقدونس + قشر ليمونة",
        "٤٠ غ زبدة + ملعقة كبيرة زيت زيتون",
        "هليون مطهو بالبخار للتقديم",
      ],
      steps_en: [
        "Press the skinless side of each fillet into parsley-lemon breadcrumbs.",
        "Sear crust-down in oil and butter, 3 minutes, until deep gold.",
        "Flip, cook 3 minutes more, then rest on warm plates.",
        "Melt a knob of butter with lemon juice in the pan and spoon over.",
      ],
      steps_ar: [
        "اضغط جانب الفيليه في خليط البقسماط والبقدونس والليمون.",
        "قكّل جهة القشرة في الزيت والزبدة ٣ دقائق حتى تذهّب.",
        "اقلب الطرف الآخر واطهو ٣ دقائق ثم اتركه يرتاح.",
        "أذب قليلًا من الزبدة مع عصير الليمون في المقلاة واسكبه فوق السمك.",
      ],
      tip_en: "Weigh the fillets down with a spatula for the first minute so the crust sticks.",
      tip_ar: "اضغط الفيليه بمقلبة في الدقيقة الأولى ليتشبث البقسماط.",
    },
  ],
};

const kanaad: RecipeSet = {
  fish_en: "Kingfish (Kanaad)",
  fish_ar: "كنعد",
  recipes: [
    {
      style: "emirates",
      title_en: "Kanaad salona — tomato & bzar stew",
      title_ar: "سلونة الكنعد بالطماطم والبزار",
      duration_min: 45,
      servings: 4,
      ingredients_en: [
        "700 g kanaad steaks",
        "3 tomatoes, grated + 1 tbsp tomato paste",
        "1 tbsp Emirati bzar spice",
        "1 green chilli + 1 dried lime (loomi)",
        "1 onion, chopped + 3 garlic cloves",
        "2 tbsp coriander, chopped",
      ],
      ingredients_ar: [
        "٧٠٠ غ شرائح كنعد",
        "٣ حبات طماطم مبشورة + ملعقة كبيرة معجون طماطم",
        "ملعقة كبيرة بهار بزار إماراتي",
        "فلفل أخضر + حبة لومي",
        "بصلة مفرومة + ٣ فصوص ثوم",
        "ملعقتان كبيرتان كزبرة مفرومة",
      ],
      steps_en: [
        "Soften the onion and garlic, add bzar, then the grated tomatoes and paste.",
        "Add 2 cups water, the loomi and chilli; simmer 10 minutes into a gravy.",
        "Nest in the steaks, cover, and simmer 15 minutes on low.",
        "Finish with coriander and serve with roasted-khani bread or rice.",
      ],
      steps_ar: [
        "طري البصل والثوم، أضف البزار ثم الطماطم المبشورة والمعجون.",
        "أضف كوبين ماء واللومي والفلفل؛ اتركه ١٠ دقائق حتى يصبح مرقًا.",
        "رصّ شرائح السمك وغطِّ واطهو ١٥ دقيقة على نار هادئة.",
        "أضف الكزبرة وقدّمه مع الخبز التنوري أو الأرز.",
      ],
      tip_en: "Kanaad is oily — the salona needs no extra fat beyond one spoon of oil.",
      tip_ar: "الكنعد دهني — السلونة لا تحتاج دهنًا أكثر من ملعقة زيت واحدة.",
    },
    {
      style: "indian",
      title_en: "Kerala kanaad fry, chilli-garlic rub",
      title_ar: "كنعد مقلّي على طريقة كيرالا بتتبيلة الفلفل والثوم",
      duration_min: 25,
      servings: 3,
      ingredients_en: [
        "4 kanaad cutlets, 2 cm thick",
        "1 tbsp Kashmiri chilli + ½ tsp turmeric",
        "1 tbsp ginger-garlic paste",
        "1 tsp black pepper, cracked",
        "2 tbsp coconut oil for frying",
        "Lime wedges + sliced onion",
      ],
      ingredients_ar: [
        "٤ شرائح كنعد بسماكة ٢ سم",
        "ملعقة كبيرة فلفل كشميري + نصف ملعقة صغيرة كركم",
        "ملعقة كبيرة معجون زنجبيل وثوم",
        "ملعقة صغيرة فلفل أسود مجروش",
        "ملعقتان كبيرتان زيت جوز هند للقلي",
        "أرباع ليمون + بصل مقطّع",
      ],
      steps_en: [
        "Rub the fish with ginger-garlic paste, chilli, turmeric and pepper; rest 15 minutes.",
        "Shallow-fry in coconut oil 4 minutes per side over medium heat.",
        "Crisp the edges standing each piece upright for 30 seconds.",
        "Serve hot with lime and onion rings.",
      ],
      steps_ar: [
        "تبّل السمك بمعجون الزنجبيل والثوم والفلفل والكشميري والكركم واتركه ١٥ دقيقة.",
        "اقلِه في زيت جوز الهند ٤ دقائق من كل جهة على نار متوسطة.",
        "قم بتصفيف القطع عموديًا ٣٠ ثانية لتقرمش الحواف.",
        "قدّمه ساخنًا مع الليمون وحلقات البصل.",
      ],
      tip_en: "Score the flesh to the bone so the rub reaches the middle.",
      tip_ar: "اشقّ اللحم حتى العظمة لتصل التتبيلة إلى الوسط.",
    },
    {
      style: "continental",
      title_en: "Pan-seared kanaad, caper butter",
      title_ar: "كنعد على الصاج مع زبدة الكبر",
      duration_min: 20,
      servings: 2,
      ingredients_en: [
        "2 kanaad fillets, skin on",
        "30 g butter + 1 tbsp capers",
        "½ lemon, juiced",
        "1 tsp olive oil",
        "Crushed herbed potatoes to serve",
      ],
      ingredients_ar: [
        "٢ فيليه كنعد بالجلد",
        "٣٠ غ زبدة + ملعقة كبيرة كبر",
        "نصف ليمونة",
        "ملعقة صغيرة زيت زيتون",
        "بطاطس مهروسة بالأعشاب للتقديم",
      ],
      steps_en: [
        "Score the skin, dry the fillets well, season with salt.",
        "Start skin-down in cold oil, press flat, 4 minutes until crisp.",
        "Flip for 90 seconds, then lift out.",
        "Brown the butter with capers and lemon, spoon over the fish.",
      ],
      steps_ar: [
        "اشقّ الجلد وجفّف الفيليه جيدًا وتبّل بالملح.",
        "ابدأ بالجلد لأسفل في زيت بارد، اضغطه، ٤ دقائق حتى يقرمش.",
        "اقلبه ٩٠ ثانية ثم ارفعه.",
        "أذب الزبدة مع الكبر والليمون واسكبه على السمك.",
      ],
      tip_en: "Cold-pan start renders the skin flat and crackling — no curling.",
      tip_ar: "البدء بمقلاة باردة يجعل الجلد مسطحًا ومقرمشًا دون التفاف.",
    },
  ],
};

const shaari: RecipeSet = {
  fish_en: "Shaari",
  fish_ar: "شعري",
  recipes: [
    {
      style: "emirates",
      title_en: "Shaari madrooba — beaten rice & fish",
      title_ar: "مدروبة الشعري",
      duration_min: 55,
      servings: 5,
      ingredients_en: [
        "500 g shaari, cleaned and gutted",
        "1.5 cups jareesh (cracked wheat) or rice",
        "1 tbsp dried lime powder + 1 tbsp cumin",
        "1 onion + 4 garlic cloves + 1 tomato",
        "2 tbsp ghee + 1 tsp black pepper",
        "Crisped onions (shallot fry) to finish",
      ],
      ingredients_ar: [
        "٥٠٠ غ شعري منظّف ومنزوع الأحشاء",
        "كوب ونصف جريش أو أرز",
        "ملعقة كبيرة لومي مطحون + ملعقة كبيرة كمون",
        "بصلة + ٤ فصوص ثوم + حبة طماطم",
        "ملعقتان كبيرتان سمن + ملعقة صغيرة فلفل أسود",
        "بصل مقرمش للتزيين",
      ],
      steps_en: [
        "Boil the fish with onion, garlic, tomato, lime and cumin for 15 minutes; strain, keep the broth, flake the flesh off the bones.",
        "Return the broth to the pot, add the jareesh, and cook 30 minutes, stirring until soft.",
        "Beat the mixture with a wooden spoon until smooth, folding the flaked fish back in.",
        "Finish with ghee, pepper and crisp onions.",
      ],
      steps_ar: [
        "اسلق السمك مع البصل والثوم والطماطم واللومي والكمون ١٥ دقيقة؛ صفِّ المرق واحتفظ به وافصل اللحم عن العظام.",
        "أعِد المرق للقدر وأضف الجريش واطهو ٣٠ دقيقة مع التحريك حتى يلين.",
        "اهرس الخليط بملعقة خشبية حتى يصبح ناعمًا وأعِد لحم السمك.",
        "أضف السمن والفلفل والبصل المقرمش.",
      ],
      tip_en: "Madrooba loves patience — the beating is what makes it silky.",
      tip_ar: "المدروبة تحتاج صبرًا — الخفق هو ما يمنحها النعومة.",
    },
    {
      style: "indian",
      title_en: "Shaari peera — coconut-steamed fish",
      title_ar: "شعري بيرة — سمك مطهو بجوز الهند",
      duration_min: 30,
      servings: 4,
      ingredients_en: [
        "500 g shaari steaks",
        "1 cup grated coconut",
        "6 shallots + 8 curry leaves",
        "2 green chillies + 1 tsp turmeric",
        "1 tsp coconut oil",
        "½ cup water",
      ],
      ingredients_ar: [
        "٥٠٠ غ شرائح شعري",
        "كوب جوز هند مبشور",
        "٦ شالوت + ٨ أوراق كاري",
        "٢ فلفل أخضر + ملعقة صغيرة كركم",
        "ملعقة صغيرة زيت جوز الهند",
        "نصف كوب ماء",
      ],
      steps_en: [
        "Coarsely crush coconut, shallots, chillies, turmeric and curry leaves.",
        "Rub the fish with salt, then coat with the coconut mix.",
        "Layer in a shallow pan with water and oil; cover and steam 15 minutes.",
        "Uncover and reduce any remaining liquid for 2 minutes.",
      ],
      steps_ar: [
        "اسحق الجوز الهند والشالوت والفلفل والكركم وأوراق الكاري خشنًا.",
        "تبّل السمك بالملح ثم غلّفه بخليط الجوز الهند.",
        "رصّه في صينية واسعة مع الماء والزيت؛ غطِّ واطهو بالبخار ١٥ دقيقة.",
        "اكشف الغطاء وقلّل السائل المتبقي دقيقتين.",
      ],
      tip_en: "A banana-leaf lining adds a sweet smoke — worth hunting down.",
      tip_ar: "ورقة موز في القاع تضيف دخانًا حلوًا — تستحق البحث عنها.",
    },
    {
      style: "continental",
      title_en: "Shaari in saffron-fennel broth",
      title_ar: "شعري بمرق الزعفران والشمر",
      duration_min: 35,
      servings: 2,
      ingredients_en: [
        "2 shaari fillets",
        "1 bulb fennel, shaved + 1 shallot",
        "300 ml fish stock + a pinch of saffron",
        "1 tbsp butter",
        "Lemon zest to finish",
      ],
      ingredients_ar: [
        "٢ فيليه شعري",
        "حبة شمر + شالوت",
        "٣٠٠ مل مرق سمك + رشة زعفران",
        "ملعقة كبيرة زبدة",
        "قشر ليمون للتزيين",
      ],
      steps_en: [
        "Soften the fennel and shallot in butter for 5 minutes without colouring.",
        "Add the stock and saffron; reduce 10 minutes to a light broth.",
        "Slip in the fillets, cover, poach 6 minutes on the lowest heat.",
        "Serve in deep bowls with lemon zest over the top.",
      ],
      steps_ar: [
        "طري الشمر والشالوت في الزبدة ٥ دقائق دون تلوين.",
        "أضف المرق والزعفران؛ قلّل ١٠ دقائق إلى مرق خفيف.",
        "أنزل الفيليه وغطِّ واطهو ٦ دقائق على أهدأ نار.",
        "قدّمه في أطباق عميقة مع قشر الليمون.",
      ],
      tip_en: "Keep the broth below a simmer — shaari flakes are delicate.",
      tip_ar: "أبقِ المرق دون غليان — شرائح الشعري حساسة.",
    },
  ],
};

const safi: RecipeSet = {
  fish_en: "Safi",
  fish_ar: "صافي",
  recipes: [
    {
      style: "emirates",
      title_en: "Charcoal-grilled safi, loomi salt",
      title_ar: "صافي مشوي على الفحم بملح اللومي",
      duration_min: 30,
      servings: 3,
      ingredients_en: [
        "6 whole safi, scaled and gutted",
        "1 tsp dried lime (loomi) powder + 1 tsp sea salt",
        "2 tbsp olive oil",
        "1 tsp cracked black pepper",
        "Tamarind dip (dibs rimâd) to serve",
      ],
      ingredients_ar: [
        "٦ حبات صافي منظّفة",
        "ملعقة صغيرة لومي مطحون + ملعقة صغيرة ملح بحري",
        "ملعقتان كبيرتان زيت زيتون",
        "ملعقة صغيرة فلفل أسود مجروش",
        "صلصة التمر الهندي للتقديم",
      ],
      steps_en: [
        "Score each fish three times; rub with oil, loomi salt and pepper.",
        "Grill over hot coals 4 minutes per side, skin crackling.",
        "Rest 3 minutes on the fire's edge.",
        "Serve with the tamarind dip and flatbread.",
      ],
      steps_ar: [
        "اشقّ كل سمكة ثلاث شقوق؛ افركها بالزيت وملح اللومي والفلفل.",
        "اشوِها على فحم حار ٤ دقائق من كل جهة حتى يقرمش الجلد.",
        "اتركها ٣ دقائق على حافة النار.",
        "قدّمها مع صلصة التمر الهندي والخبز.",
      ],
      tip_en: "Safi loves smoke — a handful of dried palm-leaf on the coals is traditional.",
      tip_ar: "الصافي يحب الدخان — حفنة سعف نخيل جاف على الفحم تقليد أصيل.",
    },
    {
      style: "indian",
      title_en: "Safi red curry, Kollam style",
      title_ar: "كاري الصافي الأحمر على طريقة كولام",
      duration_min: 30,
      servings: 4,
      ingredients_en: [
        "6 safi, cut in halves",
        "2 tbsp chilli paste + ½ tsp turmeric",
        "10 curry leaves + 1 tsp mustard seeds",
        "1 cup thin coconut milk + ½ cup thick",
        "3 shallots + 1 inch ginger, sliced",
        "1 tsp tamarind",
      ],
      ingredients_ar: [
        "٦ حبات صافي مقطعة أنصافًا",
        "ملعقتان كبيرتان معجون فلفل + نصف ملعقة صغيرة كركم",
        "١٠ أوراق كاري + ملعقة صغيرة بذور خردل",
        "كوب حليب جوز هند خفيف + نصف كوب كثيف",
        "٣ شالوت + قطعة زنجبيل مقطعة",
        "ملعقة صغيرة تمر هندي",
      ],
      steps_en: [
        "Fry shallots, ginger and curry leaves in coconut oil; add chilli paste and turmeric.",
        "Pour in the thin coconut milk and tamarind; simmer 6 minutes.",
        "Add the fish; cook 7 minutes, then stir in the thick milk.",
        "Temper mustard seeds in oil and pour over as the finishing touch.",
      ],
      steps_ar: [
        "قكّل الشالوت والزنجبيل وأوراق الكاري في زيت جوز الهند؛ أضف معجون الفلفل والكركم.",
        "اسكب حليب الجوز الهند الخفيف وتمر الهندي؛ اتركه ٦ دقائق.",
        "أضف السمك واطهو ٧ دقائق ثم أمزج الحليب الكثيف.",
        "قكّل بذور الخردل بالزيت واسكبها في النهاية.",
      ],
      tip_en: "Sour next day is better — this curry rests beautifully overnight.",
      tip_ar: "الطعم يتحسن في اليوم التالي — هذا الكاري يكتمل بعد ليلة.",
    },
    {
      style: "continental",
      title_en: "Safi meunière with brown butter",
      title_ar: "صافي ميونير بالزبدة المحمصة",
      duration_min: 20,
      servings: 2,
      ingredients_en: [
        "4 small safi fillets",
        "3 tbsp flour + 40 g butter",
        "1 lemon, juiced + 1 tbsp parsley",
        "1 tbsp neutral oil",
      ],
      ingredients_ar: [
        "٤ فيليه صافي صغيرة",
        "٣ ملاعق كبيرة طحين + ٤٠ غ زبدة",
        "ليمونة + ملعقة كبيرة بقدونس",
        "ملعقة كبيرة زيت نباتي",
      ],
      steps_en: [
        "Pat the fillets dry and dust lightly in flour.",
        "Fry in hot oil 2 minutes per side; lift onto warm plates.",
        "Let the butter foam until it smells like hazelnuts, then add lemon and parsley.",
        "Spoon the nut-brown butter over immediately.",
      ],
      steps_ar: [
        "جفّف الفيليه وغطّسه في الطحين قليلًا.",
        "اقلِه في زيت ساخن دقيقتين من كل جهة ثم ارفعه إلى أطباق دافئة.",
        "دع الزبدة ترفع حتى تفوح برائحة البندق ثم أضف الليمون والبقدونس.",
        "اسكب الزبدة البنية فورًا.",
      ],
      tip_en: "Small fish cook fast — pull them the second the flesh turns opaque.",
      tip_ar: "السمك الصغير يطهو سريعًا — ارفعه لحظة يتغير لون اللحم.",
    },
  ],
};

const prawns: RecipeSet = {
  fish_en: "Prawns",
  fish_ar: "روبيان",
  recipes: [
    {
      style: "emirates",
      title_en: "Bzar-grilled jumbo rubaian",
      title_ar: "روبيان جامبو مشوي بالبزار",
      duration_min: 25,
      servings: 4,
      ingredients_en: [
        "800 g jumbo prawns, shell on",
        "2 tbsp Emirati bzar spice",
        "3 garlic cloves, crushed",
        "3 tbsp olive oil + juice of 1 lemon",
        "Tamarind dip to serve",
      ],
      ingredients_ar: [
        "٨٠٠ غ روبيان جامبو بالقشرة",
        "ملعقتان كبيرتان بهار بزار إماراتي",
        "٣ فصوص ثوم مدقوقة",
        "٣ ملاعق كبيرة زيت زيتون + عصير ليمونة",
        "صلصة التمر الهندي للتقديم",
      ],
      steps_en: [
        "Butterfly the prawns down the back; rub with bzar, garlic, oil and lemon.",
        "Rest 10 minutes while the grill heats hard.",
        "Grill shell-down 2 minutes, flip, 90 seconds more.",
        "Serve with the tamarind dip straight from the grill.",
      ],
      steps_ar: [
        "اشقّ الروبيان من الظهر؛ افركه بالبزار والثوم والزيت والليمون.",
        "اتركه ١٠ دقائق حتى يسخن الشواء جيدًا.",
        "اشوِه بالقشرة لأسفل دقيقتين ثم اقلبه ٩٠ ثانية.",
        "قدّمه مع صلصة التمر الهندي مباشرة من الشواء.",
      ],
      tip_en: "Shell-on keeps the flesh juicy — peel at the table, Emirati-style.",
      tip_ar: "القشرة تحفظ العصارة — قشّره على المائدة على الطريقة الإماراتية.",
    },
    {
      style: "indian",
      title_en: "Goan prawn curry with coconut",
      title_ar: "كاري الروبيان الغواني بجوز الهند",
      duration_min: 30,
      servings: 4,
      ingredients_en: [
        "500 g prawns, peeled",
        "1 cup coconut milk + ½ cup water",
        "1 tbsp Goan masala (dried red chillies, coriander, cumin)",
        "1 onion + 8 curry leaves",
        "1 tsp tamarind + 1 tsp jaggery",
      ],
      ingredients_ar: [
        "٥٠٠ غ روبيان مقشر",
        "كوب حليب جوز الهند + نصف كوب ماء",
        "ملعقة كبيرة مسالا غواني (فلفل أحمر جاف، كزبرة، كمون)",
        "بصلة + ٨ أوراق كاري",
        "ملعقة صغيرة تمر هندي + ملعقة صغيرة جاكيري",
      ],
      steps_en: [
        "Blend the masala with vinegar to a paste; fry with onion and curry leaves.",
        "Add coconut milk, tamarind and jaggery; simmer 8 minutes.",
        "Drop in the prawns and cook exactly 4 minutes.",
        "Rest 5 minutes before serving with red rice.",
      ],
      steps_ar: [
        "امزج المسالا مع الخل حتى يصبح معجونًا؛ قكّله مع البصل وأوراق الكاري.",
        "أضف حليب الجوز الهند وتمر الهندي والجاكيري؛ اتركه ٨ دقائق.",
        "أنزل الروبيان واطهو ٤ دقائق بالضبط.",
        "اتركه ٥ دقائق قبل التقديم مع الأرز الأحمر.",
      ],
      tip_en: "Prawns overcook in a blink — off the heat while the centres are just white.",
      tip_ar: "الروبيان يطهو بلمح البصر — ارفعه عن النار وهو أبيض من الداخل للتو.",
    },
    {
      style: "continental",
      title_en: "Garlic-butter prawns with lemon orzo",
      title_ar: "روبيان بالثوم والزبدة مع أروز الليمون",
      duration_min: 25,
      servings: 2,
      ingredients_en: [
        "300 g prawns",
        "50 g butter + 4 garlic cloves",
        "120 g orzo + zest of 1 lemon",
        "1 tbsp parsley + chilli flakes",
      ],
      ingredients_ar: [
        "٣٠٠ غ روبيان",
        "٥٠ غ زبدة + ٤ فصوص ثوم",
        "١٢٠ غ أروز (معكرونة أرزية) + قشر ليمونة",
        "ملعقة كبيرة بقدونس + رقائق فلفل",
      ],
      steps_en: [
        "Simmer the orzo in salted water with lemon zest until just tender.",
        "Sizzle the garlic gently in butter for 1 minute — never brown it.",
        "Toss the prawns in for 3 minutes, turning once.",
        "Fold everything with parsley and chilli flakes; serve from the pan.",
      ],
      steps_ar: [
        "اسلق الأروز في ماء مملح مع قشر الليمون حتى يلين.",
        "سخّن الثوم في الزبدة دقيقة بهدوء — لا تدعه يذهّب.",
        "أضف الروبيان ٣ دقائق مع التقليب مرة.",
        "امزج كل شيء مع البقدونس ورقائق الفلفل وقدّمه من المقلاة.",
      ],
      tip_en: "Reserve a cup of orzo water — a splash makes the sauce silky.",
      tip_ar: "احتفظ بكوب من ماء الأروز — رشة منه تجعل الصلصة ناعمة.",
    },
  ],
};

const generic: RecipeSet = {
  fish_en: "Fresh catch",
  fish_ar: "صيد طازج",
  recipes: [
    {
      style: "emirates",
      title_en: "Machboos-style fish rice",
      title_ar: "أرز السمك على طراز المجبوس",
      duration_min: 55,
      servings: 4,
      ingredients_en: [
        "600 g white fish fillets",
        "2 cups basmati rice",
        "1 tbsp machboos spice + 2 dried limes",
        "1 onion + 4 garlic cloves",
        "2 tbsp tomato paste",
      ],
      ingredients_ar: [
        "٦٠٠ غ فيليه سمك أبيض",
        "٢ كوب أرز بسمتي",
        "ملعقة كبيرة بهار مجبوس + ٢ لومي",
        "بصلة + ٤ فصوص ثوم",
        "ملعقتان كبيرتان معجون طماطم",
      ],
      steps_en: [
        "Brown onion, garlic and spices; sear the fish briefly.",
        "Add water and loomi; simmer, then remove the fish.",
        "Cook the rice in the broth until the water is absorbed.",
        "Return the fish, steam 5 minutes, serve with daqoos.",
      ],
      steps_ar: [
        "قكّل البصل والثوم والبهار؛ اشوِ السمك سريعًا.",
        "أضف الماء واللومي؛ اتركه يغلي ثم ارفع السمك.",
        "اطهو الأرز في المرق حتى يتشرّب الماء.",
        "أعِد السمك واطهو بالبخار ٥ دقائق وقدّمه مع الدقوس.",
      ],
      tip_en: "Any firm white catch from the dock works here.",
      tip_ar: "أي سمك أبيض طازج من الرصيف يصلح هنا.",
    },
    {
      style: "indian",
      title_en: "Coastal coconut fish curry",
      title_ar: "كاري السمك الساحلي بجوز الهند",
      duration_min: 35,
      servings: 4,
      ingredients_en: [
        "600 g fish steaks",
        "400 ml coconut milk",
        "1 tsp mustard seeds + curry leaves",
        "1 tbsp chilli + ½ tsp turmeric",
        "1 tbsp tamarind",
      ],
      ingredients_ar: [
        "٦٠٠ غ شرائح سمك",
        "٤٠٠ مل حليب جوز الهند",
        "ملعقة صغيرة بذور خردل + أوراق كاري",
        "ملعقة كبيرة فلفل + نصف ملعقة صغيرة كركم",
        "ملعقة كبيرة تمر هندي",
      ],
      steps_en: [
        "Temper mustard seeds and curry leaves in oil.",
        "Fry the spices 1 minute, add coconut milk and tamarind.",
        "Simmer 8 minutes, then poach the fish 8 minutes.",
        "Rest before serving with rice.",
      ],
      steps_ar: [
        "قكّل بذور الخردل وأوراق الكاري في الزيت.",
        "قكّل البهار دقيقة وأضف حليب الجوز الهند وتمر الهندي.",
        "اطهو ٨ دقائق ثم أضف السمك ٨ دقائق.",
        "اتركه يرتاح قبل التقديم مع الأرز.",
      ],
      tip_en: "Swirl the pan instead of stirring to keep the fish whole.",
      tip_ar: "حرّك المقلاة بدل الملعقة ليبقى السمك متماسكًا.",
    },
    {
      style: "continental",
      title_en: "Herb-crusted pan-seared fish",
      title_ar: "سمك مقلي بقشرة الأعشاب",
      duration_min: 25,
      servings: 2,
      ingredients_en: [
        "2 thick fish fillets",
        "60 g breadcrumbs + 2 tbsp parsley",
        "40 g butter + 1 tbsp oil",
        "1 lemon",
      ],
      ingredients_ar: [
        "٢ فيليه سمك سميك",
        "٦٠ غ بقسماط + ملعقتان كبيرتان بقدونس",
        "٤٠ غ زبدة + ملعقة كبيرة زيت",
        "ليمونة",
      ],
      steps_en: [
        "Press the fillets into herb breadcrumbs.",
        "Sear 3 minutes a side in oil and butter.",
        "Rest, then finish the pan butter with lemon.",
        "Spoon over and serve.",
      ],
      steps_ar: [
        "اضغط الفيليه في البقسماط بالأعشاب.",
        "قكّل ٣ دقائق من كل جهة في الزيت والزبدة.",
        "اتركه يرتاح ثم أكمل الزبدة بالليمون في المقلاة.",
        "اسكبه وقدّمه.",
      ],
      tip_en: "Dry fillets crust; wet fillets steam.",
      tip_ar: "الفيليه الجاف يقرمش، والمبلل يتبخّر.",
    },
  ],
};

export const FALLBACK_RECIPES: Record<string, RecipeSet> = {
  hamour,
  kanaad,
  shaari,
  safi,
  prawns,
};

/** Fallback set for a species key, or a generic set for any free-text fish. */
export function fallbackRecipeSet(speciesKey?: string | null): RecipeSet {
  if (speciesKey && FALLBACK_RECIPES[speciesKey]) {
    const set = FALLBACK_RECIPES[speciesKey];
    return { ...set, recipes: set.recipes.map((r) => ({ ...r })) };
  }

  // Every species in the market catalogue gets a correctly labelled fallback,
  // even when a dedicated three-cuisine set has not yet been curated.
  const species = speciesKey
    ? SPECIES.find((item) => item.key === speciesKey)
    : undefined;
  if (species) {
    return {
      ...generic,
      fish_en: species.en,
      fish_ar: species.ar,
      recipes: generic.recipes.map((r) => ({ ...r })),
    };
  }

  return { ...generic, recipes: generic.recipes.map((r) => ({ ...r })) };
}
