import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import type { RequestUser } from '@growthplug-care/shared-types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { MAX_UPLOAD_BYTES } from '../evidence/constants/evidence.constants';
import type { UploadedFileInput } from '../evidence/evidence.service';
import { AddCommentDto } from '../tasks/dto/task.dto';
import { DocumentAcknowledgementsService } from './document-acknowledgements.service';
import { DocumentQuizHistoryService } from './document-quiz-history.service';
import { DocumentQuizSettingsService } from './document-quiz-settings.service';
import { DocumentQuizService } from './document-quiz.service';
import { DocumentCategoriesService } from './document-categories.service';
import { DocumentVersionsService } from './document-versions.service';
import { DocumentsService } from './documents.service';
import { QUIZ_ATTEMPTS_PER_MINUTE } from './constants/policy-quiz.constants';
import { UpdatePolicyQuizSettingsDto } from './dto/policy-quiz-settings.dto';
import { SubmitPolicyQuizDto } from './dto/policy-quiz.dto';
import { AddVersionDto, ArchiveDocumentDto, CreateDocumentDto, DecideVersionDto, ListDocumentsDto, ListMyAcknowledgementsDto, RejectVersionDto, SaveCategoryDto, UpdateDocumentDto } from './dto/document.dto';

const upload = () => FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });

/** Static routes (categories, my-acknowledgements, stats) come before ":id" so they are never read as an id. */
@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documents: DocumentsService,
    private readonly versions: DocumentVersionsService,
    private readonly categories: DocumentCategoriesService,
    private readonly acknowledgements: DocumentAcknowledgementsService,
    private readonly quizzes: DocumentQuizService,
    private readonly quizSettings: DocumentQuizSettingsService,
    private readonly quizHistory: DocumentQuizHistoryService,
  ) {}

  // ── categories ────────────────────────────────────────────────────────────
  @Get('categories')
  @RequirePermission('document', 'view')
  listCategories(@CurrentUser() user: RequestUser) {
    return this.categories.list(user);
  }

  @Post('categories')
  @RequirePermission('document', 'configure', 'organisation')
  createCategory(@CurrentUser() user: RequestUser, @Body() dto: SaveCategoryDto) {
    return this.categories.create(user, dto);
  }

  @Patch('categories/:id')
  @RequirePermission('document', 'configure', 'organisation')
  updateCategory(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SaveCategoryDto) {
    return this.categories.update(user, id, dto);
  }

  @Delete('categories/:id')
  @HttpCode(204)
  @RequirePermission('document', 'configure', 'organisation')
  async removeCategory(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    await this.categories.remove(user, id);
  }

  // ── a person's own acknowledgements: no permission beyond being the recipient ──
  @Get('my-acknowledgements')
  mine(@CurrentUser() user: RequestUser, @Query() query: ListMyAcknowledgementsDto) {
    return this.acknowledgements.mine(user, query);
  }

  @Post('my-acknowledgements/:id/open')
  @HttpCode(200)
  open(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.acknowledgements.open(user, id);
  }

  @Get('my-acknowledgements/:id/file')
  async acknowledgementFile(@CurrentUser() user: RequestUser, @Param('id') id: string, @Res() response: Response) {
    this.send(response, await this.acknowledgements.file(user, id));
  }

  @Post('my-acknowledgements/:id/acknowledge')
  @HttpCode(200)
  acknowledge(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.acknowledgements.acknowledge(user, id);
  }

  @Post('my-acknowledgements/:id/finished-reading')
  @HttpCode(200)
  finishedReading(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.quizzes.finishedReading(user, id);
  }

  @Post('my-acknowledgements/:id/quiz')
  @HttpCode(200)
  @Throttle({ default: { limit: QUIZ_ATTEMPTS_PER_MINUTE, ttl: 60_000 } })
  quiz(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.quizzes.quiz(user, id);
  }

  @Post('my-acknowledgements/:id/quiz/answers')
  @HttpCode(200)
  @Throttle({ default: { limit: QUIZ_ATTEMPTS_PER_MINUTE, ttl: 60_000 } })
  submitQuiz(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: SubmitPolicyQuizDto) {
    return this.quizzes.submit(user, id, dto);
  }

  @Get('my-quiz-history')
  myQuizHistory(@CurrentUser() user: RequestUser) {
    return this.quizHistory.mine(user);
  }

  // ── how this organisation's quizzes are set up: the number of questions, the pass mark and the wording ──
  @Get('quiz-settings')
  @RequirePermission('document', 'view')
  quizSettingsView(@CurrentUser() user: RequestUser) {
    return this.quizSettings.view(user.organisationId);
  }

  @Patch('quiz-settings')
  @RequirePermission('document', 'configure', 'organisation')
  updateQuizSettings(@CurrentUser() user: RequestUser, @Body() dto: UpdatePolicyQuizSettingsDto) {
    return this.quizSettings.update(user, dto);
  }

  @Post('quiz-settings/reset')
  @HttpCode(200)
  @RequirePermission('document', 'configure', 'organisation')
  resetQuizSettings(@CurrentUser() user: RequestUser) {
    return this.quizSettings.reset(user);
  }

  // ── library ───────────────────────────────────────────────────────────────
  @Get('stats')
  @RequirePermission('document', 'view')
  stats(@CurrentUser() user: RequestUser) {
    return this.documents.stats(user, user.access.allHomeIds.length ? user.access.allHomeIds : Object.keys(user.access.homes));
  }

  @Get()
  @RequirePermission('document', 'view')
  list(@CurrentUser() user: RequestUser, @Query() query: ListDocumentsDto) {
    return this.documents.list(user, query);
  }

  @Post()
  @RequirePermission('document', 'create')
  @UseInterceptors(upload())
  create(@CurrentUser() user: RequestUser, @UploadedFile() file: UploadedFileInput, @Body() dto: CreateDocumentDto) {
    return this.versions.create(user, file, dto);
  }

  @Get(':id')
  @RequirePermission('document', 'view')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.documents.get(user, id);
  }

  @Patch(':id')
  @RequirePermission('document', 'view')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateDocumentDto) {
    return this.documents.update(user, id, dto);
  }

  @Post(':id/versions')
  @RequirePermission('document', 'view')
  @UseInterceptors(upload())
  addVersion(@CurrentUser() user: RequestUser, @Param('id') id: string, @UploadedFile() file: UploadedFileInput, @Body() dto: AddVersionDto) {
    return this.versions.addVersion(user, id, file, dto);
  }

  @Post(':id/versions/:versionId/submit')
  @HttpCode(200)
  @RequirePermission('document', 'view')
  submit(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('versionId') versionId: string) {
    return this.versions.submit(user, id, versionId);
  }

  @Post(':id/versions/:versionId/approve')
  @HttpCode(200)
  @RequirePermission('document', 'approve')
  approve(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('versionId') versionId: string, @Body() dto: DecideVersionDto) {
    return this.versions.approve(user, id, versionId, dto);
  }

  @Post(':id/versions/:versionId/reject')
  @HttpCode(200)
  @RequirePermission('document', 'reject')
  reject(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('versionId') versionId: string, @Body() dto: RejectVersionDto) {
    return this.versions.reject(user, id, versionId, dto);
  }

  @Post(':id/versions/:versionId/publish')
  @HttpCode(200)
  @RequirePermission('document', 'publish')
  publish(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('versionId') versionId: string) {
    return this.versions.publish(user, id, versionId);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @RequirePermission('document', 'archive')
  archive(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: ArchiveDocumentDto) {
    return this.documents.archive(user, id, dto);
  }

  @Get(':id/versions/:versionId/text')
  @RequirePermission('document', 'view')
  readText(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('versionId') versionId: string) {
    return this.versions.readText(user, id, versionId);
  }

  @Get(':id/versions/:versionId/download')
  @RequirePermission('document', 'view')
  async download(@CurrentUser() user: RequestUser, @Param('id') id: string, @Param('versionId') versionId: string, @Res() response: Response) {
    this.send(response, await this.versions.download(user, id, versionId));
  }

  @Get(':id/downloads')
  @RequirePermission('document', 'view')
  downloads(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.documents.downloads(user, id);
  }

  /** The questions of each version's quiz with their answers, and every attempt made. Managers only, so staff never see the answers. */
  @Get(':id/quiz')
  @RequirePermission('document', 'approve')
  quizReview(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.quizzes.review(user, id);
  }

  @Get(':id/acknowledgements')
  @RequirePermission('document', 'view')
  acknowledgementReport(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.acknowledgements.report(user, id);
  }

  @Get(':id/activity')
  @RequirePermission('document', 'view')
  comments(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.documents.comments(user, id);
  }

  @Post(':id/activity')
  @RequirePermission('document', 'view')
  addComment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: AddCommentDto) {
    return this.documents.addComment(user, id, dto.body);
  }

  private send(response: Response, file: { stream: NodeJS.ReadableStream; fileName: string; mimeType: string }) {
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.fileName)}"`);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    file.stream.pipe(response);
  }
}
