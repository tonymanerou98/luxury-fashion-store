/**
 * Company details shown to customers (contact page, terms, e-mails).
 * Norwegian law (ehandelsloven / angrerettloven) requires the seller's
 * name, organisation number, address and contact details.
 * Set them with environment variables before launch.
 */
export const COMPANY = {
  name: process.env.NEXT_PUBLIC_COMPANY_NAME || "LUXURY FASHION",
  legalName: process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME || "",
  orgNumber: process.env.NEXT_PUBLIC_COMPANY_ORG_NUMBER || "",
  address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS || "",
  email: process.env.NEXT_PUBLIC_COMPANY_EMAIL || "kundeservice@luxuryfashion.no",
  phone: process.env.NEXT_PUBLIC_COMPANY_PHONE || "",
  openingHours: process.env.NEXT_PUBLIC_COMPANY_HOURS || "Man–fre 09–17",
};

export function isCompanyInfoComplete() {
  return Boolean(COMPANY.legalName && COMPANY.orgNumber && COMPANY.address && COMPANY.phone);
}
