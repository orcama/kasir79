import { describe, expect, it } from "vitest";
import { formatReceiptNo, jakartaDateKey, PaymentError, settlePayment } from "../src/lib/sales";

describe("pembayaran", () => {
  it("tunai: menghitung kembalian", () => {
    expect(settlePayment(30000, "CASH", 50000)).toEqual({ amountReceived: 50000, change: 20000 });
  });

  it("tunai: uang pas tidak ada kembalian", () => {
    expect(settlePayment(30000, "CASH", 30000)).toEqual({ amountReceived: 30000, change: 0 });
  });

  it("tunai: menolak uang kurang atau kosong", () => {
    expect(() => settlePayment(30000, "CASH", 20000)).toThrow(PaymentError);
    expect(() => settlePayment(30000, "CASH")).toThrow(PaymentError);
    expect(() => settlePayment(30000, "CASH", 30000.5)).toThrow(PaymentError);
  });

  it("transfer dan QRIS dicatat pas sesuai total", () => {
    expect(settlePayment(30000, "QRIS")).toEqual({ amountReceived: 30000, change: 0 });
    expect(settlePayment(30000, "TRANSFER", 99999)).toEqual({ amountReceived: 30000, change: 0 });
  });

  it("menolak total nol atau tidak bulat", () => {
    expect(() => settlePayment(0, "QRIS")).toThrow(PaymentError);
    expect(() => settlePayment(10.5, "QRIS")).toThrow(PaymentError);
  });
});

describe("nomor struk", () => {
  it("memakai tanggal WIB, bukan UTC", () => {
    // 20 Des 2026 20:00 UTC = 21 Des 2026 03:00 WIB
    expect(jakartaDateKey(new Date("2026-12-20T20:00:00Z"))).toBe("20261221");
    expect(jakartaDateKey(new Date("2026-12-20T16:59:00Z"))).toBe("20261220");
  });

  it("memformat nomor urut", () => {
    expect(formatReceiptNo("20261221", 1)).toBe("INV-20261221-0001");
    expect(formatReceiptNo("20261221", 123)).toBe("INV-20261221-0123");
  });
});