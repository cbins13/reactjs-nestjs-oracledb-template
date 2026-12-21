import { INestApplication, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { mkdtemp, rmdir, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AccessControlService } from "../access-control/access-control.service";
import { PermissionsGuard } from "../access-control/guards/permissions.guard";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { JwtStrategy } from "../auth/strategies/jwt.strategy";
import { UsersService } from "../users/users.service";
import { HsuContentController } from "./hsu-content.controller";
import { HsuContentService } from "./hsu-content.service";
import { HsuWorkspacesController } from "./hsu-workspaces.controller";
import { HsuWorkspacesService } from "./hsu-workspaces.service";
import { QueueAdminController } from "./queue-admin.controller";
import { QueueAdminService } from "./queue-admin.service";
import { QueueIssuanceController } from "./queue-issuance.controller";
import { QueueIssuanceService } from "./queue-issuance.service";
import { QueueReceiptService } from "./queue-receipt.service";
import { QueueViewingController } from "./queue-viewing.controller";
import { QueueViewingService } from "./queue-viewing.service";

describe("HSU queue HTTP", () => {
  const JWT_SECRET = "test-only-authentication-secret";
  const selection = { userType: "Employee", queueType: "Dental" };
  const draft = { ...selection, ticket: "ED001", reservationKey: "receipt" };
  const queue = {
    getStatus: jest.fn(),
    reserve: jest.fn(),
    save: jest.fn(),
    savePriority: jest.fn(),
  };
  const admin = {
    listToday: jest.fn(),
    listStaff: jest.fn(),
    assign: jest.fn(),
    voidTicket: jest.fn(),
    bulkVoid: jest.fn(),
  };
  const jwt = new JwtService({ secret: JWT_SECRET });
  const viewing = { tickets: jest.fn(), video: jest.fn() };
  const workspaces = { addStaff: jest.fn(), report: jest.fn() };
  const content = { command: jest.fn() };
  const permissions: Record<number, string[]> = {
    2: ["hsu.tickets.issue-priority"],
    3: ["hsu.admin.view"],
    4: ["hsu.admin.edit"],
    5: ["hsu.admin.edit", "hsu.directory.view"],
    7: ["hsu.directory.create"],
    8: ["hsu.reports.view"],
    9: ["hsu.content.manage"],
  };
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [
        QueueIssuanceController,
        QueueAdminController,
        QueueViewingController,
        HsuWorkspacesController,
        HsuContentController,
      ],
      providers: [
        JwtStrategy,
        QueueReceiptService,
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: PermissionsGuard },
        { provide: ConfigService, useValue: new ConfigService({ JWT_SECRET }) },
        { provide: QueueIssuanceService, useValue: queue },
        { provide: QueueAdminService, useValue: admin },
        { provide: QueueViewingService, useValue: viewing },
        { provide: HsuWorkspacesService, useValue: workspaces },
        { provide: HsuContentService, useValue: content },
        {
          provide: UsersService,
          useValue: {
            findOne: async (id: number) => ({
              id,
              username: "staff",
              archived: 0,
              userstatus: "ACTIVE",
            }),
          },
        },
        {
          provide: AccessControlService,
          useValue: {
            forUser: async (id: number) => ({
              roles: ["staff"],
              permissions: permissions[id] ?? [],
            }),
          },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.listen(0, "127.0.0.1");
    url = `${await app.getUrl()}/clinicQueue`;
  });

  afterAll(async () => app?.close());
  beforeEach(() => jest.resetAllMocks());

  function post(path: string, body: object, token?: string) {
    return fetch(`${url}/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(body),
    });
  }

  it("keeps the HSU workspace capabilities independent", async () => {
    const viewer = jwt.sign({ sub: 3 });
    expect(
      (
        await fetch(`${url}/assignment/tickets`, {
          headers: { Authorization: `Bearer ${viewer}` },
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await post(
          "updateTicketStatus",
          { ticketId: 1, status: "SERVING" },
          viewer,
        )
      ).status,
    ).toBe(403);

    const member = {
      firstName: "Tala",
      lastName: "Santos",
      specialization: "NURSE",
    };
    expect((await post("doctors", member, viewer)).status).toBe(403);
    workspaces.addStaff.mockResolvedValueOnce({ id: 1 });
    expect((await post("doctors", member, jwt.sign({ sub: 7 }))).status).toBe(
      201,
    );

    const report = {
      selectedDate: "12/01/2026",
      userType: "ALL",
      queueType: "ALL",
    };
    expect((await post("getGeneratedReport", report, viewer)).status).toBe(403);
    workspaces.report.mockResolvedValueOnce({ data: [] });
    expect(
      (await post("getGeneratedReport", report, jwt.sign({ sub: 8 }))).status,
    ).toBe(200);

    const command = {
      action: "display.save",
      selected: "IMAGE",
      muted: true,
      queueSoundEnabled: true,
    };
    expect(
      (await post("content/manage", command, jwt.sign({ sub: 8 }))).status,
    ).toBe(403);
    content.command.mockResolvedValueOnce({ success: true });
    expect(
      (await post("content/manage", command, jwt.sign({ sub: 9 }))).status,
    ).toBe(200);
  });

  it("separates ticket viewing, editing, and staff directory access", async () => {
    const get = (path: string, sub?: number) =>
      fetch(`${url}/${path}`, {
        headers: sub ? { Authorization: `Bearer ${jwt.sign({ sub })}` } : {},
      });
    expect((await get("admin/tickets")).status).toBe(401);
    expect((await get("admin/tickets", 4)).status).toBe(403);
    admin.listToday.mockResolvedValueOnce({ tickets: [] });
    expect((await get("admin/tickets", 3)).status).toBe(200);
    expect((await get("getDoctorsList", 3)).status).toBe(403);
    admin.listStaff.mockResolvedValueOnce({ staff: [] });
    expect((await get("getDoctorsList", 5)).status).toBe(200);

    const assignment = { ticketId: 7, doctorId: 4 };
    expect(
      (await post("assignDoctorToTicket", assignment, jwt.sign({ sub: 4 })))
        .status,
    ).toBe(403);
    admin.assign.mockResolvedValueOnce({ success: true });
    expect(
      (await post("assignDoctorToTicket", assignment, jwt.sign({ sub: 5 })))
        .status,
    ).toBe(200);
  });

  it("uses the authenticated void actor and rejects invalid bulk IDs", async () => {
    const editor = jwt.sign({ sub: 4 });
    expect(
      (await post("voidUnservedTickets", { ticketIds: [1, 1] }, editor)).status,
    ).toBe(400);
    expect(
      (await post("voidUnservedTickets", { ticketIds: ["1"] }, editor)).status,
    ).toBe(400);
    expect(admin.bulkVoid).not.toHaveBeenCalled();
    expect(
      (await post("voidTicket", { ticketId: 7, actor: "spoofed" }, editor))
        .status,
    ).toBe(400);
    admin.voidTicket.mockResolvedValueOnce({ success: true });
    expect((await post("voidTicket", { ticketId: 7 }, editor)).status).toBe(
      200,
    );
    expect(admin.voidTicket).toHaveBeenCalledWith(7, "staff");
  });

  it("exposes the board publicly and serves byte ranges for an eligible video", async () => {
    viewing.tickets.mockResolvedValueOnce({ tickets: [] });
    const board = await fetch(`${url}/getTodayTickets`);
    expect(board.status).toBe(200);
    await expect(board.json()).resolves.toEqual({ tickets: [] });

    const root = await mkdtemp(join(tmpdir(), "hsu-video-test-"));
    const filename = "notice.webm";
    const file = join(root, filename);
    await writeFile(file, Buffer.from([1, 2, 3, 4, 5]));
    try {
      viewing.video.mockResolvedValue({ root, filename, mime: "video/webm" });
      const ranged = await fetch(`${url}/content/video/1`, {
        headers: { Range: "bytes=1-3" },
      });
      expect(ranged.status).toBe(206);
      expect(ranged.headers.get("content-range")).toBe("bytes 1-3/5");
      expect(ranged.headers.get("x-content-type-options")).toBe("nosniff");
      expect(Array.from(new Uint8Array(await ranged.arrayBuffer()))).toEqual([
        2, 3, 4,
      ]);
    } finally {
      await unlink(file);
      await rmdir(root);
    }
  });

  it("exposes status and reservation publicly and rejects invalid classifications", async () => {
    queue.getStatus.mockResolvedValueOnce({
      success: true,
      status: "INACTIVE",
    });
    const status = await fetch(`${url}/getQueueStatus`);
    expect(status.status).toBe(200);
    await expect(status.json()).resolves.toEqual({
      success: true,
      status: "INACTIVE",
    });

    queue.reserve.mockResolvedValueOnce({
      ticket: "ED001",
      reservationKey: "receipt",
    });
    const reserved = await post("reserveTicket", {
      ...selection,
      requestKey: "legacy-client",
    });
    expect(reserved.status).toBe(201);
    await expect(reserved.json()).resolves.toEqual({
      ticket: "ED001",
      reservationKey: "receipt",
    });
    expect(
      (await post("reserveTicket", { ...selection, userType: "employee" }))
        .status,
    ).toBe(400);
    expect(queue.reserve).toHaveBeenCalledTimes(1);
  });

  it("returns 201 on initial public save and 200 on a committed retry", async () => {
    queue.save.mockResolvedValueOnce({
      id: 4,
      ticket: "ED001",
      priority: null,
    });
    queue.save.mockResolvedValueOnce({
      id: 4,
      ticket: "ED001",
      alreadySaved: true,
    });

    const inserted = await post("saveTicket", {
      ...draft,
      priority: "EMERGENCY",
    });
    expect(inserted.status).toBe(201);
    await expect(inserted.json()).resolves.toMatchObject({ priority: null });
    const retry = await post("saveTicket", draft);
    expect(retry.status).toBe(200);
    await expect(retry.json()).resolves.toMatchObject({ alreadySaved: true });
    expect(queue.savePriority).not.toHaveBeenCalled();
  });

  it("requires both a login token and the priority issuance permission", async () => {
    const priorityDraft = { ...draft, priority: "URGENT" };
    const receipt = app.get(QueueReceiptService).sign({
      ticket: draft.ticket,
      ...selection,
      day: "2026-12-21",
      resetVersion: null,
    });
    expect((await post("savePriorityTicket", priorityDraft)).status).toBe(401);
    expect(
      (await post("savePriorityTicket", priorityDraft, receipt)).status,
    ).toBe(401);
    expect(
      (await post("savePriorityTicket", priorityDraft, jwt.sign({ sub: 1 })))
        .status,
    ).toBe(403);
    expect(queue.savePriority).not.toHaveBeenCalled();

    queue.savePriority.mockResolvedValueOnce({
      id: 4,
      ticket: "ED001",
      priority: "URGENT",
    });
    queue.savePriority.mockResolvedValueOnce({
      id: 4,
      ticket: "ED001",
      alreadySaved: true,
    });
    const authorized = jwt.sign({ sub: 2 });
    expect(
      (await post("savePriorityTicket", priorityDraft, authorized)).status,
    ).toBe(201);
    expect(
      (await post("savePriorityTicket", priorityDraft, authorized)).status,
    ).toBe(200);
  });
});
