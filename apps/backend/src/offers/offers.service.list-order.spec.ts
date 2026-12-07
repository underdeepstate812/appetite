import { OffersService } from "./offers.service";

function setup() {
  const prisma = {
    offer: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
    $transaction: jest.fn().mockImplementation(async (ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  return { prisma, service: new OffersService(prisma as never) };
}

describe("OffersService.findAll: порядок и страницы", () => {
  it("по умолчанию — ближайшие по концу самовывоза первыми (публичные клиенты не меняются)", async () => {
    const { service, prisma } = setup();
    await service.findAll({});
    expect(prisma.offer.findMany.mock.calls[0][0].orderBy).toEqual([{ pickupEnd: "asc" }, { id: "asc" }]);
  });

  it("order=desc — новые и будущие первыми, id вторым ключом для стабильных страниц", async () => {
    const { service, prisma } = setup();
    await service.findAll({ order: "desc", page: 3, pageSize: 50 });
    const call = prisma.offer.findMany.mock.calls[0][0];
    expect(call.orderBy).toEqual([{ pickupEnd: "desc" }, { id: "asc" }]);
    expect(call.skip).toBe(100);
    expect(call.take).toBe(50);
  });
});
