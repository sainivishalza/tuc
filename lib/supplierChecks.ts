/** What our team checks about a supplier. A check counts only when a person recorded it with a date. */
export const CHECKS = {
  licence: { en: "Business licence seen", zh: "已查看营业执照", ru: "Бизнес-лицензия проверена" },
  company_register: { en: "Found in the official company register", zh: "已在官方企业登记系统中核实", ru: "Найден в официальном реестре компаний" },
  address: { en: "Factory or office address confirmed", zh: "工厂或办公地址已确认", ru: "Адрес фабрики или офиса подтверждён" },
  visit: { en: "Visited in person or by live video", zh: "已实地或视频探访", ru: "Посещён лично или по видеосвязи" },
  bank: { en: "Bank account name matches the company", zh: "银行账户名称与公司一致", ru: "Имя банковского счёта совпадает с компанией" },
  sample: { en: "Product sample checked", zh: "已检查产品样品", ru: "Образец товара проверен" },
  references: { en: "Customer references checked", zh: "已核实客户推荐", ru: "Отзывы клиентов проверены" },
} as const;

export type CheckKey = keyof typeof CHECKS;

export interface SupplierCheck {
  supplier_id: string;
  check_key: CheckKey;
  checked_on: string;
  expires_on: string | null;
  note: string;
}

export const isCheck = (key: string): key is CheckKey => Object.hasOwn(CHECKS, key);

/** A check past its end date no longer counts. */
export function validChecks<T extends Pick<SupplierCheck, "check_key" | "expires_on">>(checks: T[], today: string): T[] {
  return checks.filter((c) => isCheck(c.check_key) && (!c.expires_on || c.expires_on >= today));
}

/** Checks ending within the next days, or already past. */
export function endingChecks<T extends Pick<SupplierCheck, "expires_on">>(checks: T[], today: string, days = 30): T[] {
  const limit = new Date(new Date(`${today}T00:00:00Z`).getTime() + days * 86_400_000).toISOString().slice(0, 10);
  return checks.filter((c) => c.expires_on && c.expires_on <= limit);
}
