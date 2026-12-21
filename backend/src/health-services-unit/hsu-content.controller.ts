import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { RequirePermissions } from "../access-control/decorators/require-permissions.decorator";
import { HsuContentService, IMAGE_UPLOAD_MAX } from "./hsu-content.service";
import { QueueViewingService } from "./queue-viewing.service";

@RequirePermissions("hsu.content.manage")
@Controller("clinicQueue/content")
export class HsuContentController {
  constructor(
    private readonly service: HsuContentService,
    private readonly viewing: QueueViewingService,
  ) {}

  @Get("manage")
  snapshot() {
    return this.service.snapshot();
  }

  @Post("manage")
  @HttpCode(200)
  command(@Body() input: unknown) {
    return this.service.command(input);
  }

  @Post("images")
  @UseInterceptors(
    FileInterceptor("image", {
      limits: {
        fileSize: IMAGE_UPLOAD_MAX,
        files: 1,
        fields: 1,
        fieldSize: 1024,
      },
    }),
  )
  upload(
    @UploadedFile() file: { buffer: Buffer; originalname: string } | undefined,
    @Body("imageName") name: unknown,
  ) {
    return this.service.uploadImage(file, name);
  }

  @Get("images/:id/preview")
  @Header("Cache-Control", "private, no-store")
  @Header("X-Content-Type-Options", "nosniff")
  async preview(@Param("id", ParseIntPipe) id: number) {
    const image = await this.viewing.image(id, false);
    return new StreamableFile(image.data, { type: image.mime });
  }
}
