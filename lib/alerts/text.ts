const TEXT = {
  en: { confirmSubject: "Confirm your product alert", confirm: "Someone asked us to email this address about products on The Unique Choice. If it was you, open this link and press Confirm:", ignore: "If it was not you, do nothing and we will not write again.", searchSubject: "New products match your search", search: "These new products match what you asked for:", priceSubject: "A price dropped", price: "The price of a product you follow went down:", stop: "Stop these emails:" },
  zh: { confirmSubject: "请确认您的产品提醒", confirm: "有人请求我们向此邮箱发送 The Unique Choice 的产品提醒。如果是您本人，请打开此链接并点击确认：", ignore: "如果不是您，无需任何操作，我们不会再次来信。", searchSubject: "有新产品符合您的搜索", search: "以下新产品符合您的要求：", priceSubject: "价格下降", price: "您关注的产品降价了：", stop: "停止接收这些邮件：" },
  ru: { confirmSubject: "Подтвердите уведомление о товарах", confirm: "Кто-то попросил нас присылать на этот адрес уведомления о товарах The Unique Choice. Если это были вы, откройте ссылку и нажмите «Подтвердить»:", ignore: "Если это были не вы, ничего не делайте: мы больше не напишем.", searchSubject: "Новые товары по вашему запросу", search: "Эти новые товары подходят под ваш запрос:", priceSubject: "Цена снизилась", price: "Цена товара, за которым вы следите, снизилась:", stop: "Отписаться от этих писем:" },
};

export const alertText = (locale: string) => TEXT[locale as keyof typeof TEXT] ?? TEXT.en;
