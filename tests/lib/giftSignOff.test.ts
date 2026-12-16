import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import {
  GIFT_SIGN_OFF,
  buildAddressReminderText,
  buildAddressRequestPurchaserText,
  buildAddressRequestRecipientText,
} from "@/lib/email/templates/giftSeasonEmails";
import { buildGiftContinueText, buildGiftRecipientText } from "@/lib/email/templates/giftRecipient";

const read = (p: string) => readFileSync(path.join(process.cwd(), p), "utf8");

describe("gift email sign-off", () => {
  it("is Drew / CEO, Mully", () => {
    expect(GIFT_SIGN_OFF).toBe("Drew / CEO, Mully");
  });

  it("every gift email template uses it, and the old Founder sign-off is gone", () => {
    for (const f of [
      "src/lib/email/templates/giftSeasonEmails.ts",
      "src/lib/email/templates/giftRecipient.ts",
      "src/app/api/gifts/post-first-shipment/route.ts",
    ]) {
      const src = read(f);
      expect(src, f).not.toMatch(/Founder, Mully/);
      expect(src, f).not.toMatch(/RECIPIENT_NOTICE_SIGN_OFF/);
    }
  });

  it("renders at the end of the address, continue and announcement emails", () => {
    const a = { recipientFirstName: "Sam", purchaserFirstName: "Alex", seasonsTotal: 2, nextDueOn: "2027-03-15", addressUrl: "https://x" };
    expect(buildAddressRequestRecipientText(a).trimEnd()).toMatch(/Drew \/ CEO, Mully$/);
    expect(buildAddressRequestPurchaserText({ ...a, fallback: false }).trimEnd()).toMatch(/Drew \/ CEO, Mully$/);
    expect(buildAddressReminderText(a).trimEnd()).toMatch(/Drew \/ CEO, Mully$/);
    expect(
      buildGiftContinueText({ recipientFirstName: "Sam", purchaserFirstName: "Alex", seasonsTotal: 1, continueUrl: "https://x" }).trimEnd()
    ).toMatch(/Drew \/ CEO, Mully$/);
    expect(
      buildGiftRecipientText({
        recipientFirstName: "Sam",
        purchaserFirstName: "Alex",
        purchaserEmail: "a@b.co",
        giftMessage: null,
        sizingUrl: "https://x",
      })
    ).toMatch(/Welcome to Reserve,\nDrew \/ CEO, Mully\n/);
  });
});
