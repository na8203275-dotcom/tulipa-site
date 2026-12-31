/* =================================================================
   منتجات توليبا
   -----------------------------------------------------------------
   status: "published" = بتظهر في المتجر، "draft" = مش بتظهر.
   أي منتج من غير سعر أو من غير اسم بيفضل draft لحد ما يتكمل.

   images: صور المنتج بالترتيب، أول واحدة هي صورة الغلاف.
   variants: ألوان المنتج. كل لون ليه صوره، ولو مفيش ألوان سيبها [].

   الأسعار اللي بالسعر جاية من قايمة ندى (١١ ديسمبر)، والباقي مستني
   السعر النهائي منها. التكاليف مش هنا خالص — مكانها لوحة التحكم.
   ================================================================= */
window.TULIPA_PRODUCTS = [

  /* ---------- منشور: عنده اسم وسعر ---------- */
  {
    id: "hyaluronic",
    name: "سيروم هيالورونيك أسيد وكولاجين 35 مل",
    cat: "سيرومات",
    price: 300,
    oldPrice: null,
    stock: null,
    tag: "الأكثر مبيعًا",
    desc: "ترطيب عميق وامتلاء للبشرة الجافة",
    status: "published",
    images: [
      "assets/img/products/hyaluronic-1.webp",
      "assets/img/products/hyaluronic-2.jpg"
    ],
    variants: []
  },
  {
    id: "eye-cream",
    name: "كريم العين",
    cat: "كريمات",
    price: 280,
    oldPrice: null,
    stock: null,
    tag: "الأكثر مبيعًا",
    desc: "ترطيب للمنطقة الحساسة حول العين",
    status: "published",
    images: [
      "assets/img/products/eye-cream-1.webp",
      "assets/img/products/eye-cream-2.jpg",
      "assets/img/products/eye-cream-3.jpg"
    ],
    variants: []
  },
  {
    id: "alpha-glow",
    name: "ألفا جلو 35 مل",
    cat: "سيرومات",
    price: 290,
    oldPrice: null,
    stock: null,
    tag: "الأكثر مبيعًا",
    desc: "بشرة أنعم وملمس أصفى مع الاستخدام المنتظم",
    status: "published",
    images: ["assets/img/products/alpha-glow-1.webp"],
    variants: []
  },

  /* ---------- مسودات: محتاجة سعر (وبعضها اسم) ---------- */
  {
    id: "niacinamide",
    name: "سيروم نياسيناميد 35 مل",
    cat: "سيرومات",
    price: 265,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "لتحسين ملمس الجلد وشكل المسام",
    status: "published",
    images: ["assets/img/products/niacinamide-1.webp"],
    variants: []
  },
  {
    id: "vc-arbutin",
    name: "سيروم فيتامين سي وألفا أربوتين 35 مل",
    cat: "سيرومات",
    price: 290,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "للتفتيح وتوحيد اللون",
    status: "published",
    images: ["assets/img/products/vc-arbutin-1.webp"],
    variants: []
  },
  {
    id: "lash-serum",
    name: "سيروم الرموش",
    cat: "سيرومات",
    price: 175,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "عناية يومية بالرموش",
    status: "published",
    images: [
      "assets/img/products/lash-serum-1.webp",
      "assets/img/products/lash-serum-2.jpg"
    ],
    variants: []
  },
  {
    id: "nail-serum",
    name: "سيروم الأظافر 5 مل",
    cat: "سيرومات",
    price: null,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "زيوت طبيعية و7 أعشاب، لتقوية الأظافر",
    status: "published",
    images: ["assets/img/products/nail-serum-1.webp"],
    variants: []
  },
  {
    /* برطمان الماكرون الوردي/الكريمي: ليب بالم نسائي */
    id: "lip-balm",
    name: "ليب بالم",
    cat: "شفايف",
    price: 85,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "ليب بالم مرطب للشفايف في برطمان على شكل ماكرون",
    status: "published",
    images: [
      "assets/img/products/lip-balm-jar-1.webp",
      "assets/img/products/lip-balm-jar-2.webp"
    ],
    variants: []
  },
  {
    /* الأنبوب الأزرق: ليب بالم رجالي، منتج لوحده مش لون من ليب بالم المكارون */
    id: "lip-balm-men",
    name: "ليب بالم رجالي",
    cat: "شفايف",
    price: 85,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "ترطيب للشفايف في أنبوب أزرق",
    status: "published",
    images: ["assets/img/products/lip-balm-men-1.webp"],
    variants: []
  },
  {
    /* بسكويت الماكرون المطبوع عليه TULIPA: ليب سكراب */
    id: "lip-scrub",
    name: "ليب اسكراب",
    cat: "شفايف",
    price: 55,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "سكراب بملمس الماكرون بيشيل الجلد الميت ويسيب الشفايف ناعمة",
    status: "published",
    images: [
      "assets/img/products/lip-scrub-1.webp",
      "assets/img/products/lip-scrub-2.webp"
    ],
    variants: []
  },
  {
    id: "aloe-gel",
    name: "جل ألوفيرا 250 مل",
    cat: "كريمات",
    price: 125,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "تهدئة البشرة وترطيبها وتسهيل الشيفينج",
    status: "published",
    images: ["assets/img/products/aloe-gel-1.webp"],
    variants: []
  },
  {
    id: "bonnet",
    name: "بونيه ساتان",
    cat: "إكسسوارات",
    price: 165,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "بيحافظ على الشعر بالليل",
    status: "published",
    images: [],
    variants: [
      { id: "burgundy", label: "نبيتي", color: "#7B1F35", images: ["assets/img/products/bonnet-burgundy.webp"] },
      { id: "pink", label: "وردي", color: "#E7A9BE", images: ["assets/img/products/bonnet-pink.webp"] },
      { id: "lavender", label: "لافندر", color: "#B9A7D6", images: ["assets/img/products/bonnet-lavender.webp"] }
    ]
  },
  {
    id: "brow-comb",
    name: "ممشط حواجب",
    cat: "إكسسوارات",
    price: 100,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "تثبيت للحواجب وعناية بالرموش",
    status: "published",
    images: ["assets/img/products/brow-comb-1.webp"],
    variants: []
  },

  /* ---------- الحمام المغربي: مسودات لحد ما ندى تقرر ---------- */
  {
    /* السدر: معجون جاهز وبودرة، منتج واحد بشكلين */
    id: "sidr",
    name: "السدر 100 جم",
    cat: "الحمام المغربي",
    price: 175,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "بيجيلك بشكلين: بودرة بتخلطيها بنفسك، أو معجون جاهز للاستخدام على طول.",
    status: "published",
    /* بولة المعجون الأخضر، وبعدها برطمانات بودرة السدر. صورة الكيس الشفاف اتشالت: ندى قالت إنها حنة مش سدر. */
    images: ["assets/img/products/sidr-paste-1.jpg", "assets/img/products/henna-paste-3.jpg"],
    variants: []
},
  {
    /* نفس السدر بالحجم الكبير */
    id: "sidr-250",
    name: "السدر 250 جم",
    cat: "الحمام المغربي",
    price: 310,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "بيجيلك بشكلين: بودرة بتخلطيها بنفسك، أو معجون جاهز للاستخدام على طول.",
    status: "published",
    images: ["assets/img/products/sidr-paste-1.jpg", "assets/img/products/henna-paste-3.jpg"],
    variants: []
  },
  {
    id: "henna-paste",
    name: "معجون الحنة 100 جم",
    cat: "الحمام المغربي",
    price: 140,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "معجون حنة جاهز في برطمان.",
    status: "published",
    /* صورة الحنة نفسها بس. صورة البولة البرتقان اللي مكتوب عليها «مشاط» بقت على مشاط ملكي، وصورة بودرة السدر بقت على السدر. */
    images: ["assets/img/products/henna-paste-1.jpg"],
    variants: []
  },
  {
    /* نفس الحنة بالحجم الكبير */
    id: "henna-paste-250",
    name: "معجون الحنة 250 جم",
    cat: "الحمام المغربي",
    price: 260,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "معجون حنة جاهز في برطمان.",
    status: "published",
    images: ["assets/img/products/henna-paste-1.jpg"],
    variants: []
  },
  {
    id: "mishat-malaki",
    name: "مشاط ملكي 100 جم",
    cat: "الحمام المغربي",
    price: 235,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "",
    status: "published",
    /* البرطمان البرتقان هو صورة الغلاف، وبعده بولة المعجون البرتقان اللي مكتوب عليها «مشاط» */
    images: ["assets/img/products/mishat-malaki-1.jpg", "assets/img/products/henna-paste-2.webp"],
    variants: []
},
  {
    /* نفس المشاط بالحجم الكبير */
    id: "mishat-malaki-150",
    name: "مشاط ملكي 150 جم",
    cat: "الحمام المغربي",
    price: 310,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "",
    status: "published",
    images: ["assets/img/products/mishat-malaki-1.jpg", "assets/img/products/henna-paste-2.webp"],
    variants: []
  },

  /* ---------- الغسول الزيتي: حجمين، والصورة لسه ---------- */
  {
    /* الصورة مؤقتة لحد ما ندى ترفع صور الغسول */
    id: "cleansing-oil-20",
    name: "الغسول الزيتي 20 مل",
    cat: "غسول",
    price: 145,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "تنضيف البشرة من بقايا الميكب والصن سكرين",
    status: "published",
    images: ["assets/img/products/coming-soon.svg"],
    variants: []
  },
  {
    /* الصورة مؤقتة لحد ما ندى ترفع صور الغسول */
    id: "cleansing-oil-50",
    name: "الغسول الزيتي 50 مل",
    cat: "غسول",
    price: 230,
    oldPrice: null,
    stock: null,
    tag: "",
    desc: "تنضيف البشرة من بقايا الميكب والصن سكرين",
    status: "published",
    images: ["assets/img/products/coming-soon.svg"],
    variants: []
  }
];
