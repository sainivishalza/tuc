import { loginDoor } from "@/lib/loginLink";
import { createSupplierSessionToken, SUPPLIER_COOKIE_NAME, verifyLoginLinkToken } from "@/lib/supplierAuth";

export const dynamic = "force-dynamic";

export const { GET, POST } = loginDoor({
  home: "/supplier-portal",
  cookie: SUPPLIER_COOKIE_NAME,
  secret: () => process.env.SUPPLIER_SESSION_SECRET,
  read: verifyLoginLinkToken,
  session: createSupplierSessionToken,
});
