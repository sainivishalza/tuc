/** Common tricks in buying from abroad, and what to do. General advice: it names no company. */
export interface ScamAlert {
  title: string;
  sign: string;
  act: string;
}

const en: ScamAlert[] = [
  { title: "“Our bank account has changed”", sign: "An email, often from the supplier's real mailbox or one that looks like it, asks you to pay into a new account.", act: "Do not pay. Call the person on a number you already had and confirm the new account by voice or video." },
  { title: "Payment to a personal account", sign: "The account name is a person or an unrelated company, not the company on the contract.", act: "Pay only into an account in the exact company name on the licence and the contract." },
  { title: "A price far below everyone else", sign: "One offer is much cheaper than the others for the same product, and the seller wants money quickly.", act: "Ask what is different in material and size, order a sample, and compare at least three offers." },
  { title: "A trader posing as a factory", sign: "They avoid a live video tour, or the licence does not mention manufacturing.", act: "Ask for a live video from the production line and compare the address with the licence. A trader is not bad, but you should know." },
  { title: "Copied photos and certificates", sign: "The same photos appear under other company names, or a certificate has another company's name on it.", act: "Search the photo on the web, and check the certificate number with the body that issued it." },
  { title: "A good sample, poor goods", sign: "The sample is excellent, but the order arrives in thinner material or another colour.", act: "Keep a signed sample, write the details into the order, and have the goods inspected before you pay the balance." },
  { title: "Extra fees before release", sign: "After you pay, someone asks for customs, storage or insurance fees to release the goods.", act: "Check with the carrier yourself, using the contact on its official website and your tracking number." },
  { title: "Pressure to pay everything now", sign: "“The price ends today” or “the holiday starts tomorrow”, with full payment before anything is made.", act: "Agree a deposit and a balance after inspection. An honest seller can wait a day for your checks." },
];

const zh: ScamAlert[] = [
  { title: "“我们的银行账户变更了”", sign: "有邮件要求您付款到新账户，发件人可能是供应商的真实邮箱，也可能是相似的地址。", act: "先不要付款。用您原有的电话号码联系对方，通过语音或视频确认新账户。" },
  { title: "付款到个人账户", sign: "收款人是个人或无关公司，而不是合同上的公司。", act: "只付款到与营业执照和合同名称完全一致的公司账户。" },
  { title: "价格远低于其他报价", sign: "同样的产品，某个报价便宜很多，而且卖家催您尽快付款。", act: "询问材料和尺寸有何不同，订购样品，并至少比较三家报价。" },
  { title: "贸易商冒充工厂", sign: "对方回避实时视频看厂，或营业执照上没有生产项目。", act: "要求从生产线实时视频，并将地址与营业执照核对。贸易商并非不好，但您应当知情。" },
  { title: "盗用照片和证书", sign: "同样的照片出现在其他公司名下，或证书上是另一家公司的名称。", act: "在网上以图搜图，并向发证机构核实证书编号。" },
  { title: "样品好，大货差", sign: "样品很好，但大货材料变薄或颜色不同。", act: "保留签字样品，把细节写入订单，付尾款前先验货。" },
  { title: "放货前的额外费用", sign: "您付款后，有人要求再付清关、仓储或保险费才放货。", act: "通过承运人官网上的联系方式和您的运单号自行核实。" },
  { title: "催促立即付全款", sign: "“价格今天截止”或“明天放假”，并要求生产前付全款。", act: "约定定金，验货后再付尾款。诚信的卖家愿意等您核实一天。" },
];

const ru: ScamAlert[] = [
  { title: "«У нас сменился банковский счёт»", sign: "Письмо, часто с настоящего или похожего адреса поставщика, просит оплатить на новый счёт.", act: "Не платите. Позвоните по номеру, который был у вас раньше, и подтвердите счёт голосом или по видео." },
  { title: "Оплата на личный счёт", sign: "Счёт оформлен на человека или другую компанию, а не на компанию из договора.", act: "Платите только на счёт с точным названием компании из лицензии и договора." },
  { title: "Цена намного ниже, чем у всех", sign: "Одно предложение гораздо дешевле других за тот же товар, и продавец торопит с оплатой.", act: "Спросите, чем отличаются материал и размер, закажите образец и сравните не меньше трёх предложений." },
  { title: "Посредник выдаёт себя за фабрику", sign: "Он избегает живого видео с производства, или в лицензии не указано производство.", act: "Попросите живое видео с линии и сверьте адрес с лицензией. Посредник не всегда плох, но вы должны об этом знать." },
  { title: "Чужие фото и сертификаты", sign: "Те же фото есть у других компаний, или в сертификате указано чужое название.", act: "Найдите фото через поиск по картинке и проверьте номер сертификата у того, кто его выдал." },
  { title: "Хороший образец, плохая партия", sign: "Образец отличный, а партия из более тонкого материала или другого цвета.", act: "Храните подписанный образец, запишите детали в заказ и проведите инспекцию до оплаты остатка." },
  { title: "Доплаты за выдачу груза", sign: "После оплаты просят ещё денег за таможню, хранение или страховку, чтобы выдать груз.", act: "Проверьте сами у перевозчика: по контактам с его официального сайта и вашему трек-номеру." },
  { title: "Требование заплатить всё сразу", sign: "«Цена только сегодня» или «завтра праздники» и полная оплата до начала производства.", act: "Договоритесь об авансе и остатке после инспекции. Честный продавец подождёт день, пока вы проверяете." },
];

const hi: ScamAlert[] = [
  { title: "“हमारा बैंक खाता बदल गया है”", sign: "ईमेल, अक्सर सप्लायर के असली या मिलते-जुलते पते से, नए खाते में भुगतान करने को कहता है।", act: "भुगतान न करें। पहले से मौजूद नंबर पर फोन करें और आवाज या वीडियो से नए खाते की पुष्टि करें।" },
  { title: "निजी खाते में भुगतान", sign: "खाता किसी व्यक्ति या दूसरी कंपनी के नाम है, समझौते वाली कंपनी के नाम नहीं।", act: "सिर्फ उसी खाते में भुगतान करें जिसका नाम लाइसेंस और समझौते की कंपनी से पूरा मेल खाए।" },
  { title: "बाकी सबसे बहुत कम कीमत", sign: "उसी उत्पाद का एक प्रस्ताव बहुत सस्ता है और बेचने वाला जल्दी पैसा मांगता है।", act: "पूछें कि सामग्री और माप में क्या फर्क है, सैंपल मंगाएं और कम से कम तीन प्रस्ताव मिलाएं।" },
  { title: "फैक्टरी बनकर बैठा व्यापारी", sign: "वह लाइव वीडियो पर फैक्टरी दिखाने से बचता है, या लाइसेंस में उत्पादन का जिक्र नहीं है।", act: "उत्पादन लाइन से लाइव वीडियो मांगें और पता लाइसेंस से मिलाएं। व्यापारी होना बुरा नहीं, पर आपको पता होना चाहिए।" },
  { title: "चुराई हुई फोटो और प्रमाणपत्र", sign: "वही फोटो दूसरी कंपनियों के नाम से दिखती हैं, या प्रमाणपत्र पर किसी और कंपनी का नाम है।", act: "फोटो को इंटरनेट पर खोजें और प्रमाणपत्र का नंबर जारी करने वाली संस्था से जांचें।" },
  { title: "अच्छा सैंपल, खराब माल", sign: "सैंपल बढ़िया है, पर ऑर्डर पतली सामग्री या दूसरे रंग में आता है।", act: "हस्ताक्षर किया सैंपल रखें, पूरा विवरण ऑर्डर में लिखें और बाकी रकम देने से पहले माल की जांच कराएं।" },
  { title: "माल छुड़ाने के नाम पर अतिरिक्त शुल्क", sign: "भुगतान के बाद कोई कस्टम, गोदाम या बीमा शुल्क मांगता है।", act: "कैरियर की सरकारी वेबसाइट पर दिए संपर्क और अपने ट्रैकिंग नंबर से खुद पूछें।" },
  { title: "अभी पूरा पैसा देने का दबाव", sign: "“कीमत आज तक है” या “कल से छुट्टी है”, और कुछ बनने से पहले पूरा भुगतान।", act: "एडवांस और निरीक्षण के बाद बाकी रकम तय करें। ईमानदार विक्रेता आपकी जांच के लिए एक दिन रुक सकता है।" },
];

const ar: ScamAlert[] = [
  { title: "«تغيّر حسابنا البنكي»", sign: "رسالة، غالباً من بريد المورد الحقيقي أو بريد يشبهه، تطلب الدفع إلى حساب جديد.", act: "لا تدفع. اتصل بالشخص على رقم كان لديك من قبل وأكّد الحساب الجديد صوتاً أو بالفيديو." },
  { title: "الدفع إلى حساب شخصي", sign: "الحساب باسم شخص أو شركة أخرى، لا باسم الشركة الواردة في العقد.", act: "ادفع فقط إلى حساب باسم الشركة نفسه تماماً كما في الرخصة والعقد." },
  { title: "سعر أقل بكثير من الجميع", sign: "عرض أرخص بكثير للمنتج نفسه، والبائع يستعجل المال.", act: "اسأل عن الفرق في المادة والمقاس، واطلب عينة، وقارن ثلاثة عروض على الأقل." },
  { title: "تاجر يتظاهر بأنه مصنع", sign: "يتجنب جولة فيديو مباشرة، أو لا تذكر رخصته التصنيع.", act: "اطلب فيديو مباشراً من خط الإنتاج وقارن العنوان بالرخصة. التاجر ليس سيئاً، لكن من حقك أن تعرف." },
  { title: "صور وشهادات منسوخة", sign: "تظهر الصور نفسها بأسماء شركات أخرى، أو تحمل الشهادة اسم شركة مختلفة.", act: "ابحث عن الصورة على الإنترنت، وتحقق من رقم الشهادة لدى الجهة التي أصدرتها." },
  { title: "عينة جيدة وبضاعة رديئة", sign: "العينة ممتازة، لكن الطلب يصل بمادة أرق أو لون آخر.", act: "احتفظ بعينة موقّعة، واكتب التفاصيل في الطلب، وافحص البضاعة قبل دفع الرصيد." },
  { title: "رسوم إضافية للإفراج عن البضاعة", sign: "بعد الدفع يطلب أحدهم رسوم جمارك أو تخزين أو تأمين.", act: "تحقق بنفسك من الناقل عبر بيانات موقعه الرسمي ورقم التتبع لديك." },
  { title: "ضغط لدفع كل شيء الآن", sign: "«السعر ينتهي اليوم» أو «تبدأ العطلة غداً» مع طلب الدفع الكامل قبل الإنتاج.", act: "اتفق على عربون ورصيد بعد الفحص. البائع الصادق يمكنه انتظار يوم حتى تتحقق." },
];

export const SCAM_ALERTS: Record<string, ScamAlert[]> = { en, zh, ru, hi, ar };
