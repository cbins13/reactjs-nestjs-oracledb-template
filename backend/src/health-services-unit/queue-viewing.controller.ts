import {
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Res,
  StreamableFile,
} from "@nestjs/common";
import type { Response } from "express";
import { Public } from "../auth/decorators/public.decorator";
import { QueueViewingService } from "./queue-viewing.service";

@Public()
@Controller("clinicQueue")
export class QueueViewingController {
  constructor(private readonly viewing: QueueViewingService) {}

  @Get("getTodayTickets")
  tickets() {
    return this.viewing.tickets();
  }

  @Get("content/hero-playlist")
  images() {
    return this.viewing.images();
  }

  @Get("content/hero-image/:id")
  @Header("X-Content-Type-Options", "nosniff")
  @Header("Cache-Control", "no-cache")
  async image(@Param("id", ParseIntPipe) id: number) {
    const image = await this.viewing.image(id);
    return new StreamableFile(image.data, { type: image.mime });
  }

  @Get("content/marquee-items/active")
  announcements() {
    return this.viewing.announcements();
  }

  @Get("content/display-config")
  displayConfig() {
    return this.viewing.displayConfig();
  }

  @Get("content/active-video-playlist")
  videos() {
    return this.viewing.videos();
  }

  @Get("content/video/:id")
  async video(
    @Param("id", ParseIntPipe) id: number,
    @Res() response: Response,
  ) {
    const { root, filename, mime } = await this.viewing.video(id);
    response.type(mime);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.sendFile(filename, {
      root,
      cacheControl: false,
      headers: { "Cache-Control": "no-cache" },
    });
  }
}
