import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { EntityManager } from "typeorm";
import { TransactionService } from "../database/transaction.service";
import { QueueIssuanceService } from "./queue-issuance.service";
import { QueueReceiptService } from "./queue-receipt.service";

const morning = "2026-12-21T11:59:59.000000+08:00";
const noon = "2026-12-21T12:00:00.000000+08:00";
const resetVersion = "2026-12-21T07:30:00";
const consultation = {
  userType: "Student",
  queueType: "Consultation",
} as const;
const authSecret = "test-only-authentication-secret";

describe("HSU ticket issuance", () => {
  const query = jest.fn();
  const run = jest.fn((work: (manager: EntityManager) => Promise<unknown>) =>
    work({ query } as unknown as EntityManager),
  );
  const receipts = new QueueReceiptService(
    new ConfigService({ JWT_SECRET: authSecret }),
  );
  const service = new QueueIssuanceService(
    { run } as unknown as TransactionService,
    receipts,
  );

  function lockedCounter(currentCount = 1, version = resetVersion) {
    query
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce([
        { CURRENT_COUNT: currentCount, RESET_VERSION: version },
      ]);
  }

  function clock(datetime = morning) {
    query.mockResolvedValueOnce([{ DATETIME: datetime }]);
  }

  function draft(
    ticket = "SC001",
    selection: Parameters<QueueIssuanceService["reserve"]>[0] = consultation,
  ) {
    const fields = { ticket, ...selection };
    return {
      ...fields,
      reservationKey: receipts.sign({
        ...fields,
        day: "2026-12-21",
        resetVersion,
      }),
    };
  }

  beforeEach(() => {
    query.mockReset();
    run.mockClear();
  });

  it("reports database-session availability and fallback limits when unconfigured", async () => {
    clock(noon);
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ISSUED: 20 }])
      .mockResolvedValueOnce([{ ISSUED: 2 }]);

    await expect(service.getConsultationStats()).resolves.toEqual({
      success: true,
      configured: false,
      currentSession: "PM",
      am: { count: 20, limit: 20, remaining: 0, full: true },
      pm: { count: 2, limit: 20, remaining: 18, full: false },
    });
  });

  it.each([
    ["Student", "Consultation", "SC"],
    ["Employee", "Follow-up", "EF"],
    ["Student", "Physical Exam", "SP"],
    ["Employee", "Vaccine", "EV"],
    ["Student", "Dental", "SD"],
  ] as const)(
    "allocates %s / %s from the same counter and respects the saved maximum",
    async (userType, queueType, prefix) => {
      lockedCounter(5);
      clock();
      query
        .mockResolvedValueOnce([{ MAX_SUFFIX: 999 }])
        .mockResolvedValueOnce(1);

      const result = await service.reserve({ userType, queueType });

      expect(result.ticket).toBe(`${prefix}1000`);
      expect(receipts.verify(result.reservationKey)).toMatchObject({
        ticket: result.ticket,
        userType,
        queueType,
        day: "2026-12-21",
        resetVersion,
      });
      expect(query).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining("FOR UPDATE"),
      );
      expect(query).toHaveBeenNthCalledWith(
        4,
        expect.stringContaining("MAX("),
        ["2026-12-21"],
      );
      expect(query).toHaveBeenNthCalledWith(
        5,
        expect.stringContaining("UPDATE CLINIC_QUEUE_TICKET_CURRENT"),
        [1001],
      );
      expect(run).toHaveBeenCalledTimes(1);
    },
  );

  it("rejects a mismatched or expired receipt before opening a transaction", async () => {
    await expect(
      service.save({ ...draft(), ticket: "SC002" }),
    ).rejects.toMatchObject({ status: 400 });
    const oldClock = jest
      .spyOn(Date, "now")
      .mockReturnValue(Date.now() - 25 * 3600_000);
    const expired = draft();
    oldClock.mockRestore();
    await expect(service.save(expired)).rejects.toMatchObject({ status: 400 });
    expect(run).not.toHaveBeenCalled();
  });

  it("isolates allocation receipts from authentication tokens", () => {
    const authJwt = new JwtService({ secret: authSecret });
    expect(() =>
      receipts.verify(authJwt.sign({ ...consultation, ticket: "SC001" })),
    ).toThrow();
    expect(() => authJwt.verify(draft().reservationKey)).toThrow();
  });

  it.each([
    ["2026-12-22T08:00:00.000000+08:00", resetVersion],
    [morning, "2026-12-21T10:00:00"],
  ])(
    "rejects stale drafts before looking for an existing row",
    async (datetime, version) => {
      lockedCounter(2, version);
      clock(datetime);
      await expect(service.save(draft())).rejects.toMatchObject({
        status: 409,
        response: { code: "CONFLICT" },
      });
      expect(query).toHaveBeenCalledTimes(3);
    },
  );

  it("returns a committed save before checking consultation capacity", async () => {
    lockedCounter(2);
    clock();
    query.mockResolvedValueOnce([
      {
        ID: 19,
        USER_TYPE: "Student",
        QUEUE_TYPE: "Consultation",
        PRIORITY: null,
      },
    ]);

    await expect(service.save(draft())).resolves.toEqual({
      id: 19,
      ticket: "SC001",
      alreadySaved: true,
    });
    expect(query).toHaveBeenCalledTimes(4);
  });

  it("rejects a retry with a different priority", async () => {
    lockedCounter(2);
    clock();
    query.mockResolvedValueOnce([
      {
        ID: 19,
        USER_TYPE: "Student",
        QUEUE_TYPE: "Consultation",
        PRIORITY: "URGENT",
      },
    ]);
    await expect(
      service.savePriority({ ...draft(), priority: "EMERGENCY" }),
    ).rejects.toMatchObject({
      status: 409,
      response: { code: "CONFLICT" },
    });
    expect(query).toHaveBeenCalledTimes(4);
  });

  it("uses the database timestamp after the limits lock for both capacity and the insert", async () => {
    lockedCounter(2);
    clock();
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce([{ AM_LIMIT: 0, PM_LIMIT: 3 }]);
    clock(noon);
    query.mockResolvedValueOnce([{ ISSUED: 2 }]).mockResolvedValueOnce([[19]]);

    await expect(
      service.savePriority({ ...draft(), priority: "URGENT" }),
    ).resolves.toMatchObject({
      id: 19,
      ticket: "SC001",
      datetime: noon,
      priority: "URGENT",
      session: "PM",
      count: 3,
      limit: 3,
    });
    expect(query).toHaveBeenNthCalledWith(
      5,
      expect.stringMatching(/CLINIC_QUEUE_CONSULT_LIMIT.*FOR UPDATE/s),
    );
    expect(query).toHaveBeenNthCalledWith(
      8,
      expect.stringContaining("NVL(STATUS, 'WAITING') <> 'VOIDED'"),
      ["2026-12-21", 12, "2026-12-21", 24],
    );
    expect(query).toHaveBeenNthCalledWith(
      9,
      expect.stringMatching(/INSERT INTO.*'WAITING'/s),
      [
        "SC001",
        noon.slice(0, 26),
        "Student",
        "Consultation",
        "URGENT",
        expect.any(Object),
      ],
    );
  });

  it("rejects a new consultation with an unconfigured limit", async () => {
    lockedCounter(2);
    clock();
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    await expect(service.save(draft())).rejects.toMatchObject({
      status: 503,
      response: { code: "CONSULT_LIMIT_UNCONFIGURED" },
    });
    expect(query).toHaveBeenCalledTimes(5);
  });

  it("rejects a new consultation once the session is full", async () => {
    lockedCounter(2);
    clock();
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ID: 1 }])
      .mockResolvedValueOnce([{ AM_LIMIT: 0, PM_LIMIT: 20 }]);
    clock();
    query.mockResolvedValueOnce([{ ISSUED: 0 }]);

    await expect(service.save(draft())).rejects.toMatchObject({
      status: 409,
      response: {
        code: "CONSULT_LIMIT_REACHED",
        session: "AM",
        count: 0,
        limit: 0,
      },
    });
    expect(query).toHaveBeenCalledTimes(8);
  });

  it("saves other purposes without checking consultation limits or setting public priority", async () => {
    lockedCounter(2);
    clock();
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([[19]]);
    const dental = {
      ...draft("ED001", { userType: "Employee", queueType: "Dental" }),
      priority: "EMERGENCY",
    };
    await expect(service.save(dental)).resolves.toMatchObject({
      id: 19,
      ticket: "ED001",
      priority: null,
    });
    expect(query).toHaveBeenCalledTimes(5);
  });

  it("rejects an invalid staff priority before opening a transaction", () => {
    expect(() =>
      service.savePriority({ ...draft(), priority: "HIGH" }),
    ).toThrow(
      expect.objectContaining({
        status: 400,
        response: expect.objectContaining({ code: "INVALID_PRIORITY" }),
      }),
    );
    expect(run).not.toHaveBeenCalled();
  });
});
