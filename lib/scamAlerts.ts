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

export const SCAM_ALERTS: Record<string, ScamAlert[]> = { en, zh, ru };
