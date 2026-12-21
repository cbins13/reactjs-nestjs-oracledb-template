import { BadRequestException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { hkdfSync } from "node:crypto";
import { getJwtSecret } from "../auth/jwt-secret";

const AUDIENCE = "hsu-ticket-reservation";

export interface TicketReceipt {
  ticket: string;
  userType: string;
  queueType: string;
  day: string;
  resetVersion: string | null;
}

@Injectable()
export class QueueReceiptService {
  private readonly jwt: JwtService;

  constructor(config: ConfigService) {
    // Domain separation keeps queue receipts and login tokens on distinct signing keys.
    const secret = Buffer.from(
      hkdfSync("sha256", getJwtSecret(config), "", AUDIENCE, 32),
    );
    this.jwt = new JwtService({ secret });
  }

  sign(receipt: TicketReceipt): string {
    return this.jwt.sign(receipt, {
      algorithm: "HS256",
      audience: AUDIENCE,
      expiresIn: "24h",
    });
  }

  verify(key: string): TicketReceipt {
    try {
      return this.jwt.verify<TicketReceipt>(key, {
        algorithms: ["HS256"],
        audience: AUDIENCE,
      });
    } catch {
      throw new BadRequestException({
        code: "INVALID_RESERVATION",
        message: "The ticket reservation is invalid or has expired.",
      });
    }
  }
}
