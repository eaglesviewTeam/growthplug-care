import { Controller, Delete, Get, HttpCode, Param, Post, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AVATAR_MAX_BYTES } from './constants/user-avatar.constants';
import { UserAvatarService, type AvatarFileInput } from './user-avatar.service';

@Controller('users/:id/avatar')
export class UserAvatarController {
  constructor(private readonly avatars: UserAvatarService) {}

  /** 204 when the person has no photo, so lists can ask for every row without errors. */
  @Get()
  async read(@CurrentUser() user: RequestUser, @Param('id') id: string, @Res() response: Response) {
    const photo = await this.avatars.read(user, id);
    if (!photo) {
      response.status(204).end();
      return;
    }
    response.setHeader('Content-Type', photo.mimeType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, max-age=60');
    photo.stream.pipe(response);
  }

  @Post()
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: AVATAR_MAX_BYTES, files: 1 } }))
  save(@CurrentUser() user: RequestUser, @Param('id') id: string, @UploadedFile() file: AvatarFileInput) {
    return this.avatars.save(user, id, file);
  }

  @Delete()
  @HttpCode(204)
  async remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.avatars.remove(user, id);
  }
}
